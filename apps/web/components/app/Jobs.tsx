'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Bookmark, BookmarkCheck, Check, ChevronDown, Loader2, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import {
  EMPLOYMENT_TYPES, JOB_CATEGORIES, JOB_COUNTRIES, SENIORITIES, WORK_MODES,
  type EmploymentType, type JobCategory, type JobCountry, type RankedJob, type SearchResponse, type Seniority, type WorkMode,
} from '@/lib/jobs/types';
import { jobsMessages } from './jobsMessages';
import { cn } from '@/lib/cn';
import { Meter } from './Meter';

/* The job board. Deliberately quiet: one list divided by hairlines, plain
   text filters with counts, the employer's own logo where we know it, and
   numbers set in tabular figures. Typography carries the hierarchy. */

const EASE = [0.16, 1, 0.3, 1] as const;
type Sort = 'match' | 'hot' | 'recent' | 'salary';
type ForYou = { country: JobCountry; titles: string[]; skills: string[]; best: RankedJob[]; hot: RankedJob[]; initial?: SearchResponse & { country: string } };
type Filters = { category: JobCategory[]; seniority: Seniority[]; mode: WorkMode[]; type: EmploymentType[]; posted: number | null; salaryMin: number | null };
const NO_FILTERS: Filters = { category: [], seniority: [], mode: [], type: [], posted: null, salaryMin: null };

const FIELD_TONES = [
  { text: 'text-cobalt', bar: 'bg-cobalt' },
  { text: 'text-coral-deep', bar: 'bg-coral' },
  { text: 'text-teal-deep', bar: 'bg-teal' },
  { text: 'text-violet', bar: 'bg-violet' },
  { text: 'text-saffron-deep', bar: 'bg-saffron' },
] as const;
const fieldTone = (c: JobCategory) => FIELD_TONES[Math.max(0, JOB_CATEGORIES.indexOf(c)) % FIELD_TONES.length]!;

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '·';
const daysSince = (iso: string | null) => (iso ? (Date.now() - new Date(iso).getTime()) / 86_400_000 : null);
const domainOf = (url?: string) => { try { return url ? new URL(url).hostname.replace(/^www\./, '') : ''; } catch { return ''; } };

/* Compact amounts by hand: Intl's compact notation differs between Node and
   browsers, which broke hydration. 92500 -> "$92.5K", 1200000 -> "€1.2M". */
const SYMBOL: Record<string, string> = { USD: '$', CAD: 'CA$', GBP: '£', EUR: '€', CHF: 'CHF ', PLN: 'zł ', AUD: 'A$' };
function money(locale: 'it' | 'en', currency: string, n: number) {
  const [v, unit] = n >= 1_000_000 ? [n / 1_000_000, 'M'] : n >= 1000 ? [n / 1000, 'K'] : [n, ''];
  const num = (Math.round(v * 10) / 10).toString().replace('.', locale === 'it' ? ',' : '.');
  return `${SYMBOL[currency] ?? currency + ' '}${num}${unit}`;
}
function salaryText(j: RankedJob, locale: 'it' | 'en'): string | null {
  const s = j.annualSalary;
  if (!s || (!s.min && !s.max)) return null;
  const lo = s.min ? money(locale, s.currency, s.min) : null;
  const hi = s.max ? money(locale, s.currency, s.max) : null;
  return lo && hi && lo !== hi ? `${lo} – ${hi}` : (lo ?? hi);
}

/** apiBase: /api/dev/jobs in the dev playground, which has no account. */
export function Jobs({ initialCountry, apiBase = '/api/jobs' }: { initialCountry: JobCountry; apiBase?: string }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const to = useHref();
  const [q, setQ] = useState('');
  const [where, setWhere] = useState('');
  const [country, setCountry] = useState<JobCountry>(initialCountry);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>('match');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<(SearchResponse & { country: string }) | null>(null);
  const [jobs, setJobs] = useState<RankedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [forYou, setForYou] = useState<ForYou | null | 'none'>(null);
  const [open, setOpen] = useState<RankedJob | null>(null);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const submitted = useRef({ q: '', where: '', country: initialCountry });
  const seq = useRef(0);
  const haveInitial = useRef(false);

  const run = useCallback(async (opts: { page?: number; append?: boolean } = {}) => {
    const id = ++seq.current;
    const s = submitted.current;
    const p = new URLSearchParams({ q: s.q, where: s.where, country: s.country, sort, page: String(opts.page ?? 1), locale });
    if (filters.category.length) p.set('category', filters.category.join(','));
    if (filters.seniority.length) p.set('seniority', filters.seniority.join(','));
    if (filters.mode.length) p.set('mode', filters.mode.join(','));
    if (filters.type.length) p.set('type', filters.type.join(','));
    if (filters.posted) p.set('posted', String(filters.posted));
    if (filters.salaryMin) p.set('salaryMin', String(filters.salaryMin));
    setLoading(true); setError('');
    try {
      const r = await api<SearchResponse & { country: string }>(`${apiBase}/search?${p}`);
      if (id !== seq.current) return;
      setRes(r);
      setJobs((prev) => {
        if (!opts.append) return r.jobs;
        const seen = new Set(prev.map((j) => j.id));
        return [...prev, ...r.jobs.filter((j) => !seen.has(j.id))];
      });
      setPage(opts.page ?? 1);
    } catch (e) {
      if (id === seq.current) setError(e instanceof Error && e.message ? e.message : m.failed);
    } finally { if (id === seq.current) setLoading(false); }
  }, [filters, sort, locale, m.failed, apiBase]);

  // First load: the picks for this user, then a search for their main role.
  useEffect(() => {
    let alive = true;
    api<ForYou>(`${apiBase}/for-you?locale=${locale}&country=${initialCountry}`)
      .then((r) => {
        if (!alive) return;
        setForYou(r);
        const first = r.titles[0] ?? '';
        setQ(first);
        submitted.current = { q: first, where: '', country: r.country };
        setCountry(r.country);
        if (r.initial) {
          haveInitial.current = true;
          setRes(r.initial);
          setJobs(r.initial.jobs);
          setLoading(false);
        }
      })
      .catch(() => { if (alive) setForYou('none'); });
    return () => { alive = false; };
  }, [locale, initialCountry, apiBase]);

  // Every change of filters or order searches again (from page 1).
  // The first results arrive with the picks, so that first search is skipped.
  useEffect(() => {
    if (forYou === null) return;
    if (haveInitial.current) { haveInitial.current = false; return; }
    void run();
  }, [run, forYou]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    submitted.current = { q: q.trim(), where: where.trim(), country };
    setFilters((f) => ({ ...f, category: [] }));
    void run();
  };

  const toggle = <K extends 'category' | 'seniority' | 'mode' | 'type'>(k: K, v: Filters[K][number]) =>
    setFilters((f) => ({ ...f, [k]: (f[k] as string[]).includes(v) ? (f[k] as string[]).filter((x) => x !== v) : [...f[k], v] }));
  const active = filters.category.length + filters.seniority.length + filters.mode.length + filters.type.length + (filters.posted ? 1 : 0) + (filters.salaryMin ? 1 : 0);

  const save = async (j: RankedJob) => {
    if (saved.has(j.id)) return;
    await api('/api/applications', {
      method: 'POST',
      json: { company: (j.company || m.hidden).slice(0, 200), role: j.title.slice(0, 200), url: j.url.slice(0, 2000), location: j.location.slice(0, 200), status: 'wishlist', notes: salaryText(j, locale) ?? undefined },
    }).then(() => setSaved((s) => new Set(s).add(j.id))).catch(() => undefined);
  };

  const facets = res?.facets;
  const cats = facets ? JOB_CATEGORIES.filter((c) => facets.category[c]).sort((a, b) => (facets.category[b] ?? 0) - (facets.category[a] ?? 0)) : [];

  return (
    <div className="mx-auto max-w-[1240px]">
      <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
        {m.title}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="mt-3 max-w-xl font-body text-[16px] text-mute">{m.lead}</motion.p>

      {/* ── search ── */}
      <motion.form
        onSubmit={submit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
        className="mt-8 grid overflow-hidden rounded-2xl border border-line bg-white transition-[border-color,box-shadow] focus-within:border-cobalt focus-within:shadow-[0_0_0_4px_rgb(47_69_255/0.12)] md:grid-cols-[1.5fr_1fr_190px_auto]"
      >
        <SearchField label={m.what} value={q} onChange={setQ} placeholder={m.whatPh} />
        <SearchField label={m.where} value={where} onChange={setWhere} placeholder={m.wherePh} />
        <label className="relative flex flex-col justify-center border-t border-line px-5 py-3 md:border-l md:border-t-0">
          <span className="text-[12px] font-bold text-mute">{m.country}</span>
          <select value={country} onChange={(e) => setCountry(e.target.value as JobCountry)} className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-[15px] font-bold outline-none">
            {JOB_COUNTRIES.map((c) => <option key={c} value={c}>{m.countries[c]}</option>)}
          </select>
          <ChevronDown size={15} className="pointer-events-none absolute bottom-4 right-4 text-mute" />
        </label>
        <button type="submit" className="m-2 inline-flex items-center justify-center gap-2 rounded-xl bg-cobalt px-7 py-3.5 text-[15px] font-bold text-white shadow-[0_14px_30px_-14px_rgb(47_69_255/0.9)] transition-[background-color,transform] hover:bg-cobalt-deep active:scale-[0.98]">
          {loading ? <Loader2 size={17} className="animate-spin" /> : <Search size={17} />} {m.search}
        </button>
      </motion.form>

      <Picks data={forYou} onOpen={setOpen} toProfile={to('profile')} />

      <div className="mt-14 grid items-start gap-10 lg:grid-cols-[232px_minmax(0,1fr)]">
        {/* ── filters: plain lists, counts on the right ── */}
        <aside className={cn('lg:sticky lg:top-8 lg:block', showFilters ? 'block' : 'hidden')}>
          <div className="flex items-baseline justify-between">
            <p className="text-[15px] font-bold">{m.filters}</p>
            {active > 0 && <button type="button" onClick={() => setFilters(NO_FILTERS)} className="text-[13px] font-bold text-cobalt hover:underline">{m.reset}</button>}
          </div>
          {cats.length > 0 && (
            <FilterGroup title={m.categories}>
              {cats.map((c) => <Option key={c} on={filters.category.includes(c)} label={m.cat[c]} count={facets ? (facets.category[c] ?? 0) : undefined} onClick={() => toggle('category', c)} />)}
            </FilterGroup>
          )}
          <FilterGroup title={m.mode}>
            {WORK_MODES.map((v) => <Option key={v} on={filters.mode.includes(v)} label={m.modes[v]} count={facets ? (facets.workMode[v] ?? 0) : undefined} onClick={() => toggle('mode', v)} />)}
          </FilterGroup>
          <FilterGroup title={m.level}>
            {SENIORITIES.map((v) => <Option key={v} on={filters.seniority.includes(v)} label={m.seniority[v]} count={facets ? (facets.seniority[v] ?? 0) : undefined} onClick={() => toggle('seniority', v)} />)}
          </FilterGroup>
          <FilterGroup title={m.type}>
            {EMPLOYMENT_TYPES.map((v) => <Option key={v} on={filters.type.includes(v)} label={m.types[v]} count={facets ? (facets.employmentType[v] ?? 0) : undefined} onClick={() => toggle('type', v)} />)}
          </FilterGroup>
          <FilterGroup title={m.posted}>
            {m.postedOpts.map(([d, label]) => <Option key={d} radio on={filters.posted === d} label={label} onClick={() => setFilters((f) => ({ ...f, posted: f.posted === d ? null : d }))} />)}
          </FilterGroup>
          <FilterGroup title={m.salary}>
            <SalarySelect value={filters.salaryMin} country={res?.country ?? country} anyLabel={m.anySalary} onChange={(v) => setFilters((f) => ({ ...f, salaryMin: v }))} />
          </FilterGroup>
        </aside>

        {/* ── results ── */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-line">
            <div className="pb-3">
              <button type="button" onClick={() => setShowFilters((v) => !v)} className="mr-4 inline-flex items-center gap-2 text-[14px] font-bold lg:hidden">
                <SlidersHorizontal size={15} /> {m.filters}{active ? ` (${active})` : ''}
              </button>
              <span className="text-[14px] font-bold tabular-nums text-ink-2">{res ? m.results(res.total) : ' '}</span>
            </div>
            <LayoutGroup id="job-sort">
              <nav className="ml-auto flex gap-5" aria-label={m.sort}>
                {(['match', 'hot', 'recent', 'salary'] as const).filter((s) => s !== 'match' || res?.personalised !== false).map((s) => (
                  <button key={s} type="button" onClick={() => setSort(s)} className={cn('relative pb-3 text-[14px] font-bold transition-colors', sort === s ? 'text-cobalt' : 'text-mute hover:text-ink')}>
                    {m.sorts[s]}
                    {sort === s && <motion.span layoutId="sort-line" className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-cobalt" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                  </button>
                ))}
              </nav>
            </LayoutGroup>
          </div>

          {loading && !jobs.length && <Skeletons label={m.loading} />}
          {error && <p className="mt-6 rounded-xl border border-coral/30 px-5 py-4 text-[14px] font-medium text-coral-deep">{error}</p>}
          {!loading && !error && res && !jobs.length && <p className="py-16 text-center font-body text-[15px] text-mute">{m.none}</p>}

          <ul className={cn('divide-y divide-line transition-opacity', loading && jobs.length > 0 && 'opacity-50')}>
            {jobs.map((j, i) => (
              <motion.li key={j.id} layout="position" initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.5, ease: EASE, delay: Math.min(i % 20, 6) * 0.03 }}>
                <Row j={j} onOpen={() => setOpen(j)} saved={saved.has(j.id)} onSave={() => void save(j)} />
              </motion.li>
            ))}
          </ul>

          {res && jobs.length > 0 && page < 5 && res.jobs.length >= 20 && (
            <button type="button" disabled={loading} onClick={() => void run({ page: page + 1, append: true })} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white text-[14px] font-bold transition-colors hover:border-ink disabled:opacity-60">
              {loading && <Loader2 size={16} className="animate-spin" />} {m.more}
            </button>
          )}
          {res && (
            <p className="pt-6 text-[12.5px] text-mute">{res.providers.filter((p) => p.ok && p.count > 0).map((p) => p.provider).join(', ')}</p>
          )}
        </section>
      </div>

      <JobDrawer job={open} onClose={() => setOpen(null)} saved={open ? saved.has(open.id) : false} onSave={() => open && void save(open)} />
    </div>
  );
}

/* ── pieces ──────────────────────────────────────────────────────── */

function SearchField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex flex-col justify-center px-5 py-3 [&+&]:border-t [&+&]:border-line md:[&+&]:border-l md:[&+&]:border-t-0">
      <span className="text-[12px] font-bold text-mute">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={120} className="w-full bg-transparent text-[15.5px] font-bold outline-none placeholder:font-medium placeholder:text-mute/55" />
    </label>
  );
}

/** The employer's logo when we know its site, otherwise its initials. */
function Logo({ j, size = 44 }: { j: RankedJob; size?: number }) {
  const domain = domainOf(j.companyUrl);
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid flex-none place-items-center overflow-hidden rounded-xl border border-line bg-white text-[13px] font-bold text-ink-2" style={{ width: size, height: size }}>
      {domain && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=128`} alt="" width={size - 16} height={size - 16} onError={() => setFailed(true)} className="object-contain" />
      ) : initials(j.company || j.title)}
    </span>
  );
}

function meta(j: RankedJob, m: { hidden: string; ago: (d: number) => string }) {
  const days = daysSince(j.postedAt);
  return [j.company || m.hidden, j.location, days !== null ? m.ago(days) : ''].filter(Boolean).join('  ·  ');
}

function Row({ j, onOpen, saved, onSave }: { j: RankedJob; onOpen: () => void; saved: boolean; onSave: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const salary = salaryText(j, locale);
  const facts = [m.modes[j.workMode], m.seniority[j.seniority], j.employmentType !== 'full-time' ? m.types[j.employmentType] : ''].filter(Boolean);
  const tone = fieldTone(j.category);
  return (
    <div className="group relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-3 px-1 py-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-3">
      <button type="button" onClick={onOpen} className="peer absolute inset-0 rounded-xl transition-colors hover:bg-white" aria-label={j.title} />
      <span aria-hidden className="pointer-events-none absolute inset-y-4 left-0 w-[3px] origin-top scale-y-0 rounded-full bg-cobalt transition-transform duration-300 peer-hover:scale-y-100" />
      <span className="pointer-events-none relative"><Logo j={j} /></span>
      <div className="pointer-events-none relative min-w-0">
        <p className="text-[16.5px] font-bold leading-snug tracking-[-0.01em] transition-colors group-hover:text-cobalt">{j.title}</p>
        <p className="mt-1 truncate text-[13.5px] text-ink-2">{meta(j, m)}</p>
        <p className="mt-1.5 text-[13px] text-mute"><span className={cn('font-bold', tone.text)}>{m.cat[j.category]}</span>{facts.length ? ` · ${facts.join(', ')}` : ''}</p>
        {j.match?.reasons[0] && <p className="mt-2 text-[13px] text-ink-2">{j.match.reasons.slice(0, 2).join('. ')}.</p>}
      </div>
      <div className="relative col-span-2 flex items-center justify-between gap-5 sm:col-span-1 sm:flex-col sm:items-end sm:justify-start">
        <p className={cn('pointer-events-none text-[14.5px] tabular-nums', salary ? 'font-bold text-ink' : 'text-mute')}>{salary ?? '—'}</p>
        <div className="flex items-center gap-3">
          {j.match && <span className="pointer-events-none"><Meter value={j.match.score} label={m.match} size="sm" /></span>}
          <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} title={saved ? m.saved : m.save} className={cn('grid size-9 place-items-center rounded-lg border transition-colors', saved ? 'border-cobalt bg-cobalt text-white' : 'border-line bg-white text-ink-2 hover:border-cobalt hover:text-cobalt')}>
            {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}

function Picks({ data, onOpen, toProfile }: { data: ForYou | null | 'none'; onOpen: (j: RankedJob) => void; toProfile: string }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  if (data === null) {
    return <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse bg-white" />)}</div>;
  }
  if (data === 'none' || !data.best.length) {
    return (
      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-y border-line py-5">
        <p className="font-body text-[15px] text-ink-2">{m.forYouEmpty}</p>
        <Link href={toProfile} className="inline-flex items-center gap-1.5 text-[14px] font-bold text-cobalt hover:underline">{m.completeProfile} <ArrowUpRight size={15} /></Link>
      </div>
    );
  }
  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[26px] font-bold tracking-[-0.03em]">{m.forYou}</h2>
        <p className="font-body text-[14px] text-mute">{m.forYouFrom(data.titles.join(', '))}</p>
      </div>
      <div className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-3">
        {data.best.slice(0, 6).map((j, i) => (
          <motion.button
            key={j.id} type="button" onClick={() => onOpen(j)}
            initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.05 * i }}
            className="group relative flex flex-col bg-white p-5 pt-6 text-left transition-colors hover:bg-cloud/60"
          >
            <motion.span aria-hidden className={cn('absolute inset-x-0 top-0 h-1 origin-left', fieldTone(j.category).bar)} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, ease: EASE, delay: 0.2 + 0.06 * i }} />
            <div className="flex items-start gap-3">
              <Logo j={j} size={40} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[15.5px] font-bold leading-snug transition-colors group-hover:text-cobalt">{j.title}</p>
                <p className="mt-0.5 truncate text-[13px] text-mute">{j.company || m.hidden}, {j.location}</p>
              </div>
            </div>
            <p className="mt-3 line-clamp-2 text-[13px] text-ink-2">{j.match?.reasons[0]}</p>
            <div className="mt-auto flex items-end justify-between gap-3 pt-5">
              <span className="text-[13.5px] font-bold tabular-nums">{salaryText(j, locale) ?? ''}</span>
              {j.match && <Meter value={j.match.score} label={m.match} size="sm" delay={0.3 + 0.06 * i} />}
            </div>
          </motion.button>
        ))}
      </div>

      {data.hot.length > 0 && (
        <div className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[20px] font-bold tracking-[-0.02em]">{m.hot}</h2>
            <p className="font-body text-[13.5px] text-mute">{m.hotText}</p>
          </div>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {data.hot.slice(0, 5).map((j) => {
              const days = daysSince(j.postedAt);
              return (
                <li key={j.id}>
                  <button type="button" onClick={() => onOpen(j)} className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3 text-left transition-colors hover:bg-white sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_auto_96px_auto] sm:px-2">
                    <span className="truncate text-[14.5px] font-bold transition-colors group-hover:text-coral-deep">{j.title}</span>
                    <span className="hidden truncate text-[13.5px] text-ink-2 sm:block">{j.company || m.hidden}, {j.location}</span>
                    <span className="hidden whitespace-nowrap text-[13px] text-mute sm:block">{days !== null ? m.ago(days) : ''} · {m.sources(j.sources.length)}</span>
                    <span aria-hidden className="hidden h-1.5 overflow-hidden rounded-full bg-coral-soft sm:block">
                      <motion.span className="block h-full rounded-full bg-coral" initial={{ width: 0 }} whileInView={{ width: `${Math.max(8, Math.min(100, j.hot))}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: EASE }} />
                    </span>
                    <span className="whitespace-nowrap text-right text-[13.5px] font-bold tabular-nums">{salaryText(j, locale) ?? ''}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function JobDrawer({ job, onClose, saved, onSave }: { job: RankedJob | null; onClose: () => void; saved: boolean; onSave: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const to = useHref();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!job) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [job, onClose]);

  const tailor = () => {
    if (!job) return;
    try {
      sessionStorage.setItem('pc-tailor-job', JSON.stringify({ text: `${job.title}\n${job.company}\n${job.location}\n\n${job.description}`.slice(0, 12000), title: job.title, company: job.company, url: job.url }));
    } catch { /* private mode: the user pastes the ad instead */ }
    window.location.assign(to('tailor'));
  };

  const days = job ? daysSince(job.postedAt) : null;
  const facts: Array<[string, string]> = job ? [
    [m.categories, m.cat[job.category]],
    [m.mode, m.modes[job.workMode]],
    [m.level, m.seniority[job.seniority]],
    [m.type, m.types[job.employmentType]],
    [m.salary, salaryText(job, locale) ?? m.salaryNa],
    [m.posted, days !== null ? m.ago(days) : '—'],
  ] : [];

  return (
    <AnimatePresence>
      {job && (
        <motion.div className="fixed inset-0 z-50 flex justify-end bg-ink/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside
            role="dialog" aria-modal aria-label={job.title}
            initial={reduce ? { opacity: 0 } : { x: '100%' }} animate={reduce ? { opacity: 1 } : { x: 0 }} exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 280, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex h-full w-full max-w-[620px] flex-col border-l border-line bg-white"
          >
            <motion.span aria-hidden className={cn('absolute inset-x-0 top-0 z-10 h-1.5 origin-left', fieldTone(job.category).bar)} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, ease: EASE, delay: 0.15 }} />
            <div className="flex-none border-b border-line px-6 pb-6 pt-6 sm:px-9">
              <div className="flex items-start justify-between gap-4">
                <Logo j={job} size={52} />
                <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-lg border border-line text-ink-2 hover:border-ink" aria-label={m.close}><X size={17} /></button>
              </div>
              <h2 className="mt-5 text-[27px] font-bold leading-[1.15] tracking-[-0.03em]">{job.title}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[15px] text-ink-2">
                <span className="font-bold text-ink">{job.company || m.hidden}</span>
                {job.location && <span className="inline-flex items-center gap-1"><MapPin size={14} className="text-mute" /> {job.location}</span>}
              </p>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-7 sm:px-9" data-lenis-prevent>
              <motion.dl initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.04, delayChildren: 0.15 } } }} className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                {facts.map(([k, v]) => (
                  <motion.div key={k} variants={{ h: { opacity: 0, y: 8 }, s: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } } }}>
                    <dt className="text-[12px] text-mute">{k}</dt>
                    <dd className={cn('mt-0.5 text-[14.5px] font-bold tabular-nums', k === m.categories && fieldTone(job.category).text)}>{v}</dd>
                  </motion.div>
                ))}
              </motion.dl>

              {job.match && (
                <section className="mt-8 border-t border-line pt-6">
                  <div className="flex items-end justify-between gap-6">
                    <p className="text-[15px] font-bold">{m.whyTitle}</p>
                    <p className="text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums text-cobalt">{job.match.score}<span className="text-[16px] text-mute">%</span></p>
                  </div>
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-line"><motion.div className="h-full rounded-full bg-cobalt" initial={{ width: 0 }} animate={{ width: `${job.match.score}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.2 }} /></div>
                  <ul className="mt-4 space-y-1.5">
                    {job.match.reasons.map((r) => <li key={r} className="flex items-start gap-2.5 text-[14px] text-ink-2"><Check size={15} strokeWidth={2.5} className="mt-0.5 flex-none text-teal" /> {r}</li>)}
                  </ul>
                  {(job.match.matchedSkills.length > 0 || job.match.missingSkills.length > 0) && (
                    <div className="mt-6 grid gap-6 sm:grid-cols-2">
                      {job.match.matchedSkills.length > 0 && <SkillList title={m.youHave} skills={job.match.matchedSkills} strong />}
                      {job.match.missingSkills.length > 0 && <SkillList title={m.youMiss} skills={job.match.missingSkills} hint={m.missHint} />}
                    </div>
                  )}
                </section>
              )}

              <section className="mt-8 border-t border-line pt-6">
                <p className="text-[15px] font-bold">{m.description}</p>
                <div className="mt-3 space-y-3.5 font-body text-[15px] leading-[1.65] text-ink-2">
                  {job.description.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
                </div>
                <p className="mt-5 text-[12.5px] text-mute">{m.via(job.sources.join(', '))}</p>
              </section>
            </div>

            <div className="flex flex-none gap-2 border-t border-line p-4 sm:px-9">
              <a href={job.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-cobalt px-6 text-[14.5px] font-bold text-white transition-colors hover:bg-cobalt-deep">
                {m.apply} <ArrowUpRight size={17} />
              </a>
              <button type="button" onClick={tailor} className="inline-flex h-12 flex-[1.35] items-center justify-center whitespace-nowrap rounded-xl border border-line px-5 text-[14px] font-bold transition-colors hover:border-ink">
                {m.tailor}
              </button>
              <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} title={saved ? m.saved : m.save} className={cn('grid size-12 flex-none place-items-center rounded-xl border transition-colors', saved ? 'border-cobalt bg-cobalt text-white' : 'border-line hover:border-cobalt hover:text-cobalt')}>
                {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SkillList({ title, skills, hint, strong }: { title: string; skills: string[]; hint?: string; strong?: boolean }) {
  return (
    <div>
      <p className="text-[12.5px] text-mute">{title}</p>
      <p className={cn('mt-1 text-[14px] leading-relaxed', strong ? 'font-bold text-ink' : 'text-ink-2')}>{skills.join(', ')}</p>
      {hint && <p className="mt-2 text-[12.5px] text-mute">{hint}</p>}
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 border-t border-line pt-4">
      <p className="text-[12.5px] font-bold text-mute">{title}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Option({ on, label, count, onClick, radio }: { on: boolean; label: string; count?: number; onClick: () => void; radio?: boolean }) {
  if (count === 0) return null;
  return (
    <button type="button" onClick={onClick} role={radio ? 'radio' : 'checkbox'} aria-checked={on} className="group flex w-full items-center gap-2.5 py-1.5 text-left text-[14px]">
      <span className={cn('grid size-4 flex-none place-items-center border transition-colors', radio ? 'rounded-full' : 'rounded-[4px]', on ? 'border-cobalt bg-cobalt text-white' : 'border-mute/50 group-hover:border-ink')}>
        {on && <Check size={10} strokeWidth={4} />}
      </span>
      <span className={cn('flex-1 transition-colors', on ? 'font-bold text-cobalt' : 'text-ink-2 group-hover:text-ink')}>{label}</span>
      {count !== undefined && <span className="text-[12.5px] tabular-nums text-mute">{count}</span>}
    </button>
  );
}

const SALARY_STEPS = [30_000, 50_000, 75_000, 100_000, 150_000];
const CURRENCY: Record<string, string> = { us: 'USD', ca: 'CAD', gb: 'GBP', ch: 'CHF', pl: 'PLN', au: 'AUD' };

function SalarySelect({ value, country, onChange, anyLabel }: { value: number | null; country: string; onChange: (v: number | null) => void; anyLabel: string }) {
  const locale = useLocale();
  const cur = CURRENCY[country] ?? 'EUR';
  return (
    <div className="relative mt-1">
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-line bg-white px-3 text-[14px] font-bold tabular-nums outline-none focus:border-ink">
        <option value="">{anyLabel}</option>
        {SALARY_STEPS.map((s) => <option key={s} value={s}>{money(locale, cur, s)}+</option>)}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-3 top-3 text-mute" />
    </div>
  );
}

function Skeletons({ label }: { label: string }) {
  return (
    <div className="divide-y divide-line" aria-busy aria-label={label}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex gap-4 px-3 py-5">
          <div className="size-11 animate-pulse rounded-xl bg-line/70" />
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-2/3 animate-pulse rounded bg-line/70" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-line/70" />
          </div>
        </div>
      ))}
    </div>
  );
}
