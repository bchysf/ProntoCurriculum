'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, Reorder, motion, useDragControls } from 'motion/react';
import {
  Award, Briefcase, ChevronDown, Copy, GraduationCap, GripVertical, Languages, LayoutList, Plus, ShieldCheck, Sparkles, Trash2, User, Wrench, Camera, FileText,
} from 'lucide-react';
import { newId, type ResumeData } from '@/lib/resume/schema';
import { api } from '@/lib/client/api';
import { Area, AiAssist, Chips, DateRange, Field } from './fields';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;
type Set = (fn: (d: ResumeData) => ResumeData) => void;
type Props = { data: ResumeData; set: Set };

/* ── shell ─────────────────────────────────────────────────────────── */

export function SectionCard({ icon, title, tone, done, children, open, onToggle, id }: {
  icon: React.ReactNode; title: string; tone: string; done?: boolean; children: React.ReactNode; open: boolean; onToggle: () => void; id: string;
}) {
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
        {done && <span className="size-2 rounded-full bg-teal" aria-label="Compilata" />}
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

export const SECTION_UI = {
  personal: { title: 'Dati personali', icon: <User size={19} />, tone: 'bg-cobalt-soft text-cobalt-deep' },
  summary: { title: 'Profilo', icon: <FileText size={19} />, tone: 'bg-violet-soft text-violet-deep' },
  experience: { title: 'Esperienza lavorativa', icon: <Briefcase size={19} />, tone: 'bg-coral-soft text-coral-deep' },
  education: { title: 'Formazione', icon: <GraduationCap size={19} />, tone: 'bg-saffron-soft text-saffron-deep' },
  skills: { title: 'Competenze', icon: <Wrench size={19} />, tone: 'bg-teal-soft text-teal-deep' },
  languages: { title: 'Lingue', icon: <Languages size={19} />, tone: 'bg-cobalt-soft text-cobalt-deep' },
  certifications: { title: 'Certificazioni e corsi', icon: <Award size={19} />, tone: 'bg-coral-soft text-coral-deep' },
  custom: { title: 'Altre sezioni', icon: <LayoutList size={19} />, tone: 'bg-cloud text-ink-2' },
  privacy: { title: 'Privacy', icon: <ShieldCheck size={19} />, tone: 'bg-teal-soft text-teal-deep' },
} as const;

/* ── personal ─────────────────────────────────────────────────────── */

export function PersonalForm({ data, set, europass }: Props & { europass: boolean }) {
  const p = data.personal;
  const put = (k: keyof ResumeData['personal']) => (v: string) => set((d) => ({ ...d, personal: { ...d.personal, [k]: v } }));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <PhotoPicker photo={p.photo} onChange={put('photo')} />
      <Field label="Nome" value={p.firstName} onChange={put('firstName')} autoComplete="given-name" />
      <Field label="Cognome" value={p.lastName} onChange={put('lastName')} autoComplete="family-name" />
      <Field className="sm:col-span-2" label="Titolo professionale" value={p.title} onChange={put('title')} placeholder="Ad esempio: Responsabile acquisti" />
      <Field label="Email" type="email" value={p.email} onChange={put('email')} autoComplete="email" />
      <Field label="Telefono" type="tel" value={p.phone} onChange={put('phone')} autoComplete="tel" />
      <Field label="Città" value={p.city} onChange={put('city')} autoComplete="address-level2" hint="Basta la città: l’indirizzo completo non serve." />
      <Field label="LinkedIn" value={p.linkedin} onChange={put('linkedin')} placeholder="linkedin.com/in/..." />
      <Field className="sm:col-span-2" label="Sito o portfolio" value={p.website} onChange={put('website')} />
      {europass && (
        <>
          <Field label="Data di nascita" value={p.birthDate} onChange={put('birthDate')} placeholder="GG/MM/AAAA" />
          <Field label="Nazionalità" value={p.nationality} onChange={put('nationality')} />
        </>
      )}
    </div>
  );
}

function PhotoPicker({ photo, onChange }: { photo: string; onChange: (v: string) => void }) {
  const [err, setErr] = useState<string | null>(null);
  async function pick(file: File) {
    setErr(null);
    if (!file.type.startsWith('image/')) { setErr('Scegli un’immagine JPG o PNG.'); return; }
    if (file.size > 8 * 1024 * 1024) { setErr('L’immagine supera gli 8 MB.'); return; }
    const bmp = await createImageBitmap(file);
    // Square centre crop, 480px, JPEG: small enough to live inside the document.
    const s = Math.min(bmp.width, bmp.height);
    const c = document.createElement('canvas');
    c.width = c.height = Math.min(480, s);
    c.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, c.width, c.height);
    onChange(c.toDataURL('image/jpeg', 0.86));
  }
  return (
    <div className="flex items-center gap-4 sm:col-span-2">
      <label className="group relative grid size-20 flex-none cursor-pointer place-items-center overflow-hidden rounded-2xl bg-cloud ring-1 ring-line transition hover:ring-cobalt">
        {photo ? <img src={photo} alt="Foto del CV" className="size-full object-cover" /> : <Camera size={22} className="text-mute" />}
        <span className="absolute inset-0 grid place-items-center bg-ink/50 text-[12px] font-bold text-white opacity-0 transition group-hover:opacity-100">{photo ? 'Cambia' : 'Aggiungi'}</span>
        <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ''; }} />
      </label>
      <div className="text-[13px] leading-relaxed text-mute">
        <p className="font-bold text-ink-2">Foto</p>
        <p>Facoltativa. Viso ben illuminato, sfondo neutro.</p>
        {photo && <button type="button" onClick={() => onChange('')} className="mt-1 font-bold text-coral-deep hover:underline">Rimuovi foto</button>}
        {err && <p className="mt-1 font-medium text-coral-deep">{err}</p>}
      </div>
    </div>
  );
}

/* ── summary ──────────────────────────────────────────────────────── */

export function SummaryForm({ data, set }: Props) {
  const n = data.summary.trim().length;
  // With no summary, experience or skills there is nothing true to write from.
  const nothing = n === 0 && !data.experience.length && !data.skills.length;
  return (
    <div className="grid">
      <Area
        id="summary" label="Due o tre frasi su chi sei e cosa offri" value={data.summary} minRows={4}
        onChange={(v) => set((d) => ({ ...d, summary: v }))}
        placeholder="Ad esempio: Contabile con 6 anni di esperienza in studi professionali. Gestisco in autonomia bilanci di PMI e adempimenti fiscali..."
        hint={nothing ? 'Aggiungi prima un’esperienza o qualche competenza: la proposta parte da quelle.' : n === 0 ? 'Consigliato: tra 300 e 600 caratteri.' : `${n} caratteri${n > 700 ? ': prova ad accorciarlo' : ''}`}
        action={
          <AiAssist
            label={data.summary.trim() ? 'Migliora' : 'Scrivilo per me'}
            disabled={nothing}
            run={async () => (await api<{ text: string }>('/api/ai/rewrite-field', { method: 'POST', json: { field: 'summary', resume: data, value: data.summary } })).text}
            onAccept={(t) => set((d) => ({ ...d, summary: t }))}
          />
        }
      />
    </div>
  );
}

/* ── generic reorderable list ─────────────────────────────────────── */

function ItemList<T extends { id: string }>({ items, onChange, head, body, empty, addLabel, make }: {
  items: T[]; onChange: (items: T[]) => void; head: (it: T) => { title: string; sub: string };
  body: (it: T, put: (patch: Partial<T>) => void) => React.ReactNode; empty: string; addLabel: string; make: () => T;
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
            onDuplicate={() => { const c = { ...it, id: newId() }; const i = items.indexOf(it); onChange([...items.slice(0, i + 1), c, ...items.slice(i + 1)]); setOpen(c.id); }}
          >
            {body(it, put(it.id))}
          </Item>
        ))}
      </Reorder.Group>
      <button type="button" onClick={() => { const n = make(); onChange([n, ...items]); setOpen(n.id); }} className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-cobalt hover:bg-cobalt-soft">
        <Plus size={16} /> {addLabel}
      </button>
    </div>
  );
}

function Item<T>({ value, open, onToggle, title, sub, onDelete, onDuplicate, children }: {
  value: T; open: boolean; onToggle: () => void; title: string; sub: string; onDelete: () => void; onDuplicate: () => void; children: React.ReactNode;
}) {
  const drag = useDragControls();
  const [confirm, setConfirm] = useState(false);
  return (
    <Reorder.Item value={value} dragListener={false} dragControls={drag} className="relative rounded-2xl border border-line bg-white" whileDrag={{ scale: 1.02, boxShadow: '0 24px 48px -16px rgb(15 18 34 / 0.25)', zIndex: 5 }}>
      <div className="flex items-center gap-2 py-2 pl-2 pr-3">
        <button type="button" onPointerDown={(e) => drag.start(e)} className="grid size-8 flex-none cursor-grab touch-none place-items-center rounded-lg text-mute hover:bg-cloud active:cursor-grabbing" aria-label="Trascina per riordinare"><GripVertical size={16} /></button>
        <button type="button" onClick={onToggle} className="min-w-0 flex-1 py-1 text-left">
          <span className="block truncate text-[15px] font-bold">{title || 'Senza titolo'}</span>
          <span className="block truncate text-[13px] text-mute">{sub || 'Da completare'}</span>
        </button>
        <button type="button" onClick={onDuplicate} className="grid size-8 place-items-center rounded-lg text-mute hover:bg-cloud hover:text-ink" aria-label="Duplica"><Copy size={15} /></button>
        <button type="button" onClick={() => (confirm ? onDelete() : setConfirm(true))} onBlur={() => setConfirm(false)} className={cn('grid h-8 place-items-center rounded-lg px-2 text-[12px] font-bold transition-colors', confirm ? 'bg-coral text-white' : 'text-mute hover:bg-coral-soft hover:text-coral-deep')} aria-label="Elimina">
          {confirm ? 'Elimina' : <Trash2 size={15} />}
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

const range = (from: string, to: string) => (from || to ? `${from || '?'} – ${to || 'in corso'}` : '');

/* ── experience ───────────────────────────────────────────────────── */

export function ExperienceForm({ data, set }: Props) {
  return (
    <ItemList
      items={data.experience}
      onChange={(experience) => set((d) => ({ ...d, experience }))}
      head={(e) => ({ title: e.role, sub: [e.company, range(e.from, e.to)].filter(Boolean).join(' · ') })}
      empty="Aggiungi le esperienze partendo dalla più recente."
      addLabel="Aggiungi esperienza"
      make={() => ({ id: newId(), role: '', company: '', city: '', from: '', to: '', description: '' })}
      body={(e, put) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ruolo" value={e.role} onChange={(role) => put({ role })} />
          <Field label="Azienda" value={e.company} onChange={(company) => put({ company })} />
          <div className="sm:col-span-2"><DateRange from={e.from} to={e.to} onFrom={(from) => put({ from })} onTo={(to) => put({ to })} /></div>
          <Field label="Città" value={e.city} onChange={(city) => put({ city })} />
          <Area
            className="grid sm:col-span-2" id={`exp-${e.id}`} label="Attività e risultati" minRows={4} value={e.description}
            onChange={(description) => put({ description })}
            placeholder={'- Un risultato per riga, iniziando con un verbo\n- Aggiungi numeri reali quando li hai'}
            hint="Ogni riga che inizia con un trattino diventa un punto elenco."
            action={
              <AiAssist
                disabled={!e.description.trim() && !e.role.trim()}
                run={async () => (await api<{ text: string }>('/api/ai/rewrite-field', { method: 'POST', json: { field: 'experience', experienceId: e.id, resume: data, value: e.description } })).text}
                onAccept={(description) => put({ description })}
              />
            }
          />
        </div>
      )}
    />
  );
}

/* ── education ────────────────────────────────────────────────────── */

export function EducationForm({ data, set }: Props) {
  return (
    <ItemList
      items={data.education}
      onChange={(education) => set((d) => ({ ...d, education }))}
      head={(e) => ({ title: e.degree, sub: [e.institution, range(e.from, e.to)].filter(Boolean).join(' · ') })}
      empty="Titoli di studio, dal più recente."
      addLabel="Aggiungi titolo di studio"
      make={() => ({ id: newId(), degree: '', institution: '', city: '', from: '', to: '', grade: '', description: '' })}
      body={(e, put) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" label="Titolo" value={e.degree} onChange={(degree) => put({ degree })} placeholder="Ad esempio: Laurea magistrale in Economia" />
          <Field label="Istituto" value={e.institution} onChange={(institution) => put({ institution })} />
          <Field label="Città" value={e.city} onChange={(city) => put({ city })} />
          <div className="sm:col-span-2"><DateRange from={e.from} to={e.to} onFrom={(from) => put({ from })} onTo={(to) => put({ to })} /></div>
          <Field label="Voto" value={e.grade} onChange={(grade) => put({ grade })} placeholder="110/110" />
          <Area className="sm:col-span-2" label="Note (facoltative)" minRows={2} value={e.description} onChange={(description) => put({ description })} placeholder="Tesi, progetti, Erasmus..." />
        </div>
      )}
    />
  );
}

/* ── skills ───────────────────────────────────────────────────────── */

export function SkillsForm({ data, set }: Props) {
  const [sugg, setSugg] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const latest = data.experience[0];
  async function suggest() {
    if (!latest) return;
    setBusy(true);
    try {
      const r = await api<{ suggestions: string[] }>('/api/ai/rewrite-field', { method: 'POST', json: { field: 'experience-skills', experienceId: latest.id, resume: data } });
      setSugg(r.suggestions);
    } catch { setSugg([]); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-4">
      <Chips label="Competenze" values={data.skills} onChange={(skills) => set((d) => ({ ...d, skills }))} placeholder="Scrivi e premi Invio" suggestions={sugg} />
      {latest && (
        <button type="button" onClick={suggest} disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1.5 text-[12.5px] font-bold text-violet-deep hover:bg-[#e2dbff] disabled:opacity-50">
          <Sparkles size={13} /> {busy ? 'Cerco suggerimenti...' : `Suggerisci in base a “${latest.role || 'ultima esperienza'}”`}
        </button>
      )}
    </div>
  );
}

/* ── languages ────────────────────────────────────────────────────── */

const LEVELS = ['Madrelingua', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1'];

export function LanguagesForm({ data, set }: Props) {
  const put = (id: string, patch: Partial<ResumeData['languages'][number]>) =>
    set((d) => ({ ...d, languages: d.languages.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  return (
    <div className="space-y-2.5">
      <AnimatePresence initial={false}>
        {data.languages.map((l) => (
          <motion.div key={l.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="flex items-end gap-2.5">
            <Field className="flex-1" label="Lingua" value={l.name} onChange={(name) => put(l.id, { name })} />
            <label className="block w-36">
              <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">Livello</span>
              <select value={l.level} onChange={(e) => put(l.id, { level: e.target.value })} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
                <option value="">Scegli</option>
                {LEVELS.map((x) => <option key={x} value={x}>{x}</option>)}
                {l.level && !LEVELS.includes(l.level) && <option value={l.level}>{l.level}</option>}
              </select>
            </label>
            <button type="button" onClick={() => set((d) => ({ ...d, languages: d.languages.filter((x) => x.id !== l.id) }))} className="grid size-11 place-items-center rounded-xl text-mute hover:bg-coral-soft hover:text-coral-deep" aria-label="Rimuovi lingua"><Trash2 size={16} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
      <button type="button" onClick={() => set((d) => ({ ...d, languages: [...d.languages, { id: newId(), name: '', level: '' }] }))} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-cobalt hover:bg-cobalt-soft"><Plus size={16} /> Aggiungi lingua</button>
    </div>
  );
}

/* ── certifications ───────────────────────────────────────────────── */

export function CertificationsForm({ data, set }: Props) {
  return (
    <ItemList
      items={data.certifications}
      onChange={(certifications) => set((d) => ({ ...d, certifications }))}
      head={(c) => ({ title: c.name, sub: [c.issuer, c.date].filter(Boolean).join(' · ') })}
      empty="Patenti, certificazioni, corsi di formazione."
      addLabel="Aggiungi certificazione"
      make={() => ({ id: newId(), name: '', issuer: '', date: '' })}
      body={(c, put) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2" label="Nome" value={c.name} onChange={(name) => put({ name })} />
          <Field label="Ente" value={c.issuer} onChange={(issuer) => put({ issuer })} />
          <Field label="Data" value={c.date} onChange={(date) => put({ date })} placeholder="MM/AAAA" />
        </div>
      )}
    />
  );
}

/* ── custom sections ──────────────────────────────────────────────── */

export function CustomForm({ data, set }: Props) {
  const putSec = (id: string, patch: Partial<ResumeData['custom'][number]>) =>
    set((d) => ({ ...d, custom: d.custom.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  return (
    <div className="space-y-6">
      {data.custom.length === 0 && <p className="font-body text-[14px] text-mute">Volontariato, progetti, pubblicazioni, hobby: qualsiasi cosa che meriti una sezione.</p>}
      {data.custom.map((s) => (
        <div key={s.id} className="rounded-2xl bg-cloud p-4">
          <div className="flex items-end gap-2">
            <Field className="flex-1" label="Titolo della sezione" value={s.title} onChange={(title) => putSec(s.id, { title })} placeholder="Ad esempio: Volontariato" />
            <button type="button" onClick={() => set((d) => ({ ...d, custom: d.custom.filter((x) => x.id !== s.id) }))} className="grid size-11 place-items-center rounded-xl text-mute hover:bg-coral-soft hover:text-coral-deep" aria-label="Elimina sezione"><Trash2 size={16} /></button>
          </div>
          <div className="mt-4">
            <ItemList
              items={s.items}
              onChange={(items) => putSec(s.id, { items })}
              head={(it) => ({ title: it.title, sub: [it.subtitle, it.date].filter(Boolean).join(' · ') })}
              empty="Nessuna voce."
              addLabel="Aggiungi voce"
              make={() => ({ id: newId(), title: '', subtitle: '', date: '', description: '' })}
              body={(it, put) => (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Titolo" value={it.title} onChange={(title) => put({ title })} />
                  <Field label="Sottotitolo" value={it.subtitle} onChange={(subtitle) => put({ subtitle })} />
                  <Field label="Data" value={it.date} onChange={(date) => put({ date })} />
                  <Area className="sm:col-span-2" label="Descrizione" minRows={2} value={it.description} onChange={(description) => put({ description })} />
                </div>
              )}
            />
          </div>
        </div>
      ))}
      <button type="button" onClick={() => set((d) => ({ ...d, custom: [...d.custom, { id: newId(), title: '', items: [] }] }))} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-[14px] font-bold text-cobalt hover:bg-cobalt-soft"><Plus size={16} /> Aggiungi sezione</button>
    </div>
  );
}

/* ── privacy ──────────────────────────────────────────────────────── */

export function PrivacyForm({ data, set }: Props) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={data.privacyClause} onChange={(e) => set((d) => ({ ...d, privacyClause: e.target.checked }))} className="mt-1 size-4 accent-[var(--color-teal)]" />
      <span className="font-body text-[14px] leading-relaxed text-ink-2">
        Aggiungi in fondo l’autorizzazione al trattamento dei dati personali (Regolamento UE 2016/679). In Italia è ancora richiesta da molte aziende; toglila per candidature all’estero.
      </span>
    </label>
  );
}
