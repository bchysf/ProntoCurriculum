'use client';

import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { ExternalLink, FileText, MapPin, Plus, Trash2, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { Field, Area } from '@/components/editor/fields';
import { INTL } from '@/lib/i18n';
import { useLocale, useT } from '@/lib/i18n/client';
import { cn } from '@/lib/cn';
import { kanbanMessages } from './kanbanMessages';

const EASE = [0.16, 1, 0.3, 1] as const;
export const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'] as const;
type Status = (typeof STATUSES)[number];

/* Each stage owns a brand colour: a solid rule across the top of its column,
   and the fill of its button when selected. */
const COLS: Record<Status, { bar: string; soft: string; on: string }> = {
  wishlist: { bar: 'bg-ink-2', soft: 'bg-white', on: 'bg-ink text-white' },
  applied: { bar: 'bg-cobalt', soft: 'bg-cobalt-soft', on: 'bg-cobalt text-white' },
  interview: { bar: 'bg-saffron', soft: 'bg-saffron-soft', on: 'bg-saffron text-ink' },
  offer: { bar: 'bg-teal', soft: 'bg-teal-soft', on: 'bg-teal text-white' },
  rejected: { bar: 'bg-coral', soft: 'bg-coral-soft', on: 'bg-coral text-white' },
};

export type App = {
  id: string; company: string; role: string; url: string; location: string; status: Status; position: number;
  notes: string; appliedAt: string | null; resumeId: string | null; resumeTitle: string | null;
};
type ResumeOpt = { id: string; title: string };

export function Kanban({ initial, resumes }: { initial: App[]; resumes: ResumeOpt[] }) {
  const m = useT(kanbanMessages);
  const [apps, setApps] = useState(initial);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ status: Status; index: number } | null>(null);
  const [editing, setEditing] = useState<App | null>(null);
  const [adding, setAdding] = useState<Status | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const cols = useMemo(() => {
    const m = Object.fromEntries(STATUSES.map((s) => [s, [] as App[]])) as Record<Status, App[]>;
    for (const a of [...apps].sort((x, y) => x.position - y.position)) m[a.status].push(a);
    return m;
  }, [apps]);

  async function move(id: string, status: Status, index: number) {
    const card = apps.find((a) => a.id === id);
    if (!card) return;
    const target = cols[status].filter((a) => a.id !== id);
    target.splice(Math.min(index, target.length), 0, { ...card, status });
    const ids = target.map((a) => a.id);
    const before = apps;
    setApps((all) => all.map((a) => {
      const i = ids.indexOf(a.id);
      return i >= 0 ? { ...a, status, position: i, appliedAt: status === 'applied' && !a.appliedAt ? new Date().toISOString() : a.appliedAt } : a;
    }));
    try { await api('/api/applications/reorder', { method: 'POST', json: { status, ids } }); }
    catch (e) { setApps(before); setErr(e instanceof Error ? e.message : m.moveFailed); }
  }

  async function create(status: Status, company: string, role: string) {
    try {
      const row = await api<App>('/api/applications', { method: 'POST', json: { company, role, status } });
      setApps((all) => [...all, { ...row, appliedAt: row.appliedAt ? String(row.appliedAt) : null }]);
      setAdding(null);
    } catch (e) { setErr(e instanceof Error ? e.message : m.createFailed); }
  }

  async function save(a: App) {
    const before = apps;
    setApps((all) => all.map((x) => (x.id === a.id ? { ...a, resumeTitle: resumes.find((r) => r.id === a.resumeId)?.title ?? null } : x)));
    setEditing(null);
    try {
      await api(`/api/applications/${a.id}`, { method: 'PATCH', json: { company: a.company, role: a.role, url: a.url, location: a.location, notes: a.notes, resumeId: a.resumeId, status: a.status } });
    } catch (e) { setApps(before); setErr(e instanceof Error ? e.message : m.saveFailed); }
  }

  async function remove(id: string) {
    const before = apps;
    setApps((all) => all.filter((a) => a.id !== id));
    setEditing(null);
    try { await api(`/api/applications/${id}`, { method: 'DELETE' }); }
    catch { setApps(before); setErr(m.deleteFailed); }
  }

  const total = apps.length;
  const sent = apps.filter((a) => a.status !== 'wishlist').length;
  const interviews = apps.filter((a) => a.status === 'interview' || a.status === 'offer').length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">{m.title}</h1>
          <p className="mt-3 font-body text-[16px] text-mute">{m.intro}</p>
        </div>
        <dl className="flex gap-2">
          <Stat label={m.total} value={total} />
          <Stat label={m.sent} value={sent} />
          <Stat label={m.interviews} value={interviews} tone="text-saffron-deep" />
        </dl>
      </div>

      <AnimatePresence>{err && <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 flex items-center justify-between rounded-2xl bg-coral-soft px-4 py-3 text-[14px] font-medium text-coral-deep">{err}<button onClick={() => setErr(null)} aria-label={m.close}><X size={16} /></button></motion.p>}</AnimatePresence>

      <LayoutGroup>
        <div className="-mx-4 mt-10 flex snap-x gap-4 overflow-x-auto px-4 pb-6 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
          {STATUSES.map((s) => (
            <Column
              key={s} status={s} cards={cols[s]} dragging={drag} over={over?.status === s ? over.index : null}
              onOver={(index) => setOver({ status: s, index })} onLeave={() => setOver((o) => (o?.status === s ? null : o))}
              onDrop={(index) => { if (drag) void move(drag, s, index); setDrag(null); setOver(null); }}
              onDragStart={setDrag} onDragEnd={() => { setDrag(null); setOver(null); }}
              onOpen={setEditing} adding={adding === s} onAdd={() => setAdding(s)} onCancelAdd={() => setAdding(null)} onCreate={(c, r) => create(s, c, r)}
            />
          ))}
        </div>
      </LayoutGroup>

      <AnimatePresence>
        {editing && <Details key={editing.id} app={editing} resumes={resumes} onClose={() => setEditing(null)} onSave={save} onDelete={() => remove(editing.id)} />}
      </AnimatePresence>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-3 shadow-card">
      <dt className="text-[12px] font-bold text-mute">{label}</dt>
      <dd className={cn('text-2xl font-black tabular-nums tracking-tight', tone)}>{value}</dd>
    </div>
  );
}

function Column({ status, cards, dragging, over, onOver, onLeave, onDrop, onDragStart, onDragEnd, onOpen, adding, onAdd, onCancelAdd, onCreate }: {
  status: Status; cards: App[]; dragging: string | null; over: number | null;
  onOver: (i: number) => void; onLeave: () => void; onDrop: (i: number) => void; onDragStart: (id: string) => void; onDragEnd: () => void;
  onOpen: (a: App) => void; adding: boolean; onAdd: () => void; onCancelAdd: () => void; onCreate: (company: string, role: string) => void;
}) {
  const m = useT(kanbanMessages);
  const c = { ...COLS[status], label: m.status[status] };
  const list = useRef<HTMLDivElement>(null);
  const indexAt = (y: number) => {
    const els = [...(list.current?.querySelectorAll('[data-card]') ?? [])] as HTMLElement[];
    const i = els.findIndex((el) => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; });
    return i < 0 ? els.length : i;
  };
  return (
    <section
      className={cn('relative flex w-[280px] flex-none snap-start flex-col overflow-hidden rounded-3xl p-3 pt-4 transition-colors duration-300', over !== null ? c.soft : 'bg-[#eceef4]')}
      onDragOver={(e) => { if (!dragging) return; e.preventDefault(); onOver(indexAt(e.clientY)); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) onLeave(); }}
      onDrop={(e) => { e.preventDefault(); onDrop(indexAt(e.clientY)); }}
      aria-label={c.label}
    >
      <motion.span aria-hidden className={cn('absolute inset-x-0 top-0 origin-left', c.bar)} initial={{ scaleX: 0, height: 4 }} animate={{ scaleX: 1, height: over !== null ? 7 : 4 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
      <header className="flex items-baseline gap-2 px-2 pb-3 pt-1">
        <h2 className="flex-1 text-[14.5px] font-bold">{c.label}</h2>
        <span className="text-[13px] font-bold tabular-nums text-mute">{cards.length}</span>
        <button type="button" onClick={onAdd} className="grid size-7 place-items-center rounded-full text-mute hover:bg-white hover:text-ink" aria-label={m.addIn(c.label)}><Plus size={15} /></button>
      </header>
      <AnimatePresence>{adding && <QuickAdd onCancel={onCancelAdd} onCreate={onCreate} />}</AnimatePresence>
      <div ref={list} className="flex min-h-24 flex-1 flex-col gap-2.5">
        {cards.map((a, i) => (
          <div key={a.id} className="contents">
            {over === i && <DropLine />}
            <Card app={a} dragging={dragging === a.id} onDragStart={() => onDragStart(a.id)} onDragEnd={onDragEnd} onOpen={() => onOpen(a)} />
          </div>
        ))}
        {over === cards.length && <DropLine />}
        {cards.length === 0 && !adding && over === null && (
          <button type="button" onClick={onAdd} className="rounded-2xl border-2 border-dashed border-black/10 px-4 py-6 text-[13px] font-bold text-mute hover:border-black/20 hover:text-ink">{m.addApplication}</button>
        )}
      </div>
    </section>
  );
}

const DropLine = () => <motion.div layout initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} className="h-1 rounded-full bg-cobalt" />;

function Card({ app, dragging, onDragStart, onDragEnd, onOpen }: { app: App; dragging: boolean; onDragStart: () => void; onDragEnd: () => void; onOpen: () => void }) {
  const m = useT(kanbanMessages);
  const locale = useLocale();
  return (
    <motion.div layout layoutId={app.id} transition={{ type: 'spring', stiffness: 420, damping: 36 }} data-card>
      <div
        draggable
        onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', app.id); onDragStart(); }}
        onDragEnd={onDragEnd}
        onClick={onOpen}
        role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}
        className={cn('cursor-grab rounded-2xl bg-white p-4 shadow-card transition-[box-shadow,opacity,transform] hover:-translate-y-0.5 hover:shadow-lift active:cursor-grabbing', dragging && 'opacity-40')}
      >
        <p className="text-[12.5px] font-bold text-mute">{app.company}</p>
        <p className="mt-0.5 text-[15px] font-bold leading-snug">{app.role}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-mute">
          {app.location && <span className="inline-flex items-center gap-1"><MapPin size={12} />{app.location}</span>}
          {app.resumeTitle && <span className="inline-flex max-w-full items-center gap-1 truncate"><FileText size={12} />{app.resumeTitle}</span>}
          {app.appliedAt && <span>{m.sentOn(new Date(app.appliedAt).toLocaleDateString(INTL[locale], { day: 'numeric', month: 'short' }))}</span>}
        </div>
      </div>
    </motion.div>
  );
}

function QuickAdd({ onCancel, onCreate }: { onCancel: () => void; onCreate: (company: string, role: string) => void }) {
  const m = useT(kanbanMessages);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  return (
    <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mb-2.5 overflow-hidden" onSubmit={(e) => { e.preventDefault(); if (company.trim() && role.trim()) onCreate(company.trim(), role.trim()); }}>
      <div className="space-y-2 rounded-2xl bg-white p-3 shadow-card">
        <input autoFocus value={company} onChange={(e) => setCompany(e.target.value)} placeholder={m.company} className="h-10 w-full rounded-xl border border-line px-3 text-[14px] outline-none focus:border-cobalt" />
        <input value={role} onChange={(e) => setRole(e.target.value)} placeholder={m.role} className="h-10 w-full rounded-xl border border-line px-3 text-[14px] outline-none focus:border-cobalt" />
        <div className="flex gap-2">
          <button type="submit" disabled={!company.trim() || !role.trim()} className="flex-1 rounded-full bg-ink py-2 text-[13px] font-bold text-white disabled:opacity-40">{m.add}</button>
          <button type="button" onClick={onCancel} className="rounded-full px-3 py-2 text-[13px] font-bold text-mute hover:bg-cloud">{m.cancel}</button>
        </div>
      </div>
    </motion.form>
  );
}

function Details({ app, resumes, onClose, onSave, onDelete }: { app: App; resumes: ResumeOpt[]; onClose: () => void; onSave: (a: App) => void; onDelete: () => void }) {
  const m = useT(kanbanMessages);
  const [a, setA] = useState(app);
  const [confirm, setConfirm] = useState(false);
  const put = <K extends keyof App>(k: K) => (v: App[K]) => setA((x) => ({ ...x, [k]: v }));
  return (
    <motion.div className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.aside role="dialog" aria-modal aria-label={m.detailsLabel} initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ duration: 0.5, ease: EASE }} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-md flex-col bg-white shadow-lift" data-lenis-prevent>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <p className="text-[15px] font-bold">{m.detailsTitle}</p>
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full text-mute hover:bg-cloud" aria-label={m.close}><X size={18} /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
          <Field label={m.company} value={a.company} onChange={put('company')} />
          <Field label={m.role} value={a.role} onChange={put('role')} />
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">{m.statusLabel}</span>
            <div className="flex flex-wrap gap-1.5">
              {STATUSES.map((s) => (
                <button key={s} type="button" onClick={() => put('status')(s)} className={cn('rounded-full px-3.5 py-1.5 text-[13px] font-bold transition-colors', a.status === s ? COLS[s].on : 'bg-cloud text-ink-2 hover:bg-line')}>
                  {m.status[s]}
                </button>
              ))}
            </div>
          </label>
          <Field label={m.city} value={a.location} onChange={put('location')} />
          <div className="relative">
            <Field label={m.adLink} value={a.url} onChange={put('url')} placeholder="https://" />
            {/^https?:\/\//.test(a.url) && <a href={a.url} target="_blank" rel="noreferrer noopener" className="absolute right-2 top-[30px] grid size-8 place-items-center rounded-lg text-mute hover:bg-cloud hover:text-ink" aria-label={m.openAd}><ExternalLink size={15} /></a>}
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">{m.cvSent}</span>
            <select value={a.resumeId ?? ''} onChange={(e) => put('resumeId')(e.target.value || null)} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
              <option value="">{m.none}</option>
              {resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>
          <Area label={m.notes} value={a.notes} onChange={put('notes')} minRows={4} placeholder={m.notesPlaceholder} />
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4">
          <button type="button" onClick={() => (confirm ? onDelete() : setConfirm(true))} className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-bold', confirm ? 'bg-coral text-white' : 'text-coral-deep hover:bg-coral-soft')}>
            <Trash2 size={15} /> {confirm ? m.confirm : m.delete}
          </button>
          <button type="button" onClick={() => onSave(a)} disabled={!a.company.trim() || !a.role.trim()} className="rounded-full bg-cobalt px-5 py-2.5 text-[14px] font-bold text-white hover:bg-cobalt-deep disabled:opacity-50">{m.save}</button>
        </div>
      </motion.aside>
    </motion.div>
  );
}
