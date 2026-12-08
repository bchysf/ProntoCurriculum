'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Check, Loader2, RotateCcw, Sparkles, Wand2 } from 'lucide-react';
import type { Design, ResumeData } from '@/lib/resume/schema';
import { cleanGroups, flattenSkills } from '@/lib/resume/normalise';
import { COUNTRY_CODES, conventionFor, countryName } from '@/lib/resume/conventions';
import { findCliches, hasFirstPerson } from '@/lib/ai/cvStandard';
import { api } from '@/lib/client/api';
import { CV_DEFAULTS, INTL } from '@/lib/i18n';
import { useLocale, useT } from '@/lib/i18n/client';
import { editorMessages } from './editorMessages';
import { cn } from '@/lib/cn';

type ItemKey = keyof (typeof editorMessages)['it']['check']['items'];
export type CheckResult = { id: ItemKey; ok: boolean; weight: number; section: string; detail?: string[] };

const bullets = (s: string) => s.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('-'));
const hasNumber = (s: string) => /\d/.test(s);

/** "03/2021" -> months; null without a year. */
function monthIndex(v: string) {
  const y = /(19|20)\d{2}/.exec(v);
  if (!y) return null;
  const mm = /^(\d{1,2})[/.-]/.exec(v.trim());
  return parseInt(y[0], 10) * 12 + (mm ? Math.min(12, parseInt(mm[1], 10)) : 1);
}

/** Deterministic checks, in the CV's own language where wording matters. */
export function runChecks(d: ResumeData, design: Design): CheckResult[] {
  const allBullets = d.experience.flatMap((e) => bullets(e.description));
  const withNum = allBullets.filter(hasNumber).length;
  const text = d.experience.map((e) => e.description).join('\n') + '\n' + d.summary;
  const cliches = [...new Set(findCliches(text, d.lang))];
  const skills = flattenSkills(cleanGroups(d.skillGroups));
  const conv = conventionFor(d.meta.country || (d.lang === 'IT' ? 'it' : 'gb'));
  const summaryLen = d.summary.trim().length;
  const badOrder = d.experience.some((e) => {
    if (e.current) return false;
    const a = monthIndex(e.from), b = monthIndex(e.to);
    return a !== null && b !== null && b < a;
  });
  const list: CheckResult[] = [
    { id: 'contacts', section: 'personal', weight: 12, ok: Boolean(d.personal.email && d.personal.phone) },
    { id: 'title', section: 'personal', weight: 6, ok: d.personal.title.trim().length > 2 },
    { id: summaryLen > 750 ? 'summaryLong' : 'summary', section: 'summary', weight: 10, ok: summaryLen >= 200 && summaryLen <= 750 },
    { id: 'exp', section: 'experience', weight: 14, ok: d.experience.length > 0 },
    { id: 'dates', section: 'experience', weight: 10, ok: d.experience.length > 0 && d.experience.every((e) => e.from.trim() && (e.current || e.to.trim())) },
    { id: 'order', section: 'experience', weight: 4, ok: !badOrder },
    { id: 'bullets', section: 'experience', weight: 10, ok: d.experience.length > 0 && d.experience.every((e) => bullets(e.description).length >= 2) },
    { id: 'numbers', section: 'experience', weight: 10, ok: allBullets.length > 0 && withNum / allBullets.length >= 0.3 },
    { id: 'weak', section: 'experience', weight: 6, ok: cliches.length === 0, detail: cliches.slice(0, 4) },
    { id: 'firstPerson', section: 'experience', weight: 4, ok: !allBullets.some((b) => hasFirstPerson(b.replace(/^-\s*/, ''), d.lang)) },
    { id: 'edu', section: 'education', weight: 8, ok: d.education.length > 0 },
    { id: 'skills', section: 'skills', weight: 8, ok: skills.length >= 5 },
    { id: 'langs', section: 'languages', weight: 6, ok: d.languages.length > 0 && d.languages.every((l) => l.level) },
  ];
  if (conv.photo === 'avoid' && design.showPhoto && d.personal.photo) list.push({ id: 'photo', section: 'design', weight: 6, ok: false });
  if (conv.privacyClause) list.push({ id: 'privacy', section: 'privacy', weight: 3, ok: d.privacyClause });
  return list;
}

export function score(checks: CheckResult[]) {
  const total = checks.reduce((n, c) => n + c.weight, 0);
  return Math.round((checks.filter((c) => c.ok).reduce((n, c) => n + c.weight, 0) / total) * 100);
}

/* ── recruiter review (AI) with one-click changes ─────────────────── */

type Change =
  | { type: 'set_title'; value: string }
  | { type: 'set_summary'; value: string }
  | { type: 'set_experience_description'; experienceId: string; value: string }
  | { type: 'add_skills'; values: string[] }
  | { type: 'remove_skills'; values: string[] }
  | { type: 'remove_photo' }
  | { type: 'set_privacy_clause'; value: boolean }
  | { type: 'sort_experiences' };
type Finding = { id: string; severity: 'high' | 'medium' | 'low'; title: string; message: string; fix: string; change: Change | null };
export type Patch = (doc: { data: ResumeData; design: Design }) => { data: ResumeData; design: Design };

const sortKey = (e: { current: boolean; from: string; to: string }) => (e.current ? Infinity : monthIndex(e.to) ?? monthIndex(e.from) ?? -Infinity);

function withSkills(d: ResumeData, groups: ResumeData['skillGroups']): ResumeData {
  const clean = cleanGroups(groups);
  return { ...d, skillGroups: clean, skills: flattenSkills(clean) };
}

/** A review change as a patch of the document (applied through the editor
 *  history, so Undo takes it back). */
function patchFor(c: Change): Patch {
  return ({ data, design }) => {
    switch (c.type) {
      case 'set_title': return { design, data: { ...data, personal: { ...data.personal, title: c.value } } };
      case 'set_summary': return { design, data: { ...data, summary: c.value } };
      case 'set_experience_description':
        return { design, data: { ...data, experience: data.experience.map((e) => (e.id === c.experienceId ? { ...e, description: c.value } : e)) } };
      case 'add_skills': {
        const groups = data.skillGroups.length ? data.skillGroups : [{ id: 'g0', name: '', skills: [] }];
        return { design, data: withSkills(data, groups.map((g, i) => (i === 0 ? { ...g, skills: [...g.skills, ...c.values] } : g))) };
      }
      case 'remove_skills': {
        const drop = new Set(c.values.map((v) => v.toLowerCase()));
        return { design, data: withSkills(data, data.skillGroups.map((g) => ({ ...g, skills: g.skills.filter((s) => !drop.has(s.toLowerCase())) }))) };
      }
      case 'remove_photo': return { data, design: { ...design, showPhoto: false } };
      case 'set_privacy_clause': return { design, data: { ...data, privacyClause: c.value } };
      case 'sort_experiences': return { design, data: { ...data, experience: [...data.experience].sort((a, b) => sortKey(b) - sortKey(a)) } };
    }
  };
}

const SEVERITY = { high: 'bg-coral', medium: 'bg-saffron', low: 'bg-teal' } as const;

export function CheckPanel({ data, design, onJump, onApply }: {
  data: ResumeData; design: Design; onJump: (section: string) => void; onApply: (patch: Patch) => void;
}) {
  const m = useT(editorMessages).check;
  const locale = useLocale();
  const checks = useMemo(() => runChecks(data, design), [data, design]);
  const s = score(checks);
  const tone = s >= 80 ? 'var(--color-teal)' : s >= 55 ? 'var(--color-saffron)' : 'var(--color-coral)';
  const country = (COUNTRY_CODES as readonly string[]).includes(data.meta.country) ? data.meta.country : CV_DEFAULTS[locale].country;
  const [ai, setAi] = useState<{ k: 'idle' } | { k: 'busy' } | { k: 'done'; verdict: string; findings: Finding[] } | { k: 'error'; msg: string }>({ k: 'idle' });
  const [applied, setApplied] = useState<string[]>([]);

  async function review() {
    setAi({ k: 'busy' }); setApplied([]);
    try {
      const r = await api<{ verdict: string; findings: Finding[] }>('/api/ai/review', {
        method: 'POST',
        json: { resume: data, country, targetRole: data.personal.title, uiLang: locale === 'en' ? 'EN' : 'IT', showPhoto: design.showPhoto && Boolean(data.personal.photo) },
      });
      setAi({ k: 'done', verdict: r.verdict, findings: r.findings });
    } catch (e) { setAi({ k: 'error', msg: e instanceof Error ? e.message : m.unavailable }); }
  }

  return (
    <div>
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 80 80" className="size-24 -rotate-90" aria-hidden>
          <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-cloud)" strokeWidth="8" />
          <motion.circle cx="40" cy="40" r="34" fill="none" stroke={tone} strokeWidth="8" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - s }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
        </svg>
        <div>
          <p className="text-4xl font-black tabular-nums tracking-tight">{s}<span className="text-lg text-mute">/100</span></p>
          <p className="text-[14px] text-mute">{s >= 80 ? m.verdict.good : s >= 55 ? m.verdict.ok : m.verdict.bad}</p>
        </div>
      </div>

      <ul className="mt-8 space-y-2">
        {checks.map((c, i) => {
          const [title, fix] = m.items[c.id];
          return (
            <motion.li key={c.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}>
              <button type="button" onClick={() => onJump(c.section)} disabled={c.ok} className={cn('flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors', !c.ok && 'hover:bg-cloud')}>
                <span className={cn('mt-0.5 grid size-6 flex-none place-items-center rounded-full', c.ok ? 'bg-teal-soft text-teal-deep' : 'bg-saffron-soft text-saffron-deep')}>
                  {c.ok ? <Check size={13} strokeWidth={3} /> : <AlertTriangle size={12} strokeWidth={2.5} />}
                </span>
                <span>
                  <span className={cn('block text-[14px] font-bold', c.ok && 'text-mute')}>{title}</span>
                  {!c.ok && <span className="mt-0.5 block font-body text-[13px] leading-snug text-mute">{fix}</span>}
                  {!c.ok && c.detail?.length ? <span className="mt-1 block font-body text-[12.5px] italic text-mute">{m.found(c.detail.map((x) => `“${x}”`).join(', '))}</span> : null}
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>

      <div className="mt-8 rounded-2xl bg-violet-soft p-5">
        <p className="text-[15px] font-bold text-violet-deep">{m.reviewTitle}</p>
        <p className="mt-1 font-body text-[13px] leading-relaxed text-ink-2">{m.reviewText(countryName(country, INTL[locale]))}</p>
        <button type="button" onClick={review} disabled={ai.k === 'busy'} className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet px-4 py-2 text-[13px] font-bold text-white hover:bg-violet-deep disabled:opacity-60">
          {ai.k === 'busy' ? <Loader2 size={14} className="animate-spin" /> : ai.k === 'done' ? <RotateCcw size={14} /> : <Sparkles size={14} />}
          {ai.k === 'busy' ? m.reviewBusy : ai.k === 'done' ? m.reviewAgain : m.reviewStart}
        </button>
        {ai.k === 'error' && <p className="mt-3 text-[13px] font-medium text-coral-deep">{ai.msg}</p>}
        {ai.k === 'done' && (
          <div className="mt-4 space-y-3">
            <p className="font-body text-[14px] font-medium text-ink">{ai.verdict}</p>
            <AnimatePresence initial={false}>
              {ai.findings.map((f, i) => {
                const done = applied.includes(f.id);
                return (
                  <motion.div key={f.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-xl bg-white p-3.5">
                    <p className="flex items-center gap-2 text-[14px] font-bold"><span className={cn('size-2 flex-none rounded-full', SEVERITY[f.severity])} aria-hidden />{f.title}</p>
                    <p className="mt-1 font-body text-[13px] leading-relaxed text-ink-2">{f.message}</p>
                    {f.fix && <p className="mt-1.5 font-body text-[13px] leading-relaxed text-teal-deep">{f.fix}</p>}
                    {f.change && (
                      <button
                        type="button" disabled={done}
                        onClick={() => { onApply(patchFor(f.change!)); setApplied((a) => [...a, f.id]); }}
                        className={cn('mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors', done ? 'bg-teal-soft text-teal-deep' : 'bg-ink text-white hover:bg-ink-2')}
                      >
                        {done ? <Check size={13} strokeWidth={3} /> : <Wand2 size={13} />} {done ? m.applied : m.apply}
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
