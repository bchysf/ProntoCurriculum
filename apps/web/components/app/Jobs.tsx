'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight, BadgeCheck, Bookmark, BookmarkCheck, Briefcase, Building2, Check, ChevronDown, Clock, Flame, Loader2, MapPin, Search, SlidersHorizontal, Target, Wallet, X,
} from 'lucide-react';
import { api } from '@/lib/client/api';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import {
  EMPLOYMENT_TYPES, JOB_CATEGORIES, JOB_COUNTRIES, SENIORITIES, WORK_MODES,
  type EmploymentType, type JobCategory, type JobCountry, type RankedJob, type SearchResponse, type Seniority, type WorkMode,
} from '@/lib/jobs/types';
import { jobsMessages } from './jobsMessages';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
type Sort = 'match' | 'hot' | 'recent' | 'salary';
type ForYou = { country: JobCountry; titles: string[]; skills: string[]; best: RankedJob[]; hot: RankedJob[] };
type Filters = { category: JobCategory[]; seniority: Seniority[]; mode: WorkMode[]; type: EmploymentType[]; posted: number | null; salaryMin: number | null };
const NO_FILTERS: Filters = { category: [], seniority: [], mode: [], type: [], posted: null, salaryMin: null };

/* Each field has a colour, so a page of results reads at a glance. */
const TONES = [
  { bg: 'bg-cobalt-soft', fg: 'text-cobalt-deep', solid: 'bg-cobalt', ring: 'var(--color-cobalt)' },
  { bg: 'bg-coral-soft', fg: 'text-coral-deep', solid: 'bg-coral', ring: 'var(--color-coral)' },
  { bg: 'bg-teal-soft', fg: 'text-teal-deep', solid: 'bg-teal', ring: 'var(--color-teal)' },
  { bg: 'bg-violet-soft', fg: 'text-violet-deep', solid: 'bg-violet', ring: 'var(--color-violet)' },
  { bg: 'bg-saffron-soft', fg: 'text-saffron-deep', solid: 'bg-saffron', ring: 'var(--color-saffron)' },
] as const;
const tone = (c: JobCategory) => TONES[JOB_CATEGORIES.indexOf(c) % TONES.length];

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '·';
const daysSince = (iso: string | null) => (iso ? (Date.now() - new Date(iso).getTime()) / 86_400_000 : null);

/* Compact amounts by hand: Intl's compact notation differs between Node and
   browsers, which broke hydration. 92500 -> "$92.5K", 1200000 -> "€1.2M". */
const SYMBOL: Record<string, string> = { USD: '$', CAD: 'CA$', GBP: '£', EUR: '€', CHF: 'CHF ', PLN: 'zł ', AUD: 'A$' };
function money(locale: 'it' | 'en', currency: string, n: number) {
  const [v, unit] = n >= 1_000_000 ? [n / 1_000_000, 'M'] : n >= 1000 ? [n / 1000, 'K'] : [n, ''];
  const num = (Math.round(v * 10) / 10).toString().replace('.', locale === 'it' ? ',' : '.');
  return `${SYMBOL[currency] ?? currency + ' '}${num}${unit}`;
}

function salaryText(j: RankedJob, locale: 'it' | 'en', perYear: string): string | null {
  const s = j.annualSalary;
  if (!s || (!s.min && !s.max)) return null;
  const lo = s.min ? money(locale, s.currency, s.min) : null;
  const hi = s.max ? money(locale, s.currency, s.max) : null;
  return `${lo && hi && lo !== hi ? `${lo}–${hi}` : lo ?? hi}${perYear}`;
}

/** apiBase: /api/dev/jobs in the dev playground, which has no account. */
export function Jobs({ initialCountry, apiBase = '/api/jobs' }: { initialCountry: JobCountry; apiBase?: string }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const to = useHref();
  const reduce = useReducedMotion();
  const [q, setQ] = useState('');
  const [where, setWhere] = useState('');
  const [country, setCountry] = useState<JobCountry>(initialCountry);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<Sort>('match');
  const [page, setPage] = useState(1);
  const [res, setRes] = useState<(SearchResponse & { country: string }) | null>(null);
  const [jobs, setJobs] = useState<RankedJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [forYou, setForYou] = useState<ForYou | null | 'none'>(null);
  const [open, setOpen] = useState<RankedJob | null>(null);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const submitted = useRef({ q: '', where: '', country: initialCountry });
  const seq = useRef(0);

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
      })
      .catch(() => { if (alive) setForYou('none'); });
    return () => { alive = false; };
  }, [locale, initialCountry, apiBase]);

  // Every change of filters or order searches again (from page 1).
  useEffect(() => { if (forYou !== null) void run(); }, [run, forYou]);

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
      json: { company: (j.company || m.hidden).slice(0, 200), role: j.title.slice(0, 200), url: j.url.slice(0, 2000), location: j.location.slice(0, 200), status: 'wishlist', notes: salaryText(j, locale, m.perYear) ?? undefined },
    }).then(() => setSaved((s) => new Set(s).add(j.id))).catch(() => undefined);
  };

  return (
    <div className="mx-auto max-w-[1320px]">
      <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
        {m.title}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="mt-3 max-w-2xl font-body text-[16px] text-mute">{m.lead}</motion.p>

      {/* ── search ── */}
      <motion.form
        onSubmit={submit} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
        className="relative mt-8 grid gap-2 rounded-[28px] bg-white p-2 shadow-lift ring-1 ring-black/5 md:grid-cols-[1.4fr_1fr_auto_auto]"
      >
        <SearchField icon={<Search size={18} />} label={m.what} value={q} onChange={setQ} placeholder={m.whatPh} />
        <SearchField icon={<MapPin size={18} />} label={m.where} value={where} onChange={setWhere} placeholder={m.wherePh} />
        <label className="relative flex items-center rounded-[22px] px-4 py-2 hover:bg-cloud md:border-l md:border-line md:rounded-none md:hover:bg-transparent">
          <span className="sr-only">{m.country}</span>
          <select value={country} onChange={(e) => setCountry(e.target.value as JobCountry)} className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-[15px] font-bold outline-none">
            {JOB_COUNTRIES.map((c) => <option key={c} value={c}>{m.countries[c]}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-4 text-mute" />
        </label>
        <button type="submit" className="group inline-flex h-14 items-center justify-center gap-2 rounded-[22px] bg-cobalt px-7 text-[15px] font-bold text-white shadow-[0_14px_30px_-12px_rgb(47_69_255/0.75)] transition hover:bg-cobalt-deep">
          {loading ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} className="transition-transform group-hover:scale-110" />} {m.search}
        </button>
      </motion.form>

      {/* ── picked for you ── */}
      <ForYouBlock data={forYou} onOpen={setOpen} toProfile={to('profile')} />

      {/* ── fields rail ── */}
      {res && (
        <LayoutGroup id="cats">
          <div className="-mx-4 mt-10 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
            <CatChip on={!filters.category.length} label={m.all} count={res.total} onClick={() => setFilters((f) => ({ ...f, category: [] }))} />
            {JOB_CATEGORIES.filter((c) => res.facets.category[c]).sort((a, b) => (res.facets.category[b] ?? 0) - (res.facets.category[a] ?? 0)).map((c) => (
              <CatChip key={c} on={filters.category.includes(c)} label={m.cat[c]} count={res.facets.category[c] ?? 0} dot={tone(c).solid} onClick={() => toggle('category', c)} />
            ))}
          </div>
        </LayoutGroup>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* ── filters ── */}
        <aside className={cn('rounded-3xl bg-white p-5 shadow-card lg:sticky lg:top-6 lg:block', showFilters ? 'block' : 'hidden')}>
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-bold">{m.filters}</p>
            {active > 0 && <button type="button" onClick={() => setFilters(NO_FILTERS)} className="text-[12.5px] font-bold text-cobalt hover:underline">{m.reset}</button>}
          </div>
          <FilterGroup title={m.mode}>
            {WORK_MODES.map((v) => <Check2 key={v} on={filters.mode.includes(v)} label={m.modes[v]} count={res?.facets.workMode[v]} onClick={() => toggle('mode', v)} />)}
          </FilterGroup>
          <FilterGroup title={m.level}>
            {SENIORITIES.map((v) => <Check2 key={v} on={filters.seniority.includes(v)} label={m.seniority[v]} count={res?.facets.seniority[v]} onClick={() => toggle('seniority', v)} />)}
          </FilterGroup>
          <FilterGroup title={m.type}>
            {EMPLOYMENT_TYPES.map((v) => <Check2 key={v} on={filters.type.includes(v)} label={m.types[v]} count={res?.facets.employmentType[v]} onClick={() => toggle('type', v)} />)}
          </FilterGroup>
          <FilterGroup title={m.posted}>
            {m.postedOpts.map(([d, label]) => <Check2 key={d} radio on={filters.posted === d} label={label} onClick={() => setFilters((f) => ({ ...f, posted: f.posted === d ? null : d }))} />)}
          </FilterGroup>
          <FilterGroup title={m.salary}>
            <SalaryPicker value={filters.salaryMin} country={res?.country ?? country} onChange={(v) => setFilters((f) => ({ ...f, salaryMin: v }))} anyLabel={m.anySalary} />
          </FilterGroup>
        </aside>

        {/* ── results ── */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setShowFilters((v) => !v)} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13.5px] font-bold shadow-card lg:hidden">
              <SlidersHorizontal size={15} /> {m.filters}{active ? ` · ${active}` : ''}
            </button>
            <p className="text-[14px] font-bold text-ink-2">{res ? m.results(res.total) : ' '}</p>
            <div className="ml-auto flex rounded-full bg-white p-1 shadow-card">
              {(['match', 'hot', 'recent', 'salary'] as const).filter((s) => s !== 'match' || res?.personalised !== false).map((s) => (
                <button key={s} type="button" onClick={() => setSort(s)} className={cn('relative rounded-full px-3.5 py-1.5 text-[13px] font-bold', sort === s ? 'text-white' : 'text-mute hover:text-ink')}>
                  {sort === s && <motion.span layoutId="job-sort" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
                  <span className="relative">{m.sorts[s]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {loading && !jobs.length && <Skeletons label={m.loading} />}
            {error && <p className="rounded-2xl bg-coral-soft px-5 py-4 text-[14px] font-medium text-coral-deep">{error}</p>}
            {!loading && !error && res && !jobs.length && (
              <div className="rounded-3xl bg-white p-10 text-center shadow-card">
                <Briefcase size={28} className="mx-auto text-mute" />
                <p className="mx-auto mt-3 max-w-sm font-body text-[15px] text-ink-2">{m.none}</p>
              </div>
            )}
            <motion.ul initial={false} className={cn('space-y-3 transition-opacity', loading && jobs.length > 0 && 'opacity-50')}>
              <AnimatePresence initial={false}>
                {jobs.map((j, i) => (
                  <motion.li
                    key={j.id} layout={!reduce}
                    initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: EASE, delay: Math.min(i % 20, 10) * 0.035 }}
                  >
                    <JobCard j={j} onOpen={() => setOpen(j)} saved={saved.has(j.id)} onSave={() => void save(j)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
            {res && jobs.length > 0 && page < 5 && res.jobs.length >= 20 && (
              <button type="button" disabled={loading} onClick={() => void run({ page: page + 1, append: true })} className="mx-auto mt-4 flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14px] font-bold shadow-card transition hover:shadow-lift disabled:opacity-60">
                {loading ? <Loader2 size={16} className="animate-spin" /> : null} {m.more}
              </button>
            )}
            {res && (
              <p className="pt-4 text-center text-[12px] text-mute">
                {res.providers.filter((p) => p.ok && p.count > 0).map((p) => p.provider).join(' · ')}
              </p>
            )}
          </div>
        </section>
      </div>

      <JobDrawer job={open} onClose={() => setOpen(null)} saved={open ? saved.has(open.id) : false} onSave={() => open && void save(open)} />
    </div>
  );
}

/* ── pieces ──────────────────────────────────────────────────────── */

function SearchField({ icon, label, value, onChange, placeholder }: { icon: React.ReactNode; label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex items-center gap-3 rounded-[22px] px-4 py-2 transition-colors focus-within:bg-cloud hover:bg-cloud md:[&+&]:border-l md:[&+&]:border-line">
      <span className="text-cobalt">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11.5px] font-bold text-mute">{label}</span>
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={120} className="w-full bg-transparent text-[15.5px] font-bold outline-none placeholder:font-medium placeholder:text-mute/55" />
      </span>
    </label>
  );
}

function ForYouBlock({ data, onOpen, toProfile }: { data: ForYou | null | 'none'; onOpen: (j: RankedJob) => void; toProfile: string }) {
  const m = useT(jobsMessages);
  if (data === null) {
    return (
      <div className="mt-12 flex gap-4 overflow-hidden">
        {[0, 1, 2].map((i) => <div key={i} className="h-56 w-[320px] flex-none animate-pulse rounded-3xl bg-white/70" />)}
      </div>
    );
  }
  if (data === 'none' || !data.best.length) {
    return (
      <div className="mt-10 flex flex-wrap items-center gap-4 rounded-3xl bg-gradient-to-br from-violet-soft to-cobalt-soft p-6">
        <Target size={22} className="text-violet-deep" />
        <p className="flex-1 font-body text-[15px] text-ink-2">{m.forYouEmpty}</p>
        <Link href={toProfile} className="rounded-full bg-ink px-4 py-2 text-[13.5px] font-bold text-white">{m.completeProfile}</Link>
      </div>
    );
  }
  return (
    <div className="mt-12 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <h2 className="text-[26px] font-bold tracking-[-0.03em]">{m.forYou}</h2>
        <p className="mt-1 font-body text-[14px] text-mute">{m.forYouFrom(data.titles.join(', '))}</p>
        <div className="-mx-4 mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {data.best.map((j, i) => (
            <motion.button
              key={j.id} type="button" onClick={() => onOpen(j)}
              initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.05 * i }}
              whileHover={{ y: -6 }}
              className="group relative flex w-[300px] flex-none snap-start flex-col overflow-hidden rounded-3xl bg-white p-5 text-left shadow-card transition-shadow hover:shadow-lift"
            >
              <span className={cn('absolute inset-x-0 top-0 h-1.5', tone(j.category).solid)} />
              <div className="flex items-start justify-between gap-3">
                <Monogram j={j} />
                <Ring value={j.match?.score ?? 0} color={tone(j.category).ring} />
              </div>
              <p className="mt-4 line-clamp-2 text-[16.5px] font-bold leading-snug tracking-[-0.01em]">{j.title}</p>
              <p className="mt-1 truncate text-[13px] text-mute">{j.company || m.hidden} · {j.location}</p>
              {j.match?.reasons[0] && (
                <p className="mt-3 flex items-start gap-1.5 text-[12.5px] font-medium text-teal-deep"><Check size={14} strokeWidth={3} className="mt-px flex-none" /><span className="line-clamp-2">{j.match.reasons[0]}</span></p>
              )}
              <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
                <Pill>{m.modes[j.workMode]}</Pill>
                <SalaryPill j={j} />
              </div>
            </motion.button>
          ))}
        </div>
      </div>
      {data.hot.length > 0 && (
        <div className="rounded-3xl bg-ink p-5 text-white">
          <h2 className="flex items-center gap-2 text-[19px] font-bold tracking-[-0.02em]"><Flame size={19} className="text-saffron" /> {m.hot}</h2>
          <p className="mt-1 font-body text-[13px] text-white/60">{m.hotText}</p>
          <ol className="mt-4 space-y-1">
            {data.hot.slice(0, 6).map((j, i) => (
              <motion.li key={j.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.06, duration: 0.5, ease: EASE }}>
                <button type="button" onClick={() => onOpen(j)} className="group flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-white/10">
                  <HeatBar value={j.hot} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">{j.title}</span>
                    <span className="block truncate text-[12px] text-white/55">{j.company || m.hidden} · {j.location}</span>
                  </span>
                  <ArrowUpRight size={16} className="flex-none text-white/40 transition group-hover:text-white" />
                </button>
              </motion.li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function JobCard({ j, onOpen, saved, onSave }: { j: RankedJob; onOpen: () => void; saved: boolean; onSave: () => void }) {
  const m = useT(jobsMessages);
  const days = daysSince(j.postedAt);
  return (
    <div className="group relative flex gap-4 rounded-3xl bg-white p-4 shadow-card transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-lift sm:p-5">
      <button type="button" onClick={onOpen} className="absolute inset-0 rounded-3xl" aria-label={j.title} />
      <Monogram j={j} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 text-[16.5px] font-bold leading-snug tracking-[-0.01em] group-hover:text-cobalt-deep">{j.title}</p>
          {days !== null && days < 2 && <span className="flex-none rounded-full bg-teal px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-white">{m.new}</span>}
        </div>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13.5px] text-mute">
          <span className="inline-flex items-center gap-1"><Building2 size={13} /> {j.company || m.hidden}</span>
          {j.location && <span className="inline-flex items-center gap-1"><MapPin size={13} /> {j.location}</span>}
          {days !== null && <span className="inline-flex items-center gap-1"><Clock size={13} /> {m.ago(days)}</span>}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Pill className={cn(tone(j.category).bg, tone(j.category).fg)}>{m.cat[j.category]}</Pill>
          <Pill>{m.modes[j.workMode]}</Pill>
          <Pill>{m.seniority[j.seniority]}</Pill>
          {j.employmentType !== 'full-time' && <Pill>{m.types[j.employmentType]}</Pill>}
          <SalaryPill j={j} />
        </div>
        {j.match?.reasons[0] && (
          <p className="mt-2.5 flex items-start gap-1.5 text-[12.5px] font-medium text-teal-deep"><Check size={14} strokeWidth={3} className="mt-px flex-none" /> {j.match.reasons.slice(0, 2).join(' · ')}</p>
        )}
      </div>
      <div className="relative flex flex-none flex-col items-end justify-between gap-3">
        {j.match ? <Ring value={j.match.score} color={tone(j.category).ring} small /> : <HotPill value={j.hot} label={m.hotLabel} />}
        <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} title={saved ? m.saved : m.save} className={cn('grid size-9 place-items-center rounded-full transition', saved ? 'bg-teal-soft text-teal-deep' : 'text-mute hover:bg-cloud hover:text-ink')}>
          {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
        </button>
      </div>
    </div>
  );
}

function JobDrawer({ job, onClose, saved, onSave }: { job: RankedJob | null; onClose: () => void; saved: boolean; onSave: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const to = useHref();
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

  const salary = job ? salaryText(job, locale, m.perYear) : null;
  return (
    <AnimatePresence>
      {job && (
        <motion.div className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside
            role="dialog" aria-modal aria-label={job.title}
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 260, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[600px] flex-col bg-white shadow-lift"
          >
            <div className={cn('relative flex-none px-6 pb-6 pt-5 sm:px-8', tone(job.category).bg)}>
              <button type="button" onClick={onClose} className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/70 text-ink hover:bg-white" aria-label={m.close}><X size={18} /></button>
              <Monogram j={job} large />
              <h2 className="mt-4 pr-10 text-[26px] font-bold leading-tight tracking-[-0.03em]">{job.title}</h2>
              <p className="mt-1.5 text-[14.5px] font-medium text-ink-2">{job.company || m.hidden}{job.location ? ` · ${job.location}` : ''}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                <Pill className="bg-white/80">{m.cat[job.category]}</Pill>
                <Pill className="bg-white/80">{m.modes[job.workMode]}</Pill>
                <Pill className="bg-white/80">{m.seniority[job.seniority]}</Pill>
                <Pill className="bg-white/80">{m.types[job.employmentType]}</Pill>
                <Pill className="bg-white font-black text-ink"><Wallet size={12} /> {salary ?? m.salaryNa}</Pill>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-6 py-6 sm:px-8" data-lenis-prevent>
              {job.match && (
                <section className="flex gap-5 rounded-3xl bg-cloud p-5">
                  <Ring value={job.match.score} color={tone(job.category).ring} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold">{m.whyTitle}</p>
                    <ul className="mt-2 space-y-1.5">
                      {job.match.reasons.map((r) => <li key={r} className="flex items-start gap-2 text-[13.5px] text-ink-2"><BadgeCheck size={15} className="mt-0.5 flex-none text-teal-deep" /> {r}</li>)}
                    </ul>
                  </div>
                </section>
              )}
              {job.match && (job.match.matchedSkills.length > 0 || job.match.missingSkills.length > 0) && (
                <section className="grid gap-5 sm:grid-cols-2">
                  {job.match.matchedSkills.length > 0 && (
                    <div>
                      <p className="text-[13px] font-bold text-ink-2">{m.youHave}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">{job.match.matchedSkills.map((s) => <Pill key={s} className="bg-teal-soft text-teal-deep"><Check size={11} strokeWidth={3} /> {s}</Pill>)}</div>
                    </div>
                  )}
                  {job.match.missingSkills.length > 0 && (
                    <div>
                      <p className="text-[13px] font-bold text-ink-2">{m.youMiss}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">{job.match.missingSkills.map((s) => <Pill key={s} className="bg-saffron-soft text-saffron-deep">{s}</Pill>)}</div>
                      <p className="mt-2 text-[12px] text-mute">{m.missHint}</p>
                    </div>
                  )}
                </section>
              )}
              <section>
                <p className="text-[13px] font-bold text-ink-2">{m.description}</p>
                <div className="mt-2 space-y-3 font-body text-[14.5px] leading-relaxed text-ink-2">
                  {job.description.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
                </div>
                <p className="mt-4 text-[12px] text-mute">{m.via(job.sources.join(', '))}</p>
              </section>
            </div>

            <div className="flex flex-none flex-wrap gap-2 border-t border-line p-4 sm:px-8">
              <a href={job.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-cobalt px-6 text-[14.5px] font-bold text-white transition hover:bg-cobalt-deep">
                {m.apply} <ArrowUpRight size={17} />
              </a>
              <button type="button" onClick={tailor} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[14px] font-bold text-white">
                <Target size={16} /> <span className="hidden sm:inline">{m.tailor}</span>
              </button>
              <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} className={cn('grid size-12 place-items-center rounded-full transition', saved ? 'bg-teal-soft text-teal-deep' : 'bg-cloud text-ink hover:bg-line')}>
                {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Monogram({ j, large }: { j: RankedJob; large?: boolean }) {
  const t = tone(j.category);
  return (
    <span className={cn('grid flex-none place-items-center font-black tracking-tight', t.bg, t.fg, large ? 'size-16 rounded-[20px] bg-white text-[22px] shadow-card' : 'size-12 rounded-2xl text-[15px]')}>
      {initials(j.company || j.title)}
    </span>
  );
}

function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full bg-cloud px-2.5 py-1 text-[12px] font-bold text-ink-2', className)}>{children}</span>;
}

function SalaryPill({ j }: { j: RankedJob }) {
  const m = useT(jobsMessages);
  const s = salaryText(j, useLocale(), m.perYear);
  return s ? <Pill className="bg-ink text-white"><Wallet size={12} /> {s}</Pill> : null;
}

function Ring({ value, color, small }: { value: number; color: string; small?: boolean }) {
  const size = small ? 46 : 64, r = small ? 19 : 26, c = 2 * Math.PI * r, w = small ? 5 : 6;
  return (
    <div className="relative grid flex-none place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-cloud)" strokeWidth={w} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1.1, ease: EASE }} />
      </svg>
      <span className={cn('font-black tabular-nums', small ? 'text-[13px]' : 'text-[17px]')}>{value}</span>
    </div>
  );
}

function HotPill({ value, label }: { value: number; label: string }) {
  if (value < 50) return <span />;
  return <span className="inline-flex items-center gap-1 rounded-full bg-saffron-soft px-2.5 py-1 text-[12px] font-bold text-saffron-deep"><Flame size={12} /> {label}</span>;
}

function HeatBar({ value }: { value: number }) {
  return (
    <span className="flex h-9 w-1.5 flex-none flex-col justify-end overflow-hidden rounded-full bg-white/10">
      <motion.span className="w-full rounded-full bg-gradient-to-t from-coral to-saffron" initial={{ height: 0 }} animate={{ height: `${value}%` }} transition={{ duration: 0.9, ease: EASE }} />
    </span>
  );
}

function CatChip({ on, label, count, dot, onClick }: { on: boolean; label: string; count: number; dot?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cn('relative inline-flex flex-none items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-bold transition-colors', on ? 'text-white' : 'bg-white text-ink-2 shadow-card hover:text-ink')}>
      {on && <motion.span layoutId="cat-on" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
      {dot && <span className={cn('relative size-2 rounded-full', dot)} />}
      <span className="relative">{label}</span>
      <span className={cn('relative tabular-nums', on ? 'text-white/60' : 'text-mute')}>{count}</span>
    </button>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="text-[12.5px] font-bold text-mute">{title}</p>
      <div className="mt-2 space-y-0.5">{children}</div>
    </div>
  );
}

function Check2({ on, label, count, onClick, radio }: { on: boolean; label: string; count?: number; onClick: () => void; radio?: boolean }) {
  return (
    <button type="button" onClick={onClick} role={radio ? 'radio' : 'checkbox'} aria-checked={on} className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-[14px] hover:bg-cloud">
      <span className={cn('grid size-[18px] flex-none place-items-center border-2 transition-colors', radio ? 'rounded-full' : 'rounded-md', on ? 'border-cobalt bg-cobalt text-white' : 'border-line')}>
        {on && <Check size={11} strokeWidth={4} />}
      </span>
      <span className={cn('flex-1', on ? 'font-bold text-ink' : 'text-ink-2')}>{label}</span>
      {count !== undefined && <span className="text-[12px] tabular-nums text-mute">{count}</span>}
    </button>
  );
}

const SALARY_STEPS = [30_000, 50_000, 75_000, 100_000, 150_000];
const CURRENCY: Record<string, string> = { us: 'USD', ca: 'CAD', gb: 'GBP', ch: 'CHF', pl: 'PLN', au: 'AUD' };

function SalaryPicker({ value, country, onChange, anyLabel }: { value: number | null; country: string; onChange: (v: number | null) => void; anyLabel: string }) {
  const locale = useLocale();
  const cur = CURRENCY[country] ?? 'EUR';
  return (
    <div className="flex flex-wrap gap-1.5 pt-1">
      <button type="button" onClick={() => onChange(null)} className={cn('rounded-full px-3 py-1.5 text-[12.5px] font-bold', !value ? 'bg-ink text-white' : 'bg-cloud text-ink-2')}>{anyLabel}</button>
      {SALARY_STEPS.map((s) => (
        <button key={s} type="button" onClick={() => onChange(value === s ? null : s)} className={cn('rounded-full px-3 py-1.5 text-[12.5px] font-bold tabular-nums', value === s ? 'bg-ink text-white' : 'bg-cloud text-ink-2')}>
          {money(locale, cur, s)}+
        </button>
      ))}
    </div>
  );
}

function Skeletons({ label }: { label: string }) {
  return (
    <div className="space-y-3" aria-busy aria-label={label}>
      <p className="flex items-center gap-2 text-[13px] font-bold text-mute"><Loader2 size={14} className="animate-spin" /> {label}</p>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex gap-4 rounded-3xl bg-white p-5 shadow-card">
          <div className="size-12 animate-pulse rounded-2xl bg-cloud" />
          <div className="flex-1 space-y-2.5">
            <div className="h-4 w-2/3 animate-pulse rounded-full bg-cloud" />
            <div className="h-3 w-1/2 animate-pulse rounded-full bg-cloud" />
            <div className="flex gap-2"><div className="h-6 w-20 animate-pulse rounded-full bg-cloud" /><div className="h-6 w-16 animate-pulse rounded-full bg-cloud" /></div>
          </div>
        </div>
      ))}
    </div>
  );
}
