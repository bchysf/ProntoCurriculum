'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, Reorder, motion, useDragControls } from 'motion/react';
import {
  ArrowUpRight, Award, Briefcase, Camera, Check, ChevronDown, Copy, FileText, GraduationCap, GripVertical, Languages, LayoutList, Loader2, Plus, ShieldCheck, Sparkles, Trash2, User, Wrench,
} from 'lucide-react';
import {
  emptyResume, newId, type CvLang, type Education, type Experience, type ProfileData, type ResumeData, type SkillGroup,
} from '@/lib/resume/schema';
import { cleanGroups, flattenSkills } from '@/lib/resume/normalise';
import { api } from '@/lib/client/api';
import { CV_DEFAULTS } from '@/lib/i18n/config';
import { useLocale, useT } from '@/lib/i18n/client';
import { Area, AiAssist, Chips, DateRange, Field } from './fields';
import { formsMessages } from './messages';
import { cn } from '@/lib/cn';

/* The content forms. They edit anything shaped like the master profile, so the
   CV editor (ResumeData) and the profile page (ProfileData) share them. */

const EASE = [0.16, 1, 0.3, 1] as const;

export type Content = ProfileData;
type Props<D extends Content> = { data: D; set: (fn: (d: D) => D) => void };

const isResume = (d: Content): d is ResumeData => 'lang' in d;

/** The AI routes take a CV; the profile is sent as one in the site's CV language. */
function asResume(d: Content, fallback: CvLang): ResumeData {
  if (isResume(d)) return d;
  return { ...emptyResume(fallback), ...d, skills: flattenSkills(d.skillGroups) };
}

function useAsResume() {
  const locale = useLocale();
  return (d: Content) => asResume(d, CV_DEFAULTS[locale].lang);
}

/* ── shell ─────────────────────────────────────────────────────────── */

export function SectionCard({ icon, title, tone, done, children, open, onToggle, id }: {
  icon: React.ReactNode; title: string; tone: string; done?: boolean; children: React.ReactNode; open: boolean; onToggle: () => void; id: string;
}) {
  const m = useT(formsMessages);
  const ref = useRef<HTMLElement>(null);
  const first = useRef(true);
  // Opening one section collapses another above it, which can push this one
  // out of view: once the height animation settles, bring its header back.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!open) return;
    const t = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.top > window.innerHeight * 0.6) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 480);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <section ref={ref} id={`sec-${id}`} className="scroll-mt-24 rounded-3xl bg-white shadow-card ring-1 ring-black/[0.04]">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-4 px-6 py-5 text-left">
        <span className={cn('grid size-10 flex-none place-items-center rounded-2xl', tone)}>{icon}</span>
        <span className="flex-1 text-[17px] font-bold tracking-[-0.01em]">{title}</span>
        {done && <span className="size-2 rounded-full bg-teal" aria-label={m.filled} />}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.35, ease: EASE }} className="text-mute"><ChevronDown size={20} /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} className="overflow-hidden">
            <div className="px-6 pb-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

const SECTION_LOOK = {
  personal: { icon: <User size={19} />, tone: 'bg-cobalt-soft text-cobalt-deep' },
  summary: { icon: <FileText size={19} />, tone: 'bg-violet-soft text-violet-deep' },
  experience: { icon: <Briefcase size={19} />, tone: 'bg-coral-soft text-coral-deep' },
  education: { icon: <GraduationCap size={19} />, tone: 'bg-saffron-soft text-saffron-deep' },
  skills: { icon: <Wrench size={19} />, tone: 'bg-teal-soft text-teal-deep' },
  languages: { icon: <Languages size={19} />, tone: 'bg-cobalt-soft text-cobalt-deep' },
  certifications: { icon: <Award size={19} />, tone: 'bg-coral-soft text-coral-deep' },
  custom: { icon: <LayoutList size={19} />, tone: 'bg-cloud text-ink-2' },
  privacy: { icon: <ShieldCheck size={19} />, tone: 'bg-teal-soft text-teal-deep' },
} as const;
export type SectionId = keyof typeof SECTION_LOOK;

/** Icon, colour and localized title of a section card. */
export function useSectionUi() {
  const m = useT(formsMessages).sections;
  return (s: SectionId) => ({ ...SECTION_LOOK[s], title: m[s] });
}

/** Which sections hold something worth calling filled in. */
export function sectionsDone(d: Content): Partial<Record<SectionId, boolean>> {
  return {
    personal: Boolean(d.personal.firstName && d.personal.email),
    summary: d.summary.trim().length > 80,
    experience: d.experience.length > 0,
    education: d.education.length > 0,
    skills: flattenSkills(d.skillGroups).length >= 5,
    languages: d.languages.length > 0,
    certifications: d.certifications.length > 0,
    custom: d.custom.length > 0,
  };
}

/* ── personal ─────────────────────────────────────────────────────── */

export function PersonalForm<D extends Content>({ data, set, europass, photo }: Props<D> & {
  europass: boolean;
  /** CV only: whether the template shows photos and whether this CV hides it. */
  photo?: { supported: boolean; shown: boolean; onShow: () => void };
}) {
  const m = useT(formsMessages).personal;
  const p = data.personal;
  const put = (k: keyof Content['personal']) => (v: string) => set((d) => ({ ...d, personal: { ...d.personal, [k]: v } }));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <PhotoPicker value={p.photo} onChange={put('photo')} photo={photo} />
      <Field label={m.firstName} value={p.firstName} onChange={put('firstName')} autoComplete="given-name" />
      <Field label={m.lastName} value={p.lastName} onChange={put('lastName')} autoComplete="family-name" />
      <Field className="sm:col-span-2" label={m.title} value={p.title} onChange={put('title')} placeholder={m.titlePh} />
      <Field label={m.email} type="email" value={p.email} onChange={put('email')} autoComplete="email" />
      <Field label={m.phone} type="tel" value={p.phone} onChange={put('phone')} autoComplete="tel" />
      <Field label={m.city} value={p.city} onChange={put('city')} autoComplete="address-level2" hint={m.cityHint} />
      <Field label={m.linkedin} value={p.linkedin} onChange={put('linkedin')} placeholder="linkedin.com/in/..." />
      <Field className="sm:col-span-2" label={m.website} value={p.website} onChange={put('website')} />
      {europass && (
        <>
          <Field label={m.birthDate} value={p.birthDate} onChange={put('birthDate')} placeholder={m.birthPh} />
          <Field label={m.nationality} value={p.nationality} onChange={put('nationality')} />
        </>
      )}
    </div>
  );
}

function PhotoPicker({ value, onChange, photo }: { value: string; onChange: (v: string) => void; photo?: { supported: boolean; shown: boolean; onShow: () => void } }) {
  const m = useT(formsMessages).personal;
  const [err, setErr] = useState<string | null>(null);
  async function pick(file: File) {
    setErr(null);
    if (!file.type.startsWith('image/')) { setErr(m.badType); return; }
    if (file.size > 8 * 1024 * 1024) { setErr(m.tooBig); return; }
    try {
      const bmp = await createImageBitmap(file);
      // Square centre crop, 480px, JPEG: small enough to live inside the document.
      const s = Math.min(bmp.width, bmp.height);
      const c = document.createElement('canvas');
      c.width = c.height = Math.min(480, s);
      c.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, c.width, c.height);
      onChange(c.toDataURL('image/jpeg', 0.86));
    } catch { setErr(m.unreadable); }
  }
  return (
    <div className="flex items-center gap-4 sm:col-span-2">
      <label className="group relative grid size-20 flex-none cursor-pointer place-items-center overflow-hidden rounded-2xl bg-cloud ring-1 ring-line transition hover:ring-cobalt">
        {value ? <img src={value} alt={m.photoAlt} className="size-full object-cover" /> : <Camera size={22} className="text-mute" />}
        <span className="absolute inset-0 grid place-items-center bg-ink/50 text-[12px] font-bold text-white opacity-0 transition group-hover:opacity-100">{value ? m.change : m.add}</span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ''; }} />
      </label>
      <div className="text-[13px] leading-relaxed text-mute">
        <p className="font-bold text-ink-2">{m.photo}</p>
        <p>{m.photoHint}</p>
        {value && photo && !photo.supported && <p className="mt-1">{m.photoOffHint}</p>}
        {value && photo?.supported && !photo.shown && (
          <p className="mt-1">{m.photoHidden} <button type="button" onClick={photo.onShow} className="font-bold text-cobalt hover:underline">{m.showPhoto}</button></p>
        )}
        {value && <button type="button" onClick={() => onChange('')} className="mt-1 font-bold text-coral-deep hover:underline">{m.removePhoto}</button>}
        {err && <p className="mt-1 font-medium text-coral-deep">{err}</p>}
      </div>
    </div>
  );
}

/* ── summary ──────────────────────────────────────────────────────── */

export function SummaryForm<D extends Content>({ data, set }: Props<D>) {
  const m = useT(formsMessages).summary;
  const toResume = useAsResume();
  const n = data.summary.trim().length;
  // With no summary, experience or skills there is nothing true to write from.
  const nothing = n === 0 && !data.experience.length && !flattenSkills(data.skillGroups).length;
  return (
    <div className="grid">
      <Area
        id="summary" label={m.label} value={data.summary} minRows={4}
        onChange={(v) => set((d) => ({ ...d, summary: v }))}
        placeholder={m.placeholder}
        hint={nothing ? m.needFirst : n === 0 ? m.ideal : m.count(n)}
        action={
          <AiAssist
            label={data.summary.trim() ? m.improve : m.write}
            disabled={nothing}
            run={async () => (await api<{ text: string }>('/api/ai/rewrite-field', { method: 'POST', json: { field: 'summary', resume: toResume(data), value: data.summary } })).text}
            onAccept={(t) => set((d) => ({ ...d, summary: t }))}
          />
        }
      />
    </div>
  );
}

/* ── generic reorderable list ─────────────────────────────────────── */

function ItemList<T extends { id: string }>({ items, onChange, head, body, empty, addLabel, make, footer, onDuplicate }: {
  items: T[]; onChange: (items: T[]) => void; head: (it: T) => { title: string; sub: string; flag?: boolean };
  body: (it: T, put: (patch: Partial<T>) => void) => React.ReactNode; empty: string; addLabel: string; make: () => T;
  footer?: React.ReactNode; onDuplicate?: (it: T) => T;
}) {
  const [open, setOpen] = useState<string | null>(items.length === 1 ? items[0].id : null);
  const put = (id: string) => (patch: Partial<T>) => onChange(items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div>
      {items.length === 0 && <p className="mb-4 font-body text-[14px] text-mute">{empty}</p>}
      <Reorder.Group axis="y" values={items} onReorder={onChange} className="space-y-2.5">
        {items.map((it) => (
          <Item key={it.id} value={it} open={open === it.id} onToggle={() => setOpen(open === it.id ? null : it.id)} {...head(it)}
            onDelete={() => onChange(items.filter((x) => x.id !== it.id))}
            onDuplicate={() => {
              const c = onDuplicate ? onDuplicate(it) : { ...it, id: newId() };
              const i = items.indexOf(it);
              onChange([...items.slice(0, i + 1), c, ...items.slice(i + 1)]);
              setOpen(c.id);
            }}
          >
            {body(it, put(it.id))}
          </Item>
        ))}
      </Reorder.Group>
      <button type="button" onClick={() => { const n = make(); onChange([n, ...items]); setOpen(n.id); }} className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-cobalt hover:bg-cobalt-soft">
        <Plus size={16} /> {addLabel}
      </button>
      {footer}
    </div>
  );
}

function Item<T>({ value, open, onToggle, title, sub, flag, onDelete, onDuplicate, children }: {
  value: T; open: boolean; onToggle: () => void; title: string; sub: string; flag?: boolean; onDelete: () => void; onDuplicate: () => void; children: React.ReactNode;
}) {
  const m = useT(formsMessages).common;
  const drag = useDragControls();
  const [confirm, setConfirm] = useState(false);
  return (
    <Reorder.Item value={value} dragListener={false} dragControls={drag} className="relative rounded-2xl border border-line bg-white" whileDrag={{ scale: 1.02, boxShadow: '0 24px 48px -16px rgb(15 18 34 / 0.25)', zIndex: 5 }}>
      <div className="flex items-center gap-2 py-2 pl-2 pr-3">
        <button type="button" onPointerDown={(e) => drag.start(e)} className="grid size-8 flex-none cursor-grab touch-none place-items-center rounded-lg text-mute hover:bg-cloud active:cursor-grabbing" aria-label={m.drag}><GripVertical size={16} /></button>
        <button type="button" onClick={onToggle} className="min-w-0 flex-1 py-1 text-left">
          <span className="flex items-center gap-2 text-[15px] font-bold">
            <span className="truncate">{title || m.untitled}</span>
            {flag && <span className="size-1.5 flex-none rounded-full bg-saffron" aria-hidden />}
          </span>
          <span className="block truncate text-[13px] text-mute">{sub || m.incomplete}</span>
        </button>
        <button type="button" onClick={onDuplicate} className="grid size-8 place-items-center rounded-lg text-mute hover:bg-cloud hover:text-ink" aria-label={m.duplicate}><Copy size={15} /></button>
        <button type="button" onClick={() => (confirm ? onDelete() : setConfirm(true))} onBlur={() => setConfirm(false)} className={cn('grid h-8 place-items-center rounded-lg px-2 text-[12px] font-bold transition-colors', confirm ? 'bg-coral text-white' : 'text-mute hover:bg-coral-soft hover:text-coral-deep')} aria-label={m.delete}>
          {confirm ? m.delete : <Trash2 size={15} />}
        </button>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-mute"><ChevronDown size={18} /></motion.span>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: EASE }} className="overflow-hidden">
            <div className="border-t border-line px-4 py-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

function useRange() {
  const m = useT(formsMessages).dates;
  return (e: { from: string; to: string; current: boolean }) =>
    e.from || e.to || e.current ? `${e.from || '?'} – ${e.current ? m.ongoing : e.to || '?'}` : '';
}

/* ── profile sync (CV editor only) ────────────────────────────────── */

export type SyncStatus = 'same' | 'differs' | 'new';
/** How a CV item relates to the master profile, and how to write it back. */
export type Sync<T> = {
  status: (item: T) => SyncStatus;
  push: (item: T) => Promise<void>;
  /** Profile items this CV does not have yet. */
  missing: T[];
  add: (item: T) => void;
  label: (item: T) => string;
};

function SyncBar<T>({ item, sync }: { item: T; sync: Sync<T> }) {
  const m = useT(formsMessages).sync;
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const status = sync.status(item);
  useEffect(() => { if (state === 'done' && status !== 'same') setState('idle'); }, [status, state]);
  if (status === 'same' && state !== 'done') return null;
  async function go() {
    setState('busy');
    try { await sync.push(item); setState('done'); } catch { setState('error'); }
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-cloud px-3.5 py-2.5 text-[13px] sm:col-span-2">
      {state === 'done' ? (
        <span className="inline-flex items-center gap-1.5 font-bold text-teal-deep"><Check size={14} /> {m.saved}</span>
      ) : (
        <>
          <span className="text-mute">{status === 'new' ? m.notInProfile : m.differs}</span>
          <button type="button" onClick={go} disabled={state === 'busy'} className="inline-flex items-center gap-1.5 font-bold text-cobalt hover:underline disabled:opacity-60">
            {state === 'busy' ? <Loader2 size={13} className="animate-spin" /> : <ArrowUpRight size={14} />}
            {status === 'new' ? m.save : m.update}
          </button>
          {state === 'error' && <span className="font-medium text-coral-deep">{m.failed}</span>}
        </>
      )}
    </div>
  );
}

function FromProfile<T extends { id: string }>({ sync }: { sync: Sync<T> }) {
  const m = useT(formsMessages).sync;
  const [open, setOpen] = useState(false);
  if (!sync.missing.length) return null;
  return (
    <div className="mt-2">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-violet-deep hover:bg-violet-soft">
        <User size={15} /> {m.fromProfile} <span className="rounded-full bg-violet-soft px-2 text-[12px]">{sync.missing.length}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
            <div className="mt-2 rounded-2xl bg-violet-soft/40 p-3">
              <p className="px-1 pb-2 text-[12.5px] text-mute">{m.fromProfileHint}</p>
              <ul className="space-y-1.5">
                {sync.missing.map((it) => (
                  <motion.li key={it.id} layout exit={{ opacity: 0 }} className="flex items-center gap-3 rounded-xl bg-white px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[14px] font-bold">{sync.label(it)}</span>
                    <button type="button" onClick={() => sync.add(it)} className="inline-flex items-center gap-1 rounded-full bg-violet px-3 py-1 text-[12.5px] font-bold text-white hover:bg-violet-deep"><Plus size={13} /> {m.add}</button>
                  </motion.li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── experience ───────────────────────────────────────────────────── */

export function ExperienceForm<D extends Content>({ data, set, sync }: Props<D> & { sync?: Sync<Experience> }) {
  const t = useT(formsMessages);
  const m = t.experience;
  const range = useRange();
  const toResume = useAsResume();
  return (
    <ItemList
      items={data.experience}
      onChange={(experience) => set((d) => ({ ...d, experience }))}
      head={(e) => ({ title: e.role, sub: [e.company, range(e)].filter(Boolean).join(' · '), flag: sync ? sync.status(e) !== 'same' : false })}
      empty={m.empty}
      addLabel={m.add}
      make={() => ({ id: newId(), role: '', company: '', city: '', from: '', to: '', current: false, description: '', originId: '' })}
      onDuplicate={(e) => ({ ...e, id: newId(), originId: '' })}
      footer={sync && <FromProfile sync={sync} />}
      body={(e, put) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={m.role} value={e.role} onChange={(role) => put({ role })} />
          <Field label={m.company} value={e.company} onChange={(company) => put({ company })} />
          <div className="sm:col-span-2"><DateRange from={e.from} to={e.to} current={e.current} onChange={put} /></div>
          <Field label={t.common.city} value={e.city} onChange={(city) => put({ city })} />
          <Area
            className="grid sm:col-span-2" id={`exp-${e.id}`} label={m.description} minRows={4} value={e.description}
            onChange={(description) => put({ description })}
            placeholder={m.placeholder}
            hint={m.hint}
            action={
              <AiAssist
                label={m.rewrite}
                disabled={!e.description.trim()}
                run={async () => (await api<{ text: string }>('/api/ai/rewrite-field', { method: 'POST', json: { field: 'experience', experienceId: e.id, resume: toResume(data), value: e.description } })).text}
                onAccept={(description) => put({ description })}
              />
            }
          />
          {sync && <SyncBar item={e} sync={sync} />}
        </div>
      )}
    />
  );
}

/* ── education ────────────────────────────────────────────────────── */

export function EducationForm<D extends Content>({ data, set, sync }: Props<D> & { sync?: Sync<Education> }) {
  const t = useT(formsMessages);
  const m = t.education;
  const range = useRange();
  return (
    <ItemList
      items={data.education}
      onChange={(education) => set((d) => ({ ...d, education }))}
      head={(e) => ({ title: e.degree, sub: [e.institution, range(e)].filter(Boolean).join(' · '), flag: sync ? sync.status(e) !== 'same' : false })}
      empty={m.empty}
      addLabel={m.add}
      make={() => ({ id: newId(), degree: '', institution: '', city: '', from: '', to: '', current: false, grade: '', description: '', originId: '' })}
      onDuplicate={(e) => ({ ...e, id: newId(), originId: '' })}
      footer={sync && <FromProfile sync={sync} />}
      body={(e, put) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" label={m.degree} value={e.degree} onChange={(degree) => put({ degree })} placeholder={m.degreePh} />
          <Field label={m.institution} value={e.institution} onChange={(institution) => put({ institution })} />
          <Field label={t.common.city} value={e.city} onChange={(city) => put({ city })} />
          <div className="sm:col-span-2"><DateRange from={e.from} to={e.to} current={e.current} onChange={put} /></div>
          <Field label={m.grade} value={e.grade} onChange={(grade) => put({ grade })} placeholder={m.gradePh} />
          <Area className="sm:col-span-2" label={m.notes} minRows={2} value={e.description} onChange={(description) => put({ description })} placeholder={m.notesPh} />
          {sync && <SyncBar item={e} sync={sync} />}
        </div>
      )}
    />
  );
}

/* ── skills (grouped) ─────────────────────────────────────────────── */

/** Sets skill groups and, on a CV, keeps the derived flat list in step. */
function withGroups<D extends Content>(d: D, groups: SkillGroup[]): D {
  return isResume(d) ? { ...d, skillGroups: groups, skills: flattenSkills(cleanGroups(groups)) } : { ...d, skillGroups: groups };
}

export function SkillsForm<D extends Content>({ data, set }: Props<D>) {
  const m = useT(formsMessages).skills;
  const toResume = useAsResume();
  const [sugg, setSugg] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const groups = data.skillGroups.length ? data.skillGroups : [{ id: 'g0', name: '', skills: [] }];
  const latest = latestRole(data.experience);
  const setGroups = (fn: (g: SkillGroup[]) => SkillGroup[]) => set((d) => withGroups(d, fn(d.skillGroups.length ? d.skillGroups : groups)));
  const putGroup = (id: string, patch: Partial<SkillGroup>) => setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const move = (skill: string, from: string, to: string) =>
    setGroups((gs) => gs.map((g) => (g.id === from ? { ...g, skills: g.skills.filter((s) => s !== skill) } : g.id === to && !g.skills.includes(skill) ? { ...g, skills: [...g.skills, skill] } : g)));
  const all = new Set(flattenSkills(groups).map((s) => s.toLowerCase()));

  async function suggest() {
    if (!latest) return;
    setBusy(true);
    try {
      const r = await api<{ suggestions: string[] }>('/api/ai/rewrite-field', { method: 'POST', json: { field: 'experience-skills', experienceId: latest.id, resume: toResume(data) } });
      setSugg(r.suggestions);
    } catch { setSugg([]); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <p className="font-body text-[13.5px] leading-relaxed text-mute">{m.intro}</p>
      <AnimatePresence initial={false}>
        {groups.map((g, i) => (
          <motion.div key={g.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-2xl bg-cloud p-3.5">
            {(groups.length > 1 || g.name) && (
              <div className="mb-3 flex items-end gap-2">
                <Field className="flex-1" label={m.groupName} value={g.name} onChange={(name) => putGroup(g.id, { name })} placeholder={m.groupNamePh} />
                {groups.length > 1 && (
                  <button type="button" onClick={() => setGroups((gs) => {
                    // The skills of a deleted group move to its neighbour instead of vanishing.
                    const rest = gs.filter((x) => x.id !== g.id);
                    const to = rest[Math.max(0, i - 1)];
                    return rest.map((x) => (x.id === to.id ? { ...x, skills: [...x.skills, ...g.skills.filter((s) => !x.skills.includes(s))] } : x));
                  })} className="grid size-11 place-items-center rounded-xl text-mute hover:bg-coral-soft hover:text-coral-deep" aria-label={m.removeGroup}><Trash2 size={16} /></button>
                )}
              </div>
            )}
            <Chips
              label={g.name || m.unnamed}
              values={g.skills}
              onChange={(skills) => putGroup(g.id, { skills: skills.filter((s) => g.skills.includes(s) || !all.has(s.toLowerCase())) })}
              group={groups.length > 1 ? g.id : undefined}
              onReceive={(skill, from) => move(skill, from, g.id)}
              dropHint={m.dropHere}
              suggestions={i === 0 ? sugg?.filter((s) => !all.has(s.toLowerCase())) : undefined}
            />
          </motion.div>
        ))}
      </AnimatePresence>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setGroups((gs) => [...gs, { id: newId(), name: '', skills: [] }])} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-cobalt hover:bg-cobalt-soft"><Plus size={16} /> {m.addGroup}</button>
        {latest && (
          <button type="button" onClick={suggest} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1.5 text-[12.5px] font-bold text-violet-deep hover:bg-[#e2dbff] disabled:opacity-50">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} {busy ? m.searching : m.suggest(latest.role || m.latest)}
          </button>
        )}
        {sugg && !busy && sugg.filter((s) => !all.has(s.toLowerCase())).length === 0 && <span className="text-[12.5px] text-mute">{m.none}</span>}
      </div>
    </div>
  );
}

/** The role the person is in now, or the one that ended last. */
function latestRole(list: Experience[]) {
  const key = (e: Experience) => {
    if (e.current) return Infinity;
    const y = /(19|20)\d{2}/.exec(e.to || e.from);
    if (!y) return -Infinity;
    const mm = /^(\d{1,2})[/.-]/.exec((e.to || e.from).trim());
    return parseInt(y[0], 10) * 12 + (mm ? parseInt(mm[1], 10) : 1);
  };
  return list.filter((e) => e.role.trim() || e.description.trim()).reduce<Experience | undefined>((best, e) => (!best || key(e) > key(best) ? e : best), undefined);
}

/* ── languages ────────────────────────────────────────────────────── */

const CEFR = ['C2', 'C1', 'B2', 'B1', 'A2', 'A1'];
/** Any way of saying "native" is stored as the code 'native'; templates print it in the CV's language. */
export const NATIVE = /^(native|madrelingua|langue maternelle|muttersprache|nativo|nativa|lengua materna|língua materna)/i;

export function LanguagesForm<D extends Content>({ data, set }: Props<D>) {
  const m = useT(formsMessages);
  const put = (id: string, patch: Partial<Content['languages'][number]>) =>
    set((d) => ({ ...d, languages: d.languages.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  return (
    <div className="space-y-2.5">
      <AnimatePresence initial={false}>
        {data.languages.map((l) => {
          const value = NATIVE.test(l.level) ? 'native' : l.level;
          return (
            <motion.div key={l.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="flex items-end gap-2.5">
              <Field className="flex-1" label={m.languages.name} value={l.name} onChange={(name) => put(l.id, { name })} />
              <label className="block w-36">
                <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">{m.languages.level}</span>
                <select value={value} onChange={(e) => put(l.id, { level: e.target.value })} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
                  <option value="">{m.common.choose}</option>
                  <option value="native">{m.languages.native}</option>
                  {CEFR.map((x) => <option key={x} value={x}>{x}</option>)}
                  {value && value !== 'native' && !CEFR.includes(value) && <option value={value}>{value}</option>}
                </select>
              </label>
              <button type="button" onClick={() => set((d) => ({ ...d, languages: d.languages.filter((x) => x.id !== l.id) }))} className="grid size-11 place-items-center rounded-xl text-mute hover:bg-coral-soft hover:text-coral-deep" aria-label={m.languages.remove}><Trash2 size={16} /></button>
            </motion.div>
          );
        })}
      </AnimatePresence>
      <button type="button" onClick={() => set((d) => ({ ...d, languages: [...d.languages, { id: newId(), name: '', level: '' }] }))} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-cobalt hover:bg-cobalt-soft"><Plus size={16} /> {m.languages.add}</button>
    </div>
  );
}

/* ── certifications ───────────────────────────────────────────────── */

export function CertificationsForm<D extends Content>({ data, set }: Props<D>) {
  const t = useT(formsMessages);
  const m = t.certifications;
  return (
    <ItemList
      items={data.certifications}
      onChange={(certifications) => set((d) => ({ ...d, certifications }))}
      head={(c) => ({ title: c.name, sub: [c.issuer, c.date].filter(Boolean).join(' · ') })}
      empty={m.empty}
      addLabel={m.add}
      make={() => ({ id: newId(), name: '', issuer: '', date: '' })}
      body={(c, put) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" label={m.name} value={c.name} onChange={(name) => put({ name })} />
          <Field label={m.issuer} value={c.issuer} onChange={(issuer) => put({ issuer })} />
          <Field label={t.common.date} value={c.date} onChange={(date) => put({ date })} placeholder={t.dates.placeholder} />
        </div>
      )}
    />
  );
}

/* ── custom sections ──────────────────────────────────────────────── */

export function CustomForm<D extends Content>({ data, set }: Props<D>) {
  const t = useT(formsMessages);
  const m = t.custom;
  const putSec = (id: string, patch: Partial<Content['custom'][number]>) =>
    set((d) => ({ ...d, custom: d.custom.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  return (
    <div className="space-y-6">
      {data.custom.length === 0 && <p className="font-body text-[14px] text-mute">{m.empty}</p>}
      {data.custom.map((s) => (
        <div key={s.id} className="rounded-2xl bg-cloud p-4">
          <div className="flex items-end gap-2">
            <Field className="flex-1" label={m.sectionTitle} value={s.title} onChange={(title) => putSec(s.id, { title })} placeholder={m.sectionPh} />
            <button type="button" onClick={() => set((d) => ({ ...d, custom: d.custom.filter((x) => x.id !== s.id) }))} className="grid size-11 place-items-center rounded-xl text-mute hover:bg-coral-soft hover:text-coral-deep" aria-label={m.removeSection}><Trash2 size={16} /></button>
          </div>
          <div className="mt-4">
            <ItemList
              items={s.items}
              onChange={(items) => putSec(s.id, { items })}
              head={(it) => ({ title: it.title, sub: [it.subtitle, it.date].filter(Boolean).join(' · ') })}
              empty={m.noItems}
              addLabel={m.addItem}
              make={() => ({ id: newId(), title: '', subtitle: '', date: '', description: '' })}
              body={(it, put) => (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.common.title} value={it.title} onChange={(title) => put({ title })} />
                  <Field label={m.subtitle} value={it.subtitle} onChange={(subtitle) => put({ subtitle })} />
                  <Field label={t.common.date} value={it.date} onChange={(date) => put({ date })} />
                  <Area className="sm:col-span-2" label={m.description} minRows={2} value={it.description} onChange={(description) => put({ description })} />
                </div>
              )}
            />
          </div>
        </div>
      ))}
      <button type="button" onClick={() => set((d) => ({ ...d, custom: [...d.custom, { id: newId(), title: '', items: [] }] }))} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-cobalt hover:bg-cobalt-soft"><Plus size={16} /> {m.addSection}</button>
    </div>
  );
}

/* ── privacy (CV only) ────────────────────────────────────────────── */

export function PrivacyForm({ data, set }: Props<ResumeData>) {
  const m = useT(formsMessages).privacy;
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={data.privacyClause} onChange={(e) => set((d) => ({ ...d, privacyClause: e.target.checked }))} className="mt-1 size-4 accent-[var(--color-teal)]" />
      <span className="font-body text-[14px] leading-relaxed text-ink-2">{m.label}</span>
    </label>
  );
}
