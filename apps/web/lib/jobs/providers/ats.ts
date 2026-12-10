import 'server-only';

import type { JobCountry, RawJob, Salary } from '../types';
import { detectCountries, isForeignLocation, isRemoteLocation, whereMatches } from '../geo';
import { hasAllTerms, queryTerms, searchable } from '../text';
import { waitUntil } from '@vercel/functions';
import { aborted, feedCache, pageSlice, type ProviderInput } from './shared';

/* Public job-board APIs of applicant tracking systems (Greenhouse, Lever,
   Ashby) over a curated list of employers hiring in the US and Canada. Each
   board's full list is fetched once and kept for 30 minutes; searches filter
   it locally. Every token below was checked to answer with open postings. */

export type AtsKind = 'greenhouse' | 'lever' | 'ashby';
export type Board = { ats: AtsKind; token: string; company: string; site: string };

export const BOARDS: readonly Board[] = [
  // Greenhouse
  { ats: 'greenhouse', token: 'stripe', company: 'Stripe', site: 'stripe.com' },
  { ats: 'greenhouse', token: 'airbnb', company: 'Airbnb', site: 'airbnb.com' },
  { ats: 'greenhouse', token: 'coinbase', company: 'Coinbase', site: 'coinbase.com' },
  { ats: 'greenhouse', token: 'datadog', company: 'Datadog', site: 'datadoghq.com' },
  { ats: 'greenhouse', token: 'figma', company: 'Figma', site: 'figma.com' },
  { ats: 'greenhouse', token: 'faire', company: 'Faire', site: 'faire.com' },
  { ats: 'greenhouse', token: 'hootsuite', company: 'Hootsuite', site: 'hootsuite.com' },
  { ats: 'greenhouse', token: 'instacart', company: 'Instacart', site: 'instacart.com' },
  { ats: 'greenhouse', token: 'doordashusa', company: 'DoorDash', site: 'doordash.com' },
  { ats: 'greenhouse', token: 'reddit', company: 'Reddit', site: 'redditinc.com' },
  { ats: 'greenhouse', token: 'discord', company: 'Discord', site: 'discord.com' },
  { ats: 'greenhouse', token: 'duolingo', company: 'Duolingo', site: 'duolingo.com' },
  { ats: 'greenhouse', token: 'robinhood', company: 'Robinhood', site: 'robinhood.com' },
  { ats: 'greenhouse', token: 'brex', company: 'Brex', site: 'brex.com' },
  { ats: 'greenhouse', token: 'gusto', company: 'Gusto', site: 'gusto.com' },
  { ats: 'greenhouse', token: 'lyft', company: 'Lyft', site: 'lyft.com' },
  { ats: 'greenhouse', token: 'dropbox', company: 'Dropbox', site: 'dropbox.com' },
  { ats: 'greenhouse', token: 'pinterest', company: 'Pinterest', site: 'pinterest.com' },
  { ats: 'greenhouse', token: 'cloudflare', company: 'Cloudflare', site: 'cloudflare.com' },
  { ats: 'greenhouse', token: 'mongodb', company: 'MongoDB', site: 'mongodb.com' },
  { ats: 'greenhouse', token: 'okta', company: 'Okta', site: 'okta.com' },
  { ats: 'greenhouse', token: 'samsara', company: 'Samsara', site: 'samsara.com' },
  { ats: 'greenhouse', token: 'affirm', company: 'Affirm', site: 'affirm.com' },
  { ats: 'greenhouse', token: 'chime', company: 'Chime', site: 'chime.com' },
  { ats: 'greenhouse', token: 'toast', company: 'Toast', site: 'toasttab.com' },
  { ats: 'greenhouse', token: 'asana', company: 'Asana', site: 'asana.com' },
  { ats: 'greenhouse', token: 'gitlab', company: 'GitLab', site: 'gitlab.com' },
  { ats: 'greenhouse', token: 'databricks', company: 'Databricks', site: 'databricks.com' },
  { ats: 'greenhouse', token: 'anthropic', company: 'Anthropic', site: 'anthropic.com' },
  { ats: 'greenhouse', token: 'roblox', company: 'Roblox', site: 'roblox.com' },
  { ats: 'greenhouse', token: 'scaleai', company: 'Scale AI', site: 'scale.com' },
  { ats: 'greenhouse', token: 'waymo', company: 'Waymo', site: 'waymo.com' },
  { ats: 'greenhouse', token: 'sofi', company: 'SoFi', site: 'sofi.com' },
  { ats: 'greenhouse', token: 'oscar', company: 'Oscar Health', site: 'hioscar.com' },
  { ats: 'greenhouse', token: 'zocdoc', company: 'Zocdoc', site: 'zocdoc.com' },
  { ats: 'greenhouse', token: 'questrade', company: 'Questrade', site: 'questrade.com' },
  { ats: 'greenhouse', token: 'sweetgreen', company: 'Sweetgreen', site: 'sweetgreen.com' },
  { ats: 'greenhouse', token: 'spacex', company: 'SpaceX', site: 'spacex.com' },
  { ats: 'greenhouse', token: 'onemedical', company: 'One Medical', site: 'onemedical.com' },
  { ats: 'greenhouse', token: 'talkspace', company: 'Talkspace', site: 'talkspace.com' },
  { ats: 'greenhouse', token: 'twilio', company: 'Twilio', site: 'twilio.com' },
  { ats: 'greenhouse', token: 'elastic', company: 'Elastic', site: 'elastic.co' },
  { ats: 'greenhouse', token: 'flexport', company: 'Flexport', site: 'flexport.com' },
  { ats: 'greenhouse', token: 'oura', company: 'Oura', site: 'ouraring.com' },
  { ats: 'greenhouse', token: 'justworks', company: 'Justworks', site: 'justworks.com' },
  { ats: 'greenhouse', token: 'vercel', company: 'Vercel', site: 'vercel.com' },
  { ats: 'greenhouse', token: 'mercury', company: 'Mercury', site: 'mercury.com' },
  { ats: 'greenhouse', token: 'intercom', company: 'Intercom', site: 'intercom.com' },
  { ats: 'greenhouse', token: 'twitch', company: 'Twitch', site: 'twitch.tv' },
  { ats: 'greenhouse', token: 'carta', company: 'Carta', site: 'carta.com' },
  { ats: 'greenhouse', token: 'seatgeek', company: 'SeatGeek', site: 'seatgeek.com' },
  { ats: 'greenhouse', token: 'everlane', company: 'Everlane', site: 'everlane.com' },
  { ats: 'greenhouse', token: 'nextdoor', company: 'Nextdoor', site: 'nextdoor.com' },
  { ats: 'greenhouse', token: 'peloton', company: 'Peloton', site: 'onepeloton.com' },
  { ats: 'greenhouse', token: 'gofundme', company: 'GoFundMe', site: 'gofundme.com' },
  { ats: 'greenhouse', token: 'betterment', company: 'Betterment', site: 'betterment.com' },
  { ats: 'greenhouse', token: 'squarespace', company: 'Squarespace', site: 'squarespace.com' },
  // Ashby
  { ats: 'ashby', token: 'notion', company: 'Notion', site: 'notion.so' },
  { ats: 'ashby', token: 'ramp', company: 'Ramp', site: 'ramp.com' },
  { ats: 'ashby', token: 'wealthsimple', company: 'Wealthsimple', site: 'wealthsimple.com' },
  { ats: 'ashby', token: 'cohere', company: 'Cohere', site: 'cohere.com' },
  { ats: 'ashby', token: '1password', company: '1Password', site: '1password.com' },
  { ats: 'ashby', token: 'benevity', company: 'Benevity', site: 'benevity.com' },
  { ats: 'ashby', token: 'lightspeedhq', company: 'Lightspeed', site: 'lightspeedhq.com' },
  { ats: 'ashby', token: 'plaid', company: 'Plaid', site: 'plaid.com' },
  { ats: 'ashby', token: 'openai', company: 'OpenAI', site: 'openai.com' },
  { ats: 'ashby', token: 'snowflake', company: 'Snowflake', site: 'snowflake.com' },
  { ats: 'ashby', token: 'jobber', company: 'Jobber', site: 'getjobber.com' },
  { ats: 'ashby', token: 'hopper', company: 'Hopper', site: 'hopper.com' },
  { ats: 'ashby', token: 'koho', company: 'KOHO', site: 'koho.ca' },
  { ats: 'ashby', token: 'nerdwallet', company: 'NerdWallet', site: 'nerdwallet.com' },
  { ats: 'ashby', token: 'headway', company: 'Headway', site: 'headway.co' },
  { ats: 'ashby', token: 'harvey', company: 'Harvey', site: 'harvey.ai' },
  { ats: 'ashby', token: 'sierra', company: 'Sierra', site: 'sierra.ai' },
  { ats: 'ashby', token: 'perplexity', company: 'Perplexity', site: 'perplexity.ai' },
  { ats: 'ashby', token: 'supabase', company: 'Supabase', site: 'supabase.com' },
  { ats: 'ashby', token: 'elevenlabs', company: 'ElevenLabs', site: 'elevenlabs.io' },
  { ats: 'ashby', token: 'replit', company: 'Replit', site: 'replit.com' },
  { ats: 'ashby', token: 'vanta', company: 'Vanta', site: 'vanta.com' },
  { ats: 'ashby', token: 'watershed', company: 'Watershed', site: 'watershed.com' },
  { ats: 'ashby', token: 'posthog', company: 'PostHog', site: 'posthog.com' },
  // Lever
  { ats: 'lever', token: 'palantir', company: 'Palantir', site: 'palantir.com' },
  { ats: 'lever', token: 'wattpad', company: 'Wattpad', site: 'wattpad.com' },
  { ats: 'lever', token: 'achievers', company: 'Achievers', site: 'achievers.com' },
  { ats: 'lever', token: 'includedhealth', company: 'Included Health', site: 'includedhealth.com' },
  { ats: 'lever', token: 'ro', company: 'Ro', site: 'ro.co' },
  { ats: 'lever', token: 'gopuff', company: 'Gopuff', site: 'gopuff.com' },
  { ats: 'lever', token: 'veeva', company: 'Veeva Systems', site: 'veeva.com' },
  { ats: 'lever', token: 'zoox', company: 'Zoox', site: 'zoox.com' },
  { ats: 'lever', token: 'aledade', company: 'Aledade', site: 'aledade.com' },
  { ats: 'lever', token: 'matchgroup', company: 'Match Group', site: 'mtch.com' },
  { ats: 'lever', token: 'dnb', company: 'Dun & Bradstreet', site: 'dnb.com' },
  { ats: 'lever', token: 'jumpcloud', company: 'JumpCloud', site: 'jumpcloud.com' },
];

/** Description and salary are only worked out for postings a search returns:
    converting every posting of 60 boards up front blocks the server for seconds. */
export type Detail = { description: string; salary: Salary | null };

/** A board posting plus what the filters need, computed once per load. */
export type AtsPosting = {
  job: RawJob; // country, description and salary filled in per search
  detail: () => Detail;
  countries: JobCountry[];
  remote: boolean;
  /** Names a place outside the countries we serve. */
  foreign: boolean;
  /** Text the query must match (title plus team/department), as searchable(). */
  haystack: string;
  /** Every location string, for the "where" filter. */
  locations: string[];
};

export type BoardLoader = (board: Board, signal: AbortSignal) => Promise<AtsPosting[]>;

const BOARD_TTL = 30 * 60_000;
const LOAD_TIMEOUT = 25_000;
const CONCURRENCY = 16;
/** How long a search waits for boards that are still downloading (cold
    start) before answering with the ones already loaded. */
export const ATS_WAIT = 2_500;

const cache = feedCache<AtsPosting[]>(BOARD_TTL, BOARDS.length + 8);

// A small semaphore so a cold start doesn't open 90 sockets at once.
let active = 0;
const queue: (() => void)[] = [];
async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= CONCURRENCY) await new Promise<void>((r) => queue.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    queue.shift()?.();
  }
}

function loadBoard(board: Board, loader: BoardLoader): Promise<AtsPosting[]> {
  return cache.get(`${board.ats}:${board.token}`, () => withSlot(() => loader(board, AbortSignal.timeout(LOAD_TIMEOUT))));
}

/** Starts loading every board of a kind without waiting (cache warm-up). */
export function warmBoards(kind: AtsKind, loader: BoardLoader): void {
  for (const b of BOARDS) if (b.ats === kind) loadBoard(b, loader).catch(() => {});
}

/** Builds the per-posting filter data from its locations. */
export function posting(
  job: RawJob,
  locations: string[],
  extra: { detail: () => Detail; haystack?: string; countries?: JobCountry[]; remote?: boolean; foreign?: boolean },
): AtsPosting {
  let detail: Detail | undefined;
  const locs = locations.map((l) => l.trim()).filter(Boolean);
  const countries = new Set<JobCountry>(extra.countries ?? []);
  for (const l of locs) for (const c of detectCountries(l)) countries.add(c);
  return {
    job,
    detail: () => (detail ??= extra.detail()),
    countries: [...countries],
    remote: extra.remote ?? (job.remote === 'remote' || locs.some(isRemoteLocation)),
    foreign: !!extra.foreign || locs.some(isForeignLocation),
    haystack: searchable(`${job.title} ${extra.haystack ?? ''}`),
    locations: locs,
  };
}

function servesCountry(p: AtsPosting, country: JobCountry): boolean {
  if (p.countries.includes(country)) return true;
  // A bare "Remote" from these North American employers means US/Canada.
  return p.remote && p.countries.length === 0 && !p.foreign && (country === 'us' || country === 'ca');
}

/** Searches every board of one ATS: waits for the boards until the signal
    fires, then filters whatever has loaded. */
export async function searchBoards(kind: AtsKind, loader: BoardLoader, p: ProviderInput, signal: AbortSignal): Promise<RawJob[]> {
  const boards = BOARDS.filter((b) => b.ats === kind);
  const loads = boards.map((b) => loadBoard(b, loader).catch(() => [] as AtsPosting[]));
  const done: AtsPosting[][] = [];
  loads.forEach((l) => l.then((v) => done.push(v)));
  // Keep a cold instance alive until every board has loaded (and been shared),
  // even when this search answers before that.
  waitUntil(Promise.allSettled(loads));
  await Promise.race([Promise.all(loads), aborted(signal), new Promise((r) => setTimeout(r, ATS_WAIT))]);
  if (done.length === 0 && signal.aborted) throw new Error(`${kind}: boards still loading`);

  const terms = queryTerms(p.q);
  const hits: AtsPosting[] = [];
  for (const list of done) {
    for (const post of list) {
      if (!servesCountry(post, p.country)) continue;
      if (!hasAllTerms(post.haystack, terms)) continue;
      if (p.where && !post.locations.some((l) => whereMatches(l, p.where)) && !post.remote) continue;
      hits.push(post);
    }
  }
  hits.sort((a, b) => (b.job.postedAt ?? '').localeCompare(a.job.postedAt ?? ''));
  return pageSlice(hits, p.page).map((post) => ({
    ...post.job,
    ...post.detail(),
    country: post.countries.includes(p.country) ? p.country : '',
  }));
}
