'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { ArrowRight, ArrowUpRight, Bookmark, BookmarkCheck, Check, ChevronDown, Loader2, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import {
  EMPLOYMENT_TYPES, JOB_CATEGORIES, JOB_COUNTRIES, SENIORITIES, WORK_MODES,
  type EmploymentType, type JobCategory, type JobCountry, type RankedJob, type SearchResponse, type Seniority, type WorkMode,
} from '@/lib/jobs/types';
import { jobsMessages } from './jobsMessages';
import { cn } from '@/lib/cn';

/* The job board, built from the same pieces as the home page: big type under
   a short colour rule, large white cards, a dark panel for the score out of
   100, and words highlighted in the ad text. */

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


  const best = forYou && forYou !== 'none' ? forYou.best : [];
  const hot = forYou && forYou !== 'none' ? forYou.hot : [];

  return (
    <div className="mx-auto max-w-[1240px]">
      <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
        {m.title}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="mt-3 max-w-xl font-body text-[16px] text-mute">{m.lead}</motion.p>

      {/* ── search ── */}
      <motion.form
        onSubmit={submit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
        className="mt-8 grid gap-1 rounded-3xl bg-white p-2 shadow-card ring-1 ring-black/5 md:grid-cols-[1.5fr_1fr_200px_auto]"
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
          {loading ? <Loader2 size={17} className="animate-spin" /> : null}{m.search}
          <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
        </button>
      </motion.form>

      {/* ── for you ── */}
      {forYou === null && <div className="mt-16 grid gap-5 lg:grid-cols-[1.25fr_1fr]"><div className="h-80 animate-pulse rounded-3xl bg-white" /><div className="h-80 animate-pulse rounded-3xl bg-ink/90" /></div>}
      {forYou === 'none' || (forYou && !best.length) ? (
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-7 shadow-card ring-1 ring-black/5">
          <p className="max-w-xl font-body text-[15.5px] text-ink-2">{m.forYouEmpty}</p>
          <Link href={to('profile')} className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[14px] font-bold text-white hover:bg-ink-2">{m.completeProfile} <ArrowRight size={16} /></Link>
        </div>
      ) : null}
      {best.length > 0 && forYou && forYou !== 'none' && (
        <section className="mt-20">
          <SectionTitle rule="bg-teal" title={m.forYou} text={m.forYouFrom(forYou.titles.join(', '))} />
          <BestMatch j={best[0]!} extra={[...forYou.titles, ...forYou.skills, ...forYou.titles.flatMap((t) => t.split(/\s+/)).filter((w) => w.length > 3 && !GENERIC_TITLE_WORDS.has(w.toLowerCase()))]} onOpen={() => setOpen(best[0]!)} onTailor={() => tailorJob(best[0]!, to('tailor'))} />
          {best.length > 1 && (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {best.slice(1, 7).map((j, i) => <PickCard key={j.id} j={j} i={i} onOpen={() => setOpen(j)} />)}
            </div>
          )}
        </section>
      )}

      {hot.length > 0 && <HotBand jobs={hot} onOpen={setOpen} />}

      {/* ── every job ── */}
      <section className="mt-20">
        <SectionTitle rule="bg-cobalt" title={m.allJobs} text={res ? m.results(res.total) : ''} />

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none]">
          <Pill on={!filters.category.length} onClick={() => setFilters((f) => ({ ...f, category: [] }))}>{m.allFields}</Pill>
          {cats.map((c) => (
            <Pill key={c} on={filters.category.includes(c)} onClick={() => toggle('category', c)} count={facets?.category[c]}>{m.cat[c]}</Pill>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters} className={cn('inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-bold transition-colors', showFilters || active ? 'bg-ink text-white' : 'bg-white text-ink shadow-card ring-1 ring-black/5 hover:bg-cloud')}>
            <SlidersHorizontal size={16} /> {m.filters}{active ? ` · ${active}` : ''}
          </button>
          {active > 0 && <button type="button" onClick={() => setFilters(NO_FILTERS)} className="text-[13.5px] font-bold text-mute hover:text-ink">{m.reset}</button>}
          <LayoutGroup id="job-sort">
            <nav className="ml-auto flex rounded-full bg-white p-1 shadow-card ring-1 ring-black/5" aria-label={m.sort}>
              {(['match', 'hot', 'recent', 'salary'] as const).filter((s) => s !== 'match' || res?.personalised !== false).map((s) => (
                <button key={s} type="button" onClick={() => setSort(s)} className={cn('relative rounded-full px-4 py-2 text-[13.5px] font-bold transition-colors', sort === s ? 'text-white' : 'text-ink-2 hover:text-ink')}>
                  {sort === s && <motion.span layoutId="sort-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                  <span className="relative">{m.sorts[s]}</span>
                </button>
              ))}
            </nav>
          </LayoutGroup>
        </div>

        <AnimatePresence initial={false}>
          {showFilters && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: EASE }} className="overflow-hidden">
              <div className="mt-4 grid gap-6 rounded-3xl bg-white p-6 shadow-card ring-1 ring-black/5 md:grid-cols-2 xl:grid-cols-5">
                <ToggleGroup title={m.mode} items={WORK_MODES.map((v) => ({ key: v, label: m.modes[v], on: filters.mode.includes(v), n: facets?.workMode[v], click: () => toggle('mode', v) }))} />
                <ToggleGroup title={m.level} items={SENIORITIES.map((v) => ({ key: v, label: m.seniority[v], on: filters.seniority.includes(v), n: facets?.seniority[v], click: () => toggle('seniority', v) }))} />
                <ToggleGroup title={m.type} items={EMPLOYMENT_TYPES.map((v) => ({ key: v, label: m.types[v], on: filters.type.includes(v), n: facets?.employmentType[v], click: () => toggle('type', v) }))} />
                <ToggleGroup title={m.posted} items={m.postedOpts.map(([d, label]) => ({ key: String(d), label, on: filters.posted === d, click: () => setFilters((f) => ({ ...f, posted: f.posted === d ? null : d })) }))} />
                <div>
                  <p className="text-[13px] font-bold text-mute">{m.salary}</p>
                  <SalarySelect value={filters.salaryMin} country={res?.country ?? country} anyLabel={m.anySalary} onChange={(v) => setFilters((f) => ({ ...f, salaryMin: v }))} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {loading && !jobs.length && <Skeletons label={m.loading} />}
        {error && <p className="mt-6 rounded-2xl bg-coral-soft px-5 py-4 text-[14px] font-medium text-coral-deep">{error}</p>}
        {!loading && !error && res && !jobs.length && <p className="mt-6 rounded-3xl bg-white px-6 py-14 text-center font-body text-[15px] text-mute shadow-card">{m.none}</p>}

        <ul className={cn('mt-6 grid gap-5 transition-opacity xl:grid-cols-2', loading && jobs.length > 0 && 'opacity-50')}>
          {jobs.map((j, i) => (
            <motion.li key={j.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6, ease: EASE, delay: (i % 2) * 0.08 }}>
              <JobCard j={j} onOpen={() => setOpen(j)} saved={saved.has(j.id)} onSave={() => void save(j)} />
            </motion.li>
          ))}
        </ul>

        {res && jobs.length > 0 && page < 5 && res.jobs.length >= 20 && (
          <div className="mt-8 flex justify-center">
            <button type="button" disabled={loading} onClick={() => void run({ page: page + 1, append: true })} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[14.5px] font-bold shadow-card ring-1 ring-black/5 transition-colors hover:bg-ink hover:text-white disabled:opacity-60">
              {loading && <Loader2 size={16} className="animate-spin" />} {m.more}
            </button>
          </div>
        )}
        {res && <p className="mt-8 text-center text-[12.5px] text-mute">{res.providers.filter((p) => p.ok && p.count > 0).map((p) => p.provider).join(' · ')}</p>}
      </section>

      <JobDrawer job={open} onClose={() => setOpen(null)} saved={open ? saved.has(open.id) : false} onSave={() => open && void save(open)} />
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

function SectionTitle({ rule, title, text }: { rule: string; title: string; text?: string }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        <motion.span className={cn('block h-1.5 w-12 origin-left rounded-full', rule)} initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: EASE }} />
        <h2 className="mt-5 text-[clamp(1.8rem,3.2vw,2.6rem)] font-bold leading-[1.02] tracking-[-0.035em]">{title}</h2>
      </div>
      {text && <p className="max-w-md font-body text-[14.5px] text-mute">{text}</p>}
    </div>
  );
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

/** A score out of 100 counting up, over a teal bar: the home page's figure. */
function Score({ value, dark, size = 'md' }: { value: number; dark?: boolean; size?: 'md' | 'xl' }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const shown = useTransform(mv, (v) => Math.round(v));
  const width = useTransform(mv, (v) => `${v}%`);
  useEffect(() => {
    const c = animate(mv, value, { duration: reduce ? 0 : 1.4, ease: EASE, delay: reduce ? 0 : 0.2 });
    return () => c.stop();
  }, [mv, value, reduce]);
  return (
    <div className={size === 'xl' ? 'w-full' : 'w-24'}>
      <p className="flex items-baseline justify-end">
        <motion.span className={cn('font-black tabular-nums tracking-tight', size === 'xl' ? 'text-6xl leading-none sm:text-7xl' : 'text-[26px] leading-none')}>{shown}</motion.span>
        <span className={cn(size === 'xl' ? 'text-2xl' : 'text-[13px]', dark ? 'text-white/50' : 'text-mute')}>/100</span>
      </p>
      <div className={cn('overflow-hidden rounded-full', size === 'xl' ? 'mt-5 h-2' : 'mt-2 h-1.5', dark ? 'bg-white/10' : 'bg-cloud')}>
        <motion.div className="h-full rounded-full bg-teal" style={{ width }} />
      </div>
    </div>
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

const excerpt = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim().replace(/^[.…\s]+/, '');
  return t.length <= n ? t : `${t.slice(0, t.lastIndexOf(' ', n))}…`;
};

/* ── for you ─────────────────────────────────────────────────────── */

function BestMatch({ j, extra, onOpen, onTailor }: { j: RankedJob; extra: string[]; onOpen: () => void; onTailor: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const salary = salaryText(j, locale);
  const have = j.match?.matchedSkills ?? [];
  const miss = j.match?.missingSkills ?? [];
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: EASE }} className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <div className="flex flex-col rounded-3xl bg-white p-6 shadow-card ring-1 ring-black/5 sm:p-8">
        <div className="flex items-start gap-4">
          <Logo j={j} size={56} />
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-mute">{m.bestTitle}</p>
            <h3 className="mt-1 text-[clamp(1.4rem,2.4vw,1.9rem)] font-bold leading-[1.1] tracking-[-0.03em]">{j.title}</h3>
            <p className="mt-1.5 text-[14.5px] text-ink-2"><span className="font-bold text-ink">{j.company || m.hidden}</span> · {j.location}</p>
          </div>
        </div>
        <p className="mt-6 font-body text-[14.5px] leading-7 text-ink-2"><Highlighted text={excerpt(j.description, 420)} words={[...have, ...extra]} animated /></p>
        <p className="mt-3 text-[12.5px] text-mute">{m.bestText}</p>
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
          <button type="button" onClick={onOpen} className="group inline-flex h-12 items-center gap-2 rounded-full bg-cobalt px-6 text-[14.5px] font-bold text-white transition-colors hover:bg-cobalt-deep">
            {m.open} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </button>
          <button type="button" onClick={onTailor} className="inline-flex h-12 items-center rounded-full px-5 text-[14.5px] font-bold ring-1 ring-line transition-colors hover:bg-ink hover:text-white hover:ring-ink">{m.tailor}</button>
          {salary && <span className="ml-auto text-[15px] font-bold tabular-nums">{salary}</span>}
        </div>
      </div>
      <div className="flex flex-col gap-5">
        <div className="flex flex-1 flex-col justify-between rounded-3xl bg-ink p-6 text-white shadow-lift sm:p-8">
          <p className="text-[13px] text-white/60">{m.match}</p>
          <div className="mt-2"><Score value={j.match?.score ?? 0} dark size="xl" /></div>
          {j.match?.reasons[0] && <p className="mt-5 font-body text-[14px] text-white/70">{j.match.reasons.slice(0, 2).join('. ')}.</p>}
        </div>
        {(have.length > 0 || miss.length > 0) && (
          <div className="rounded-3xl bg-white p-6 shadow-card ring-1 ring-black/5 sm:p-7">
            <p className="text-[13px] font-medium text-mute">{m.youHave}</p>
            <motion.ul initial="h" whileInView="s" viewport={{ once: true }} variants={{ s: { transition: { staggerChildren: 0.06, delayChildren: 0.5 } } }} className="mt-3 flex flex-wrap gap-2">
              {have.slice(0, 8).map((k) => (
                <motion.li key={k} variants={{ h: { opacity: 0, scale: 0.85 }, s: { opacity: 1, scale: 1 } }} className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1.5 text-[13px] font-bold text-teal-deep"><Check size={13} strokeWidth={3} />{k}</motion.li>
              ))}
              {miss.slice(0, 5).map((k) => (
                <motion.li key={k} variants={{ h: { opacity: 0, scale: 0.85 }, s: { opacity: 1, scale: 1 } }} className="rounded-full bg-cloud px-3 py-1.5 text-[13px] font-bold text-mute">{k}</motion.li>
              ))}
            </motion.ul>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function PickCard({ j, i, onOpen }: { j: RankedJob; i: number; onOpen: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  return (
    <motion.button
      type="button" onClick={onOpen}
      initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, ease: EASE, delay: 0.06 * i }}
      className="group flex h-full flex-col rounded-3xl bg-white p-6 text-left shadow-card ring-1 ring-black/5 transition-[box-shadow,transform] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="flex items-start justify-between gap-3">
        <Logo j={j} size={44} />
        {j.match && <Score value={j.match.score} />}
      </div>
      <p className="mt-5 line-clamp-2 text-[17px] font-bold leading-snug tracking-[-0.01em]">{j.title}</p>
      <p className="mt-1 truncate text-[13.5px] text-mute">{j.company || m.hidden} · {j.location}</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        <span className={cn('text-[13px] font-bold', fieldText(j.category))}>{m.cat[j.category]}</span>
        <span className="text-[13.5px] font-bold tabular-nums">{salaryText(j, locale) ?? ''}</span>
      </div>
    </motion.button>
  );
}

/** Jobs in demand: one card, each row with a coral bar for how in demand it is. */
function HotBand({ jobs, onOpen }: { jobs: RankedJob[]; onOpen: (j: RankedJob) => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  return (
    <section className="mt-20">
      <SectionTitle rule="bg-coral" title={m.hot} text={m.hotText} />
      <motion.ul initial="h" whileInView="s" viewport={{ once: true, margin: '-60px' }} variants={{ s: { transition: { staggerChildren: 0.07 } } }} className="divide-y divide-line overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-black/5">
        {jobs.slice(0, 6).map((j) => {
          const days = daysSince(j.postedAt);
          return (
            <motion.li key={j.id} variants={{ h: { opacity: 0, x: -16 }, s: { opacity: 1, x: 0, transition: { duration: 0.5, ease: EASE } } }}>
              <button type="button" onClick={() => onOpen(j)} className="group grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-cloud/70 sm:grid-cols-[auto_minmax(0,1.6fr)_minmax(0,1fr)_140px_auto] sm:px-7">
                <Logo j={j} size={40} />
                <span className="min-w-0">
                  <span className="block truncate text-[15.5px] font-bold transition-colors group-hover:text-coral-deep">{j.title}</span>
                  <span className="block truncate text-[13px] text-mute">{j.company || m.hidden} · {j.location}</span>
                </span>
                <span className="hidden text-[13px] text-mute sm:block">{days !== null ? m.ago(days) : ''} · {m.sources(j.sources.length)}</span>
                <span aria-hidden className="hidden h-2 overflow-hidden rounded-full bg-coral-soft sm:block">
                  <motion.span className="block h-full rounded-full bg-coral" initial={{ width: 0 }} whileInView={{ width: `${Math.max(8, Math.min(100, j.hot))}%` }} viewport={{ once: true }} transition={{ duration: 1, ease: EASE, delay: 0.2 }} />
                </span>
                <span className="whitespace-nowrap text-right text-[14.5px] font-bold tabular-nums">{salaryText(j, locale) ?? ''}</span>
              </button>
            </motion.li>
          );
        })}
      </motion.ul>
    </section>
  );
}

/* ── results ─────────────────────────────────────────────────────── */

function JobCard({ j, onOpen, saved, onSave }: { j: RankedJob; onOpen: () => void; saved: boolean; onSave: () => void }) {
  const m = useT(jobsMessages);
  const locale = useLocale();
  const salary = salaryText(j, locale);
  const days = daysSince(j.postedAt);
  const facts = [m.modes[j.workMode], m.seniority[j.seniority], j.employmentType !== 'full-time' ? m.types[j.employmentType] : ''].filter(Boolean);
  return (
    <article className="group relative flex h-full flex-col rounded-3xl bg-white p-6 shadow-card ring-1 ring-black/5 transition-[box-shadow,transform] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:shadow-lift">
      <button type="button" onClick={onOpen} className="absolute inset-0 rounded-3xl" aria-label={j.title} />
      <div className="pointer-events-none relative flex items-start gap-4">
        <Logo j={j} />
        <div className="min-w-0 flex-1">
          <p className="text-[17.5px] font-bold leading-snug tracking-[-0.015em] transition-colors group-hover:text-cobalt">{j.title}</p>
          <p className="mt-1 truncate text-[14px] text-ink-2"><span className="font-bold text-ink">{j.company || m.hidden}</span> · {j.location}</p>
        </div>
        {j.match && <Score value={j.match.score} />}
      </div>
      <p className="pointer-events-none relative mt-4 text-[13.5px] text-mute">
        <span className={cn('font-bold', fieldText(j.category))}>{m.cat[j.category]}</span>
        {facts.length ? ` · ${facts.join(' · ')}` : ''}{days !== null ? ` · ${m.ago(days)}` : ''}
      </p>
      {j.match?.reasons[0] && <p className="pointer-events-none relative mt-2 line-clamp-2 font-body text-[14px] text-ink-2">{j.match.reasons.slice(0, 2).join('. ')}.</p>}
      <div className="relative mt-auto flex items-center justify-between gap-3 pt-5">
        <span className={cn('pointer-events-none text-[15px] tabular-nums', salary ? 'font-bold' : 'text-mute')}>{salary ?? m.salaryNa}</span>
        <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} title={saved ? m.saved : m.save} className={cn('grid size-10 place-items-center rounded-full transition-colors', saved ? 'bg-cobalt text-white' : 'bg-cloud text-ink-2 hover:bg-ink hover:text-white')}>
          {saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
        </button>
      </div>
    </article>
  );
}

function Pill({ on, onClick, count, children }: { on: boolean; onClick: () => void; count?: number; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn('inline-flex h-11 flex-none items-center gap-2 rounded-full px-5 text-[14px] font-bold transition-colors', on ? 'bg-ink text-white' : 'bg-white text-ink-2 shadow-card ring-1 ring-black/5 hover:text-ink')}>
      {children}{count !== undefined && <span className={cn('tabular-nums', on ? 'text-white/60' : 'text-mute')}>{count}</span>}
    </button>
  );
}

function ToggleGroup({ title, items }: { title: string; items: Array<{ key: string; label: string; on: boolean; n?: number; click: () => void }> }) {
  const shown = items.filter((it) => it.n === undefined || it.n > 0 || it.on);
  if (!shown.length) return null;
  return (
    <div>
      <p className="text-[13px] font-bold text-mute">{title}</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {shown.map((it) => (
          <button key={it.key} type="button" onClick={it.click} aria-pressed={it.on} className={cn('rounded-full px-3.5 py-2 text-[13px] font-bold transition-colors', it.on ? 'bg-cobalt text-white' : 'bg-cloud text-ink-2 hover:bg-line')}>
            {it.label}{it.n !== undefined && <span className={cn('ml-1.5 tabular-nums', it.on ? 'text-white/70' : 'text-mute')}>{it.n}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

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
    <div className="mt-6 grid gap-5 xl:grid-cols-2" aria-busy aria-label={label}>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex gap-4 rounded-3xl bg-white p-6 shadow-card">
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

/* ── detail ──────────────────────────────────────────────────────── */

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
        <motion.div className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.aside
            role="dialog" aria-modal aria-label={job.title}
            initial={reduce ? { opacity: 0 } : { x: '100%' }} animate={reduce ? { opacity: 1 } : { x: 0 }} exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 280, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[640px] flex-col bg-cloud"
          >
            <div className="flex-none bg-ink px-6 pb-7 pt-6 text-white sm:px-9">
              <div className="flex items-start justify-between gap-4">
                <Logo j={job} size={56} dark />
                <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label={m.close}><X size={18} /></button>
              </div>
              <h2 className="mt-5 text-[clamp(1.6rem,3vw,2.1rem)] font-bold leading-[1.08] tracking-[-0.03em]">{job.title}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[15px] text-white/70">
                <span className="font-bold text-white">{job.company || m.hidden}</span>
                {job.location && <span className="inline-flex items-center gap-1"><MapPin size={14} /> {job.location}</span>}
              </p>
              {job.match && (
                <div className="mt-6 flex items-end gap-6">
                  <div className="w-44 flex-none"><p className="text-[13px] text-white/60">{m.match}</p><div className="mt-1"><Score value={job.match.score} dark size="xl" /></div></div>
                  <ul className="min-w-0 flex-1 space-y-1">
                    {job.match.reasons.slice(0, 3).map((r) => <li key={r} className="flex items-start gap-2 text-[13.5px] text-white/75"><Check size={14} strokeWidth={3} className="mt-0.5 flex-none text-teal" /> {r}</li>)}
                  </ul>
                </div>
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6" data-lenis-prevent>
              <motion.dl initial="h" animate="s" variants={{ s: { transition: { staggerChildren: 0.04, delayChildren: 0.15 } } }} className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-3xl bg-white p-6 shadow-card sm:grid-cols-3">
                {facts.map(([k, v]) => (
                  <motion.div key={k} variants={{ h: { opacity: 0, y: 8 }, s: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } } }}>
                    <dt className="text-[12px] text-mute">{k}</dt>
                    <dd className={cn('mt-0.5 text-[14.5px] font-bold tabular-nums', k === m.categories && fieldText(job.category))}>{v}</dd>
                  </motion.div>
                ))}
              </motion.dl>

              {job.match && (job.match.matchedSkills.length > 0 || job.match.missingSkills.length > 0) && (
                <div className="rounded-3xl bg-white p-6 shadow-card">
                  {job.match.matchedSkills.length > 0 && <>
                    <p className="text-[13px] font-medium text-mute">{m.youHave}</p>
                    <ul className="mt-3 flex flex-wrap gap-2">{job.match.matchedSkills.map((k) => <li key={k} className="inline-flex items-center gap-1.5 rounded-full bg-teal-soft px-3 py-1.5 text-[13px] font-bold text-teal-deep"><Check size={13} strokeWidth={3} />{k}</li>)}</ul>
                  </>}
                  {job.match.missingSkills.length > 0 && <>
                    <p className={cn('text-[13px] font-medium text-mute', job.match.matchedSkills.length > 0 && 'mt-5')}>{m.youMiss}</p>
                    <ul className="mt-3 flex flex-wrap gap-2">{job.match.missingSkills.map((k) => <li key={k} className="rounded-full bg-cloud px-3 py-1.5 text-[13px] font-bold text-ink-2">{k}</li>)}</ul>
                    <p className="mt-3 text-[12.5px] text-mute">{m.missHint}</p>
                  </>}
                </div>
              )}

              <div className="rounded-3xl bg-white p-6 shadow-card sm:p-7">
                <p className="text-[13px] font-medium text-mute">{m.description}</p>
                <div className="mt-3 space-y-3.5 font-body text-[15px] leading-[1.7] text-ink-2">
                  {job.description.split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i} className="whitespace-pre-line"><Highlighted text={p} words={job.match?.matchedSkills ?? []} /></p>)}
                </div>
                <p className="mt-5 text-[12.5px] text-mute">{m.via(job.sources.join(', '))}</p>
              </div>
            </div>

            <div className="flex flex-none gap-2 border-t border-line bg-white p-4 sm:px-6">
              <a href={job.url} target="_blank" rel="noopener noreferrer nofollow" className="group inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-cobalt px-6 text-[14.5px] font-bold text-white transition-colors hover:bg-cobalt-deep">
                {m.apply} <ArrowUpRight size={17} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
              <button type="button" onClick={() => tailorJob(job, to('tailor'))} className="inline-flex h-12 flex-[1.35] items-center justify-center whitespace-nowrap rounded-full px-5 text-[14px] font-bold ring-1 ring-line transition-colors hover:bg-ink hover:text-white hover:ring-ink">
                {m.tailor}
              </button>
              <button type="button" onClick={onSave} aria-label={saved ? m.saved : m.save} title={saved ? m.saved : m.save} className={cn('grid size-12 flex-none place-items-center rounded-full transition-colors', saved ? 'bg-cobalt text-white' : 'bg-cloud hover:bg-ink hover:text-white')}>
                {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
