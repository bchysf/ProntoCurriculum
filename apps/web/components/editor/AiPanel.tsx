'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, Check, CircleDashed, Loader2, RotateCcw, Target, Wand2, X } from 'lucide-react';
import type { CvLang, ResumeData } from '@/lib/resume/schema';
import { applyOps, type Applied, type Op } from '@/lib/resume/assistantOps';
import { criteriaFor, sectionScore, sectionTargets, targetKey, type Criterion, type SectionTarget } from '@/lib/resume/criteria';
import { applySectionPatch, sectionText, type SectionResult } from '@/lib/resume/sectionPatch';
import { api } from '@/lib/client/api';
import { useLocale, useT } from '@/lib/i18n/client';
import { Segmented } from './DesignPanel';
import { aiMessages } from './aiMessages';
import type { Doc } from './useEditor';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
// The playground (no document id, dev only) has no account: it uses the dev twins of the AI routes.
const aiPath = (docId: string | null, feature: string) => (docId ? `/api/ai/${feature}` : `/api/dev/ai/${feature}`);

type Props = {
  docId: string | null;
  doc: Doc;
  update: (fn: (d: Doc) => Doc, opts?: { coalesce?: boolean }) => void;
  translate: (lang: CvLang) => Promise<void>;
  say: (text: string) => void;
};

export function AiPanel(props: Props) {
  const m = useT(aiMessages);
  const [mode, setMode] = useState<'chat' | 'sections'>('chat');
  const { doc, update } = props;
  return (
    <div className="space-y-5">
      <TargetRole value={doc.data.meta.targetRole} onChange={(v) => update((d) => ({ ...d, data: { ...d.data, meta: { ...d.data.meta, targetRole: v } } }))} />
      <Segmented value={mode} onChange={setMode} options={[{ id: 'chat', label: m.modes.chat }, { id: 'sections', label: m.modes.sections }]} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={mode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: EASE }}>
          {mode === 'chat' ? <Chat {...props} /> : <Sections {...props} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function TargetRole({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const m = useT(aiMessages).target;
  return (
    <label className="block rounded-2xl bg-white p-4 shadow-card">
      <span className="flex items-center gap-2 text-[12.5px] font-bold text-ink-2"><Target size={14} className="text-cobalt" /> {m.label}</span>
      <input
        value={value} maxLength={120} onChange={(e) => onChange(e.target.value)} placeholder={m.placeholder}
        className="mt-2 w-full bg-transparent text-[17px] font-bold tracking-[-0.01em] outline-none placeholder:font-medium placeholder:text-mute/55"
      />
      <span className="mt-1 block text-[12px] text-mute">{m.hint}</span>
    </label>
  );
}

/* ── chat: ask anything, edits land in the CV ───────────────────── */

type Msg = { role: 'user' | 'assistant'; content: string; applied?: Applied[]; snapshot?: Pick<Doc, 'data' | 'design'>; undone?: boolean };
type Reply = { reply: string; ops: Op[]; applied: Applied[]; translateTo: string | null };

function Chat({ docId, doc, update, translate, say }: Props) {
  const m = useT(aiMessages);
  const locale = useLocale();
  const key = `pc-assistant:${docId ?? 'playground'}`;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'thinking' | 'translating' | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);

  // The conversation survives a reload of the same CV (snapshots excepted: undo is for this visit).
  useEffect(() => {
    try { const raw = localStorage.getItem(key); if (raw) setMsgs((JSON.parse(raw) as Msg[]).map(({ snapshot: _s, ...x }) => x)); } catch { /* private mode */ }
  }, [key]);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(msgs.slice(-30).map(({ snapshot: _s, ...x }) => x))); } catch { /* quota */ }
  }, [key, msgs]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs.length, busy]);
  useEffect(() => () => abort.current?.abort(), []);

  const send = useCallback(async (raw: string) => {
    const content = raw.trim();
    if (!content || busy) return;
    const history: Msg[] = [...msgs, { role: 'user', content }];
    setMsgs(history); setText(''); setBusy('thinking');
    abort.current = new AbortController();
    try {
      const { data, design } = docRef.current;
      const r = await api<Reply>(aiPath(docId, 'assistant'), {
        method: 'POST', signal: abort.current.signal,
        json: { resume: data, design, uiLang: locale, messages: history.slice(-12).map(({ role, content: c }) => ({ role, content: c })) },
      });
      let snapshot: Msg['snapshot'];
      if (r.ops.length) {
        snapshot = { data: docRef.current.data, design: docRef.current.design };
        update((d) => {
          const out = applyOps({ data: d.data, design: d.design }, r.ops);
          return { ...d, data: out.doc.data, design: out.doc.design };
        }, { coalesce: false });
      }
      setMsgs((x) => [...x, { role: 'assistant', content: r.reply, applied: r.applied, snapshot }]);
      if (r.translateTo) {
        setBusy('translating');
        await translate(r.translateTo as CvLang);
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return;
      setMsgs((x) => [...x, { role: 'assistant', content: e instanceof Error && e.message ? e.message : m.chat.failed }]);
    } finally { setBusy(null); }
  }, [busy, msgs, locale, update, translate, m.chat.failed]);

  const revert = (i: number) => {
    const s = msgs[i]?.snapshot;
    if (!s) return;
    update((d) => ({ ...d, data: s.data, design: s.design }), { coalesce: false });
    setMsgs((x) => x.map((msg, j) => (j === i ? { ...msg, undone: true, snapshot: undefined } : msg)));
    say(m.chat.undone);
  };

  return (
    <div className="flex flex-col rounded-3xl bg-white shadow-card">
      <div className="max-h-[min(62vh,640px)] min-h-[260px] space-y-4 overflow-y-auto overscroll-contain p-5" data-lenis-prevent>
        {!msgs.length && (
          <div>
            <p className="font-body text-[14.5px] leading-relaxed text-ink-2">{m.chat.intro}</p>
            <motion.div initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.05 } } }} className="mt-4 flex flex-wrap gap-2">
              {m.chat.suggestions.map((s) => (
                <motion.button
                  key={s} type="button" variants={{ h: { opacity: 0, y: 8 }, s: { opacity: 1, y: 0 } }}
                  onClick={() => { if (s.endsWith(': ')) { setText(s); input.current?.focus(); } else void send(s); }}
                  className="rounded-full border border-line px-3.5 py-2 text-left text-[13px] font-bold text-ink-2 transition-colors hover:border-cobalt hover:bg-cobalt-soft hover:text-cobalt-deep"
                >{s.replace(/: $/, '…')}</motion.button>
              ))}
            </motion.div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {msgs.map((msg, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              {msg.role === 'user' ? (
                <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-ink px-4 py-2.5 font-body text-[14.5px] text-white">{msg.content}</p>
              ) : (
                <div className="max-w-[92%] space-y-2.5">
                  <p className="whitespace-pre-wrap rounded-2xl rounded-bl-md bg-cloud px-4 py-3 font-body text-[14.5px] leading-relaxed text-ink">{msg.content}</p>
                  {!!msg.applied?.length && (
                    <div className={cn('rounded-2xl border border-line p-3', msg.undone && 'opacity-50')}>
                      <p className="text-[12px] font-bold text-ink-2">{msg.undone ? m.chat.undone : m.chat.changes(msg.applied.length)}</p>
                      <ul className="mt-2 space-y-1">
                        {msg.applied.map((a, j) => (
                          <li key={j} className="flex items-start gap-2 text-[13px] text-ink-2">
                            <Check size={14} strokeWidth={3} className="mt-0.5 flex-none text-teal-deep" />
                            <span><b className="font-bold">{m.opSection[a.section]}</b> {m.opAction[a.action]}{a.name ? <span className="text-mute"> · {a.name}</span> : null}</span>
                          </li>
                        ))}
                      </ul>
                      {msg.snapshot && !msg.undone && (
                        <button type="button" onClick={() => revert(i)} className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-cloud px-3 py-1.5 text-[12.5px] font-bold text-ink-2 hover:bg-line">
                          <RotateCcw size={13} /> {m.chat.undo}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        {busy && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-3 text-[13px] font-bold text-mute">
            <span className="flex gap-1">
              {[0, 1, 2].map((d) => <motion.span key={d} className="size-1.5 rounded-full bg-cobalt" animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }} transition={{ duration: 0.9, repeat: Infinity, delay: d * 0.15 }} />)}
            </span>
            {busy === 'translating' ? m.chat.translating : m.chat.thinking}
          </motion.div>
        )}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex items-end gap-2 border-t border-line p-3">
        <textarea
          ref={input} value={text} rows={2} maxLength={4000} placeholder={m.chat.placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(text); } }}
          className="min-h-[52px] flex-1 resize-none rounded-2xl bg-cloud px-4 py-3 font-body text-[14.5px] outline-none placeholder:text-mute/60 focus:ring-2 focus:ring-cobalt/30"
        />
        <button type="submit" disabled={!text.trim() || !!busy} aria-label={m.chat.send} className="grid size-12 flex-none place-items-center rounded-2xl bg-cobalt text-white transition hover:bg-cobalt-deep disabled:opacity-40">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <ArrowUp size={19} />}
        </button>
      </form>
      {!!msgs.length && (
        <button type="button" onClick={() => { abort.current?.abort(); setMsgs([]); }} className="mx-auto mb-3 text-[12.5px] font-bold text-mute hover:text-ink">{m.chat.clear}</button>
      )}
    </div>
  );
}

/* ── section by section, against criteria ──────────────────────── */

type Run = { state: 'idle' | 'busy' | 'done' | 'error'; result?: SectionResult };

function Sections({ docId, doc, update, say }: Props) {
  const m = useT(aiMessages);
  const data = doc.data;
  const targets = useMemo(() => sectionTargets(data), [data]);
  const [runs, setRuns] = useState<Record<string, Run>>({});
  const [instruction, setInstruction] = useState('');
  const [all, setAll] = useState<{ done: number; total: number } | null>(null);
  const docRef = useRef(doc);
  docRef.current = doc;
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);

  const run = useCallback(async (t: SectionTarget) => {
    const k = targetKey(t);
    setRuns((r) => ({ ...r, [k]: { state: 'busy' } }));
    try {
      const result = await api<SectionResult>(aiPath(docId, 'optimize-section'), { method: 'POST', json: { resume: docRef.current.data, target: t, instruction: instruction.trim() || undefined } });
      setRuns((r) => ({ ...r, [k]: { state: 'done', result } }));
    } catch {
      setRuns((r) => ({ ...r, [k]: { state: 'error' } }));
    }
  }, [instruction, docId]);

  const runAll = async () => {
    stop.current = false;
    const todo = targets.filter((t) => criteriaFor(docRef.current.data, t).some((c) => !c.ok && c.fix !== 'you') || t.kind === 'experience' || t.kind === 'summary');
    setAll({ done: 0, total: todo.length });
    // Two at a time: fast enough, and gentle with the rate limit.
    let next = 0;
    const worker = async () => {
      while (next < todo.length && !stop.current) {
        const t = todo[next++];
        await run(t);
        setAll((a) => (a ? { ...a, done: a.done + 1 } : a));
      }
    };
    await Promise.all([worker(), worker()]);
    setAll(null);
  };

  const pending = targets.map((t) => ({ t, run: runs[targetKey(t)] })).filter((x) => x.run?.state === 'done' && x.run.result?.changed);

  const apply = (keys: string[]) => {
    const patches = keys.map((k) => runs[k]?.result?.patch).filter(Boolean);
    if (!patches.length) return;
    update((d) => ({ ...d, data: patches.reduce((acc, p) => applySectionPatch(acc, p!), d.data) }), { coalesce: false });
    setRuns((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !keys.includes(k))));
    say(keys.length > 1 ? m.sections.appliedAll : m.sections.applied);
  };

  const overall = Math.round(targets.reduce((n, t) => n + sectionScore(criteriaFor(data, t)), 0) / Math.max(1, targets.length));

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-white p-5 shadow-card">
        <div className="flex items-center gap-4">
          <Ring value={overall} />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold text-mute">{m.sections.score}</p>
            <p className="mt-0.5 font-body text-[13.5px] leading-snug text-ink-2">{m.sections.intro}</p>
          </div>
        </div>
        <label className="mt-4 block">
          <span className="text-[12.5px] font-bold text-ink-2">{m.sections.instruction}</span>
          <input value={instruction} maxLength={300} onChange={(e) => setInstruction(e.target.value)} placeholder={m.sections.instructionPh} className="mt-1.5 h-11 w-full rounded-xl border border-line px-3.5 font-body text-[14.5px] outline-none placeholder:text-mute/55 focus:border-cobalt" />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={!!all} onClick={() => void runAll()} className="inline-flex h-11 items-center gap-2 rounded-full bg-cobalt px-5 text-[14px] font-bold text-white transition hover:bg-cobalt-deep disabled:opacity-80">
            {all ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
            {all ? m.sections.running(Math.min(all.done + 1, all.total), all.total) : m.sections.all}
          </button>
          {pending.length > 0 && (
            <motion.button initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} type="button" onClick={() => apply(pending.map((x) => targetKey(x.t)))} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-bold text-white">
              <Check size={16} strokeWidth={3} /> {m.sections.applyAll(pending.length)}
            </motion.button>
          )}
        </div>
        {all && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-cloud">
            <motion.div className="h-full rounded-full bg-cobalt" animate={{ width: `${(all.done / Math.max(1, all.total)) * 100}%` }} transition={{ ease: EASE, duration: 0.6 }} />
          </div>
        )}
      </div>

      {targets.map((t, i) => (
        <SectionCard
          key={targetKey(t)} index={i} t={t} data={data} run={runs[targetKey(t)]}
          onRun={() => void run(t)} onApply={() => apply([targetKey(t)])}
          onDiscard={() => setRuns((r) => { const { [targetKey(t)]: _x, ...rest } = r; return rest; })}
        />
      ))}
    </div>
  );
}

function SectionCard({ t, index, data, run, onRun, onApply, onDiscard }: {
  t: SectionTarget; index: number; data: ResumeData; run?: Run; onRun: () => void; onApply: () => void; onDiscard: () => void;
}) {
  const m = useT(aiMessages);
  const before = criteriaFor(data, t);
  const result = run?.state === 'done' ? run.result : undefined;
  const afterData = result?.changed ? applySectionPatch(data, result.patch) : null;
  const after = afterData ? criteriaFor(afterData, t) : null;
  const exp = t.kind === 'experience' ? data.experience.find((e) => e.id === t.id) : null;
  const name = exp ? [exp.role, exp.company].filter(Boolean).join(' · ') : '';
  const score = sectionScore(after ?? before);
  const empty = !sectionText(data, t).trim();

  return (
    <motion.section
      layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE, delay: Math.min(index, 8) * 0.04 }}
      className={cn('rounded-3xl bg-white p-5 shadow-card ring-2 transition-[box-shadow]', afterData ? 'ring-cobalt/40' : 'ring-transparent')}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] font-bold tracking-[-0.01em]">{m.kinds[t.kind]}</h3>
          {name && <p className="truncate text-[13px] text-mute">{name}</p>}
        </div>
        <ScorePill value={score} improved={!!after && sectionScore(after) > sectionScore(before)} />
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {(after ?? before).map((c) => <CritChip key={c.id} c={c} label={m.crit[c.id]} youFix={m.sections.youFix} />)}
      </ul>

      <AnimatePresence initial={false}>
        {run?.state === 'busy' && (
          <motion.div key="busy" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-4 space-y-2">
              {[92, 78, 85].map((w, i) => (
                <motion.div key={i} className="h-3 rounded-full bg-gradient-to-r from-cloud via-cobalt-soft to-cloud bg-[length:200%_100%]" style={{ width: `${w}%` }} animate={{ backgroundPosition: ['100% 0', '-100% 0'] }} transition={{ duration: 1.4, repeat: Infinity, ease: 'linear', delay: i * 0.1 }} />
              ))}
            </div>
          </motion.div>
        )}
        {afterData && (
          <motion.div key="diff" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.45, ease: EASE }} className="overflow-hidden">
            <div className="mt-4 grid gap-3 xl:grid-cols-2">
              <TextBox label={m.sections.before} text={sectionText(data, t)} muted />
              <TextBox label={m.sections.after} text={sectionText(afterData, t)} />
            </div>
          </motion.div>
        )}
        {result && !result.changed && (
          <motion.p key="same" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 rounded-xl bg-teal-soft px-3.5 py-2.5 text-[13px] font-medium text-teal-deep">{m.sections.nothing}</motion.p>
        )}
        {run?.state === 'error' && (
          <motion.p key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 rounded-xl bg-coral-soft px-3.5 py-2.5 text-[13px] font-medium text-coral-deep">{m.sections.failed}</motion.p>
        )}
      </AnimatePresence>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {afterData ? (
          <>
            <button type="button" onClick={onApply} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-cobalt px-4 text-[13.5px] font-bold text-white hover:bg-cobalt-deep"><Check size={15} strokeWidth={3} /> {m.sections.apply}</button>
            <button type="button" onClick={onDiscard} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-bold text-ink-2 hover:bg-cloud"><X size={15} /> {m.sections.discard}</button>
            <button type="button" onClick={onRun} className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold text-mute hover:text-ink"><RotateCcw size={14} /> {m.sections.again}</button>
          </>
        ) : (
          <button type="button" onClick={onRun} disabled={run?.state === 'busy' || (empty && t.kind !== 'title' && t.kind !== 'summary' && t.kind !== 'skills')} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-cloud px-4 text-[13.5px] font-bold text-ink transition hover:bg-cobalt-soft hover:text-cobalt-deep disabled:opacity-50">
            {run?.state === 'busy' ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} {empty ? m.sections.empty : m.sections.one}
          </button>
        )}
      </div>
    </motion.section>
  );
}

function CritChip({ c, label, youFix }: { c: Criterion; label: string; youFix: string }) {
  const tone = c.ok ? 'bg-teal-soft text-teal-deep' : c.fix === 'you' ? 'bg-saffron-soft text-saffron-deep' : 'bg-coral-soft text-coral-deep';
  return (
    <motion.li layout className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-bold', tone)} title={!c.ok && c.fix === 'you' ? youFix : undefined}>
      {c.ok ? <Check size={12} strokeWidth={3} /> : <CircleDashed size={12} strokeWidth={2.5} />}
      {label}{!c.ok && c.fix === 'you' ? <span className="font-medium opacity-80"> · {youFix}</span> : null}
    </motion.li>
  );
}

function TextBox({ label, text, muted }: { label: string; text: string; muted?: boolean }) {
  return (
    <div className={cn('rounded-2xl p-3.5', muted ? 'bg-cloud' : 'bg-cobalt-soft/60')}>
      <p className={cn('text-[11.5px] font-bold', muted ? 'text-mute' : 'text-cobalt-deep')}>{label}</p>
      <p className={cn('mt-1.5 whitespace-pre-wrap font-body text-[13.5px] leading-relaxed', muted ? 'text-ink-2/80' : 'text-ink')}>{text || '—'}</p>
    </div>
  );
}

function ScorePill({ value, improved }: { value: number; improved: boolean }) {
  const tone = value >= 85 ? 'bg-teal-soft text-teal-deep' : value >= 60 ? 'bg-saffron-soft text-saffron-deep' : 'bg-coral-soft text-coral-deep';
  return (
    <motion.span key={value} initial={{ scale: improved ? 1.25 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }} className={cn('flex-none rounded-full px-2.5 py-1 text-[12.5px] font-black tabular-nums', tone)}>
      {value}%
    </motion.span>
  );
}

function Ring({ value }: { value: number }) {
  const r = 26, c = 2 * Math.PI * r;
  const color = value >= 85 ? 'var(--color-teal)' : value >= 60 ? 'var(--color-saffron)' : 'var(--color-coral)';
  return (
    <div className="relative grid size-16 flex-none place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-cloud)" strokeWidth="6" />
        <motion.circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1, ease: EASE }} />
      </svg>
      <span className="text-[15px] font-black tabular-nums">{value}</span>
    </div>
  );
}

