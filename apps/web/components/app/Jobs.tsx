'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Bookmark, BookmarkCheck, Check, ChevronDown, Loader2, MapPin, Search, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import {
  EMPLOYMENT_TYPES, JOB_CATEGORIES, JOB_COUNTRIES, SENIORITIES, WORK_MODES,
  type EmploymentType, type JobCategory, type JobCountry, type RankedJob, type SearchResponse, type Seniority, type WorkMode,
} from '@/lib/jobs/types';
import { jobsMessages } from './jobsMessages';
import { cn } from '@/lib/cn';

/* The job board: a list of jobs beside the one being read, as on the big job
   sites, drawn with the home page's pieces (white cards, the dark score panel,
   highlighted skills). */

const EASE = [0.16, 1, 0.3, 1] as const;
type Sort = 'match' | 'hot' | 'recent' | 'salary';
type ForYou = { country: JobCountry; titles: string[]; skills: string[]; best: RankedJob[]; hot: RankedJob[]; initial?: SearchResponse & { country: string } };
type Filters = { category: JobCategory[]; seniority: Seniority[]; mode: WorkMode[]; type: EmploymentType[]; posted: number | null; salaryMin: number | null };
const NO_FILTERS: Filters = { category: [], seniority: [], mode: [], type: [], posted: null, salaryMin: null };

const FIELD_TEXT = ['text-cobalt', 'text-coral-deep', 'text-teal-deep', 'text-violet', 'text-saffron-deep'] as const;
const fieldText = (c: JobCategory) => FIELD_TEXT[Math.max(0, JOB_CATEGORIES.indexOf(c)) % FIELD_TEXT.length]!;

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


  const best = forYou && forYou !== 'none' ? forYou.best : [];
  const picks = useMemo(() => {
    if (!forYou || forYou === 'none') return [];
    const seen = new Set<string>();
    return [...forYou.best, ...forYou.hot].filter((j) => (seen.has(j.id) ? false : (seen.add(j.id), true)));
  }, [forYou]);
  const [tab, setTab] = useState<'foryou' | 'search'>('foryou');
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  useEffect(() => { if (forYou === 'none' || (forYou && !forYou.best.length)) setTab('search'); }, [forYou]);

  const list = tab === 'foryou' ? picks : jobs;
  const current = list.find((j) => j.id === sel) ?? list[0] ?? null;
  const pick = (j: RankedJob) => {
    setSel(j.id);
    if (window.matchMedia('(max-width: 1023px)').matches) setSheet(true);
  };
  const doSubmit = (e?: React.FormEvent) => { setTab('search'); setSel(null); submit(e); };
  const listLoading = tab === 'foryou' ? forYou === null : loading && !jobs.length;
  const extra = forYou && forYou !== 'none' ? [...forYou.titles, ...forYou.skills, ...forYou.titles.flatMap((t) => t.split(/\s+/)).filter((w) => w.length > 3 && !GENERIC_TITLE_WORDS.has(w.toLowerCase()))] : [];

  return (
    <div className="mx-auto max-w-[1240px]">
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className="text-[clamp(1.9rem,3vw,2.6rem)] font-bold leading-none tracking-[-0.035em]">
        {m.title}
      </motion.h1>

      {/* ── search ── */}
      <motion.form
        onSubmit={doSubmit} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.08 }}
        className="mt-6 grid grid-cols-1 gap-1 rounded-3xl bg-white p-2 shadow-card ring-1 ring-black/5 md:grid-cols-[1.5fr_1fr_190px_auto]"
      >
        <SearchField label={m.what} value={q} onChange={setQ} placeholder={m.whatPh} icon={<Search size={18} />} />
        <SearchField label={m.where} value={where} onChange={setWhere} placeholder={m.wherePh} icon={<MapPin size={18} />} />
        <label className="relative flex flex-col justify-center rounded-2xl px-5 py-3 transition-colors hover:bg-cloud">
          <span className="text-[12px] font-medium text-mute">{m.country}</span>
          <select value={country} onChange={(e) => setCountry(e.target.value as JobCountry)} className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-[15.5px] font-bold outline-none">
            {JOB_COUNTRIES.map((c) => <option key={c} value={c}>{m.countries[c]}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute bottom-4 right-4 text-mute" />
        </label>
        <button type="submit" className="group inline-flex items-center justify-center gap-2 rounded-full bg-cobalt px-8 py-4 text-[15px] font-bold text-white transition-colors hover:bg-cobalt-deep">
          {loading && tab === 'search' ? <Loader2 size={17} className="animate-spin" /> : null}{m.search}
          <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
        </button>
      </motion.form>

      {/* ── tabs ── */}
      <LayoutGroup id="job-tabs">
        <nav className="mt-8 flex gap-8 border-b border-line" aria-label={m.title}>
          {(['foryou', 'search'] as const).map((t) => (
            <button key={t} type="button" onClick={() => { setTab(t); setSel(null); }} aria-current={tab === t} className={cn('relative pb-3.5 text-[15px] font-bold transition-colors', tab === t ? 'text-ink' : 'text-mute hover:text-ink')}>
              {t === 'foryou' ? m.forYou : m.searchTab}
              {tab === t && <motion.span layoutId="tab-line" className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-cobalt" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            </button>
          ))}
        </nav>
      </LayoutGroup>

      {/* ── filters ── */}
      {tab === 'search' && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <FilterMenu label={m.categories} count={filters.category.length}>
            {cats.map((c) => <MenuOption key={c} on={filters.category.includes(c)} label={m.cat[c]} n={facets?.category[c]} onClick={() => toggle('category', c)} />)}
          </FilterMenu>
          <FilterMenu label={m.mode} count={filters.mode.length}>
            {WORK_MODES.filter((v) => facets?.workMode[v] || filters.mode.includes(v)).map((v) => <MenuOption key={v} on={filters.mode.includes(v)} label={m.modes[v]} n={facets?.workMode[v]} onClick={() => toggle('mode', v)} />)}
          </FilterMenu>
          <FilterMenu label={m.level} count={filters.seniority.length}>
            {SENIORITIES.filter((v) => facets?.seniority[v] || filters.seniority.includes(v)).map((v) => <MenuOption key={v} on={filters.seniority.includes(v)} label={m.seniority[v]} n={facets?.seniority[v]} onClick={() => toggle('seniority', v)} />)}
          </FilterMenu>
          <FilterMenu label={m.type} count={filters.type.length}>
            {EMPLOYMENT_TYPES.filter((v) => facets?.employmentType[v] || filters.type.includes(v)).map((v) => <MenuOption key={v} on={filters.type.includes(v)} label={m.types[v]} n={facets?.employmentType[v]} onClick={() => toggle('type', v)} />)}
          </FilterMenu>
          <FilterMenu label={m.posted} count={filters.posted ? 1 : 0}>
            {m.postedOpts.map(([d, label]) => <MenuOption key={d} radio on={filters.posted === d} label={label} onClick={() => setFilters((f) => ({ ...f, posted: f.posted === d ? null : d }))} />)}
          </FilterMenu>
          <FilterMenu label={m.salaryShort} count={filters.salaryMin ? 1 : 0}>
            <div className="p-2"><SalarySelect value={filters.salaryMin} country={res?.country ?? country} anyLabel={m.anySalary} onChange={(v) => setFilters((f) => ({ ...f, salaryMin: v }))} /></div>
          </FilterMenu>
          {active > 0 && <button type="button" onClick={() => setFilters(NO_FILTERS)} className="ml-1 text-[13.5px] font-bold text-cobalt hover:underline">{m.reset}</button>}
        </div>
      )}

      {/* ── count and order ── */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[13.5px]">
        <p className="text-mute">
          {tab === 'foryou'
            ? (forYou && forYou !== 'none' && best.length ? m.forYouFrom(forYou.titles.join(', ')) : '')
            : (res ? <><span className="font-bold text-ink">{m.results(res.total)}</span>{submitted.current.q ? ` · ${submitted.current.q}` : ''}</> : '')}
        </p>
        {tab === 'search' && (
          <p className="flex items-center gap-1 text-mute">
            {m.sortBy}
            {(['match', 'hot', 'recent', 'salary'] as const).filter((s) => s !== 'match' || res?.personalised !== false).map((s) => (
              <button key={s} type="button" onClick={() => setSort(s)} className={cn('rounded-full px-2.5 py-1 font-bold transition-colors', sort === s ? 'bg-cobalt-soft text-cobalt' : 'text-ink-2 hover:text-ink')}>{m.sorts[s]}</button>
            ))}
          </p>
        )}
      </div>

      {error && tab === 'search' && <p className="mt-4 rounded-2xl bg-coral-soft px-5 py-4 text-[14px] font-medium text-coral-deep">{error}</p>}

      {/* ── list and detail ── */}
      <div className="mt-4 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="min-w-0">
          {listLoading && <Skeletons label={m.loading} />}
          {tab === 'foryou' && forYou !== null && !picks.length && (
            <div className="rounded-3xl bg-white p-7 shadow-card ring-1 ring-black/5">
              <p className="font-body text-[15px] text-ink-2">{m.forYouEmpty}</p>
              <Link href={to('profile')} className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-bold text-white hover:bg-ink-2">{m.completeProfile} <ArrowRight size={16} /></Link>
            </div>
          )}
          {tab === 'search' && !loading && !error && res && !jobs.length && <p className="rounded-3xl bg-white px-6 py-12 text-center font-body text-[15px] text-mute shadow-card">{m.none}</p>}

          <ul className={cn('space-y-3 transition-opacity', tab === 'search' && loading && jobs.length > 0 && 'opacity-50')}>
            {!listLoading && list.map((j, i) => (
              <motion.li key={`${tab}-${j.id}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE, delay: Math.min(i, 8) * 0.04 }}>
                <ListCard j={j} active={current?.id === j.id} onOpen={() => pick(j)} saved={saved.has(j.id)} onSave={() => void save(j)} />
              </motion.li>
            ))}
          </ul>

          {tab === 'search' && res && jobs.length > 0 && page < 5 && res.jobs.length >= 20 && (
            <button type="button" disabled={loading} onClick={() => void run({ page: page + 1, append: true })} className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[14.5px] font-bold shadow-card ring-1 ring-black/5 transition-colors hover:bg-ink hover:text-white disabled:opacity-60">
              {loading && <Loader2 size={16} className="animate-spin" />} {m.more}
            </button>
          )}
          {tab === 'search' && res && <p className="mt-5 text-center text-[12px] text-mute">{res.providers.filter((p) => p.ok && p.count > 0).map((p) => p.provider).join(' · ')}</p>}
        </div>

        <div className="sticky top-6 hidden h-[calc(100vh-3rem)] lg:block">
          <div className="flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-black/5">
            {current ? (
              <JobDetail key={current.id} job={current} extra={extra} apiBase={apiBase} saved={saved.has(current.id)} onSave={() => void save(current)} />
            ) : listLoading ? (
              <div className="space-y-4 p-8"><div className="size-14 animate-pulse rounded-2xl bg-cloud" /><div className="h-6 w-2/3 animate-pulse rounded bg-cloud" /><div className="h-4 w-1/2 animate-pulse rounded bg-cloud" /></div>
            ) : (
              <p className="m-auto max-w-xs text-center font-body text-[15px] text-mute">{m.pickOne}</p>
            )}
          </div>
        </div>
      </div>

      <JobSheet job={sheet ? current : null} extra={extra} apiBase={apiBase} onClose={() => setSheet(false)} saved={current ? saved.has(current.id) : false} onSave={() => current && void save(current)} />
    </div>
  );
}

/* ── shared pieces ───────────────────────────────────────────────── */

function tailorJob(job: RankedJob, href: string) {
  try {
    sessionStorage.setItem('pc-tailor-job', JSON.stringify({ text: `${job.title}\n${job.company}\n${job.location}\n\n${job.description}`.slice(0, 12000), title: job.title, company: job.company, url: job.url }));
  } catch { /* private mode: the user pastes the ad instead */ }
  window.location.assign(href);
}


function SearchField({ label, value, onChange, placeholder, icon }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; icon: React.ReactNode }) {
  return (
    <label className="flex items-center gap-3 rounded-2xl px-5 py-3 transition-colors focus-within:bg-cloud hover:bg-cloud">
      <span className="text-cobalt">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-medium text-mute">{label}</span>
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={120} className="w-full bg-transparent text-[15.5px] font-bold outline-none placeholder:font-medium placeholder:text-mute/55" />
      </span>
    </label>
  );
}

/** The employer's logo when we know its site, otherwise its initials. */
function Logo({ j, size = 48, dark }: { j: RankedJob; size?: number; dark?: boolean }) {
  const domain = domainOf(j.companyUrl);
  const [failed, setFailed] = useState(false);
  return (
    <span className={cn('grid flex-none place-items-center overflow-hidden rounded-2xl text-[14px] font-bold', dark ? 'bg-white text-ink' : 'bg-cloud text-ink-2')} style={{ width: size, height: size }}>
      {domain && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=128`} alt="" width={size - 18} height={size - 18} onError={() => setFailed(true)} className="object-contain" />
      ) : initials(j.company || j.title)}
    </span>
  );
}

/** Ad text with the candidate's skills marked, as on the home page. */
function Highlighted({ text, words, animated }: { text: string; words: string[]; animated?: boolean }) {
  const parts = useMemo(() => {
    const list = [...new Set(words.filter((w) => w.length > 1))].sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!list.length) return [text];
    return text.split(new RegExp(`(?<![\\p{L}\\d])(${list.join('|')})(?![\\p{L}\\d])`, 'giu'));
  }, [text, words]);
  let n = 0;
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <Hl key={i} delay={animated ? 0.4 + 0.15 * n++ : 0}>{p}</Hl> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}
function Hl({ children, delay }: { children: React.ReactNode; delay: number }) {
  return (
    <span className="relative inline-block font-semibold text-ink">
      <motion.span aria-hidden className="absolute inset-x-[-3px] bottom-0.5 top-0.5 origin-left rounded bg-saffron/45" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.5, ease: EASE, delay }} />
      <span className="relative">{children}</span>
    </span>
  );
}

/** Title words too general to be worth highlighting on their own. */
const GENERIC_TITLE_WORDS = new Set(['manager', 'senior', 'junior', 'lead', 'head', 'specialist', 'assistant', 'associate', 'director', 'officer', 'responsabile', 'addetto', 'addetta', 'with', 'and', 'for']);



const SALARY_STEPS = [30_000, 50_000, 75_000, 100_000, 150_000];
const CURRENCY: Record<string, string> = { us: 'USD', ca: 'CAD', gb: 'GBP', ch: 'CHF', pl: 'PLN', au: 'AUD' };

function SalarySelect({ value, country, onChange, anyLabel }: { value: number | null; country: string; onChange: (v: number | null) => void; anyLabel: string }) {
  const locale = useLocale();
  const cur = CURRENCY[country] ?? 'EUR';
  return (
    <div className="relative mt-2.5">
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} className="h-10 w-full cursor-pointer appearance-none rounded-full bg-cloud px-4 text-[13.5px] font-bold tabular-nums outline-none focus:ring-2 focus:ring-cobalt">
        <option value="">{anyLabel}</option>
        {SALARY_STEPS.map((s) => <option key={s} value={s}>{money(locale, cur, s)}+</option>)}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-3.5 top-3 text-mute" />
    </div>
  );
}

function Skeletons({ label }: { label: string }) {
  return (
    <div className="space-y-3" aria-busy aria-label={label}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex gap-4 rounded-2xl bg-white p-5 shadow-card">
          <div className="size-12 animate-pulse rounded-2xl bg-cloud" />
          <div className="flex-1 space-y-3">
            <div className="h-4 w-2/3 animate-pulse rounded bg-cloud" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-cloud" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-cloud" />
          </div>
        </div>
      ))}
    </div>
  );
}


/* ── filters ─────────────────────────────────────────────────────── */

function FilterMenu({ label, count, children }: { label: string; count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={cn('inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-bold transition-colors', count ? 'bg-ink text-white' : 'bg-white text-ink shadow-card ring-1 ring-black/5 hover:ring-black/20')}>
        {label}{count > 0 && <span className="tabular-nums text-white/70">{count}</span>}
        <ChevronDown size={15} className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.18 }} className="absolute left-0 top-12 z-30 max-h-80 min-w-[250px] origin-top-left overflow-y-auto rounded-2xl bg-white p-1.5 shadow-lift ring-1 ring-black/5">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuOption({ on, label, n, radio, onClick }: { on: boolean; label: string; n?: number; radio?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition-colors hover:bg-cloud">
      <span className={cn('grid size-[18px] flex-none place-items-center transition-colors', radio ? 'rounded-full' : 'rounded-md', on ? 'bg-cobalt text-white' : 'ring-1 ring-inset ring-line')}>
        {on && <Check size={12} strokeWidth={3.5} />}
      </span>
      <span className={cn('flex-1', on && 'font-bold')}>{label}</span>
      {n !== undefined && <span className="tabular-nums text-mute">{n}</span>}
    </button>
  );
}

/* ── list ────────────────────────────────────────────────────────── */

function Tag({ strong, children }: { strong?: boolean; children: React.ReactNode }) {
  return <span className={cn('inline-flex items-center rounded-lg px-2.5 py-1 text-[12.5px] font-bold', strong ? 'bg-teal-soft text-teal-deep' : 'bg-cloud text-ink-2')}>{children}</span>;
}

function ListCard({ j, active, onOpen, saved, onSave }: { j: RankedJob; active: boolean; onOpen: () => void; saved: boolean; onSave: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const salary = salaryText(j, locale);
  const days = daysSince(j.postedAt);
  return (
    <article className={cn('group relative rounded-2xl bg-white p-5 shadow-card transition-shadow', active ? 'ring-2 ring-cobalt' : 'ring-1 ring-black/5 hover:ring-black/15')}>
      <button type="button" onClick={onOpen} className="absolute inset-0 rounded-2xl" aria-label={j.title} />
      <div className="pointer-events-none relative flex gap-3.5 pr-10">
        <Logo j={j} size={42} />
        <div className="min-w-0">
          <p className={cn('text-[16px] font-bold leading-snug tracking-[-0.01em] transition-colors', active ? 'text-cobalt' : 'group-hover:text-cobalt')}>{j.title}</p>
          <p className="mt-0.5 truncate text-[13.5px] font-bold text-ink-2">{j.company || m.hidden}</p>
          <p className="truncate text-[13.5px] text-mute">{j.location}</p>
        </div>
      </div>
      <div className="pointer-events-none relative mt-3.5 flex flex-wrap gap-1.5">
        {salary && <Tag strong>{salary}</Tag>}
        <Tag>{m.modes[j.workMode]}</Tag>
        <Tag>{m.types[j.employmentType]}</Tag>
      </div>
      <div className="pointer-events-none relative mt-3.5 flex items-center justify-between gap-3 text-[12.5px]">
        <span className="text-mute">{days !== null ? m.ago(days) : ''}</span>
        {j.match && <span className="text-mute"><span className="font-bold text-cobalt">{j.match.score}/100</span> {m.match.toLowerCase()}</span>}
      </div>
      <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} title={saved ? m.saved : m.save} className={cn('absolute right-4 top-4 grid size-9 place-items-center rounded-full transition-colors', saved ? 'bg-cobalt text-white' : 'text-ink-2 hover:bg-cloud')}>
        {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
      </button>
    </article>
  );
}

/* ── detail ──────────────────────────────────────────────────────── */

function JobDetail({ job, extra, apiBase, saved, onSave, onClose }: { job: RankedJob; extra: string[]; apiBase: string; saved: boolean; onSave: () => void; onClose?: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const to = useHref();
  const salary = salaryText(job, locale);
  const days = daysSince(job.postedAt);
  const facts: Array<[string, string]> = [
    [m.categories, m.cat[job.category]],
    [m.mode, m.modes[job.workMode]],
    [m.level, m.seniority[job.seniority]],
    [m.type, m.types[job.employmentType]],
    [m.salaryShort, salary ?? m.salaryNa],
    [m.posted, days !== null ? m.ago(days) : '—'],
  ];
  const words = [...(job.match?.matchedSkills ?? []), ...extra];
  // Some boards send only the start of the ad; Reed gives the rest on request.
  const [full, setFull] = useState('');
  const [fullState, setFullState] = useState<'idle' | 'loading' | 'done'>(job.fullTextId ? 'loading' : 'idle');
  useEffect(() => {
    if (!job.fullTextId) return;
    let alive = true;
    api<{ description: string }>(`${apiBase}/full?id=${encodeURIComponent(job.fullTextId)}`)
      .then((r) => { if (alive) setFull(r.description); })
      .catch(() => undefined)
      .finally(() => { if (alive) setFullState('done'); });
    return () => { alive = false; };
  }, [job.fullTextId, apiBase]);
  const text = full.length > job.description.length ? full : job.description;
  const partial = fullState !== 'loading' && (text.length < 700 || /(…|\.\.\.)\s*$/.test(text));
  return (
    <>
      <div className="flex-none border-b border-line p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <Logo j={job} size={52} />
          {onClose && <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full bg-cloud hover:bg-line" aria-label={m.close}><X size={18} /></button>}
        </div>
        <motion.h2 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="mt-4 text-[clamp(1.4rem,2.2vw,1.8rem)] font-bold leading-[1.12] tracking-[-0.03em]">{job.title}</motion.h2>
        <p className="mt-1.5 text-[15px] text-ink-2"><span className="font-bold text-ink">{job.company || m.hidden}</span> · {job.location}</p>
        <p className="mt-1 text-[15px] font-bold tabular-nums">{salary ?? <span className="font-normal text-mute">{m.salaryNa}</span>}<span className="font-normal text-mute"> · {m.types[job.employmentType]}</span></p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a href={job.url} target="_blank" rel="noopener noreferrer nofollow" className="group inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-cobalt px-6 text-[14.5px] sm:flex-none font-bold text-white transition-colors hover:bg-cobalt-deep">
            {m.apply} <ArrowUpRight size={17} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
          <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} title={saved ? m.saved : m.save} className={cn('grid size-11 flex-none place-items-center sm:order-2 rounded-full transition-colors', saved ? 'bg-cobalt text-white' : 'ring-1 ring-line hover:bg-ink hover:text-white hover:ring-ink')}>
            {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
          </button>
          <button type="button" onClick={() => tailorJob(job, to('tailor'))} className="inline-flex h-11 basis-full items-center justify-center rounded-full px-5 text-[14px] font-bold ring-1 ring-line sm:order-1 sm:basis-auto transition-colors hover:bg-ink hover:text-white hover:ring-ink">{m.tailor}</button>
        </div>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35, delay: 0.05 }} className="min-h-0 flex-1 space-y-8 overflow-y-auto overscroll-contain p-6 sm:p-7" data-lenis-prevent>
        <section>
          <h3 className="text-[17px] font-bold tracking-[-0.01em]">{m.details}</h3>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] text-mute">{k}</dt>
                <dd className={cn('mt-0.5 text-[14.5px] font-bold tabular-nums', k === m.categories && fieldText(job.category))}>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h3 className="text-[17px] font-bold tracking-[-0.01em]">{m.description}</h3>
          {fullState === 'loading' && <p className="mt-3 inline-flex items-center gap-2 text-[13px] text-mute"><Loader2 size={14} className="animate-spin" /> {m.loadingFull}</p>}
          <Description text={text} words={words} />
          {partial && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cloud px-5 py-4">
              <p className="text-[14px] text-ink-2">{m.snippet}</p>
              <a href={job.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-[14px] font-bold text-cobalt hover:underline">{m.readFull} <ArrowUpRight size={15} /></a>
            </div>
          )}
          <p className="mt-5 text-[12.5px] text-mute">{m.via(job.sources.join(', '))}</p>
        </section>
      </motion.div>
    </>
  );
}

const BULLET = /^(?:[-•*·▪●◦–]|\d{1,2}[.)])\s+/;
const isHeading = (l: string) => l.length <= 70 && !BULLET.test(l) && !/[.!?,;]$/.test(l) && (l.endsWith(':') || l.split(/\s+/).length <= 6);

/** The ad laid out as it was written: headings, paragraphs and bullet lists. */
function Description({ text, words }: { text: string; words: string[] }) {
  const blocks = useMemo(() => {
    const out: Array<{ kind: 'h' | 'p'; text: string } | { kind: 'ul'; items: string[] }> = [];
    const body = text.replace(/^\s*(?:…|\.{3})\s*/, '');
    for (const block of body.split(/\n{2,}/)) {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      lines.forEach((l, i) => {
        const last = out[out.length - 1];
        if (BULLET.test(l)) {
          const item = l.replace(BULLET, '');
          if (last?.kind === 'ul') last.items.push(item); else out.push({ kind: 'ul', items: [item] });
        } else if (isHeading(l) && (lines.length === 1 || i < lines.length - 1)) {
          out.push({ kind: 'h', text: l.replace(/:$/, '') });
        } else {
          out.push({ kind: 'p', text: l });
        }
      });
    }
    return out;
  }, [text]);
  return (
    <div className="mt-3 font-body text-[15px] leading-[1.7] text-ink-2">
      {blocks.map((b, i) =>
        b.kind === 'h' ? <h4 key={i} className="mb-1.5 mt-6 font-sans text-[15.5px] font-bold text-ink first:mt-0">{b.text}</h4>
        : b.kind === 'ul' ? (
          <ul key={i} className="my-3 space-y-1.5">
            {b.items.map((it, k) => <li key={k} className="relative pl-5 before:absolute before:left-1 before:top-[0.7em] before:h-1.5 before:w-1.5 before:rounded-full before:bg-ink-2/40"><Highlighted text={it} words={words} /></li>)}
          </ul>
        ) : <p key={i} className="my-3 first:mt-0"><Highlighted text={b.text} words={words} /></p>,
      )}
    </div>
  );
}

/** Small screens: the same detail, as a sheet over the list. */
function JobSheet({ job, extra, apiBase, onClose, saved, onSave }: { job: RankedJob | null; extra: string[]; apiBase: string; onClose: () => void; saved: boolean; onSave: () => void }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!job) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [job, onClose]);
  return (
    <AnimatePresence>
      {job && (
        <motion.div className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside
            role="dialog" aria-modal aria-label={job.title}
            initial={reduce ? { opacity: 0 } : { x: '100%' }} animate={reduce ? { opacity: 1 } : { x: 0 }} exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 280, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[640px] flex-col bg-white"
          >
            <JobDetail key={job.id} job={job} extra={extra} apiBase={apiBase} saved={saved} onSave={onSave} onClose={onClose} />
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
