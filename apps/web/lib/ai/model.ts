import 'server-only';
import { generateText, Output, type LanguageModel } from 'ai';
import { createGroq } from '@ai-sdk/groq';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { ZodType } from 'zod';

/* Model selection. On Vercel the AI Gateway is used (plain "provider/model"
   strings, auth via OIDC). Locally, without gateway credentials, the same
   model is reached directly through Groq. Gemini is the fallback in both
   cases: the old app broke completely the day Groq renamed a model. */
const PRIMARY = process.env.AI_MODEL ?? 'openai/gpt-oss-120b';
// gemini-2.5-flash was retired for new keys (404) in late 2026.
const FALLBACK = process.env.AI_FALLBACK_MODEL ?? 'google/gemini-3.5-flash';

const hasGateway = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

function primary(): LanguageModel {
  if (hasGateway()) return PRIMARY;
  const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });
  return groq(process.env.GROQ_MODEL ?? PRIMARY);
}

function fallback(): LanguageModel | null {
  if (hasGateway()) return FALLBACK;
  if (!process.env.GEMINI_API_KEY) return null;
  const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
  return google(FALLBACK.replace(/^google\//, ''));
}

type Opts = { temperature?: number; maxOutputTokens?: number; signal?: AbortSignal };

/* The primary model (gpt-oss) reasons before answering, and those hidden
   tokens count against maxOutputTokens: with a long prompt the budget ran out
   mid-JSON and every structured call failed over to the fallback. Keep the
   reasoning short and give it its own headroom on top of the caller's budget. */
const PRIMARY_EXTRA = {
  providerOptions: { groq: { reasoningEffort: 'low' }, openai: { reasoningEffort: 'low' } },
  reasoningHeadroom: 1500,
} as const;

type Call = { model: LanguageModel; isPrimary: boolean };
const budget = (call: Call, max: number) => (call.isPrimary ? max + PRIMARY_EXTRA.reasoningHeadroom : max);
const providerOptions = (call: Call) => (call.isPrimary ? PRIMARY_EXTRA.providerOptions : undefined);

async function withFallback<T>(run: (call: Call) => Promise<T>): Promise<T> {
  try {
    return await run({ model: primary(), isPrimary: true });
  } catch (err) {
    const fb = fallback();
    if (!fb) throw err;
    console.warn('[ai] primary model failed, using fallback:', (err as Error)?.message);
    return run({ model: fb, isPrimary: false });
  }
}

/** Structured output validated against `schema`. */
export function aiObject<T>(schema: ZodType<T>, system: string, prompt: string, opts: Opts = {}): Promise<T> {
  const once = async (call: Call, temperature: number) => {
    const { output } = await generateText({
      model: call.model,
      system,
      prompt,
      output: Output.object({ schema }),
      temperature,
      maxOutputTokens: budget(call, opts.maxOutputTokens ?? 4000),
      providerOptions: providerOptions(call),
      abortSignal: opts.signal,
    });
    return output as T;
  };
  const temperature = opts.temperature ?? 0.4;
  return withFallback(async (call) => {
    try {
      return await once(call, temperature);
    } catch (err) {
      // Strict JSON modes (Groq) reject the odd malformed generation; one
      // cooler retry on the same model usually fixes it, and is cheaper
      // than switching provider.
      if (opts.signal?.aborted || !/json|schema|parse|validat/i.test(String((err as Error)?.message))) throw err;
      return once(call, Math.min(temperature, 0.3));
    }
  });
}

/** Plain text. */
export function aiText(system: string, prompt: string, opts: Opts = {}): Promise<string> {
  return withFallback(async (call) => {
    const { text } = await generateText({
      model: call.model, system, prompt,
      temperature: opts.temperature ?? 0.5,
      maxOutputTokens: budget(call, opts.maxOutputTokens ?? 1500),
      providerOptions: providerOptions(call),
      abortSignal: opts.signal,
    });
    return text.trim();
  });
}
