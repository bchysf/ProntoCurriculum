'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react';
import { ArrowLeft, Check, Copy, GripVertical, Loader2, Plus, Trash2, X } from 'lucide-react';
import { Area, Field } from '@/components/editor/fields';
import { api } from '@/lib/client/api';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

export type Sender = { name: string; title: string; email: string; phone: string; city: string; linkedin: string };
type Content = { recipient: string; opening: string; body: string[]; closing: string; signOff: string };
type State = { company: string; role: string; content: Content };
type Save = 'idle' | 'saving' | 'saved' | 'error';

// Paragraphs need stable keys for Reorder; ids live only on the client.
type Para = { key: string; text: string };
let seq = 0;
const para = (text: string): Para => ({ key: `p${++seq}`, text });

export function letterText(s: State, sender: Sender, date: string) {
  const head = [sender.name, sender.title, [sender.city, sender.phone, sender.email].filter(Boolean).join(' | ')].filter(Boolean).join('\n');
  const to = [s.company].filter(Boolean).join('\n');
  const subject = s.role ? `Oggetto: candidatura per la posizione di ${s.role}` : '';
  const c = s.content;
  return [head, to, [sender.city, date].filter(Boolean).join(', '), subject, c.recipient, c.opening, ...c.body, c.closing, c.signOff]
    .map((x) => x.trim()).filter(Boolean).join('\n\n');
}

export function LetterEditor({ id, initial, createdAt, sender, resumeTitle }: {
  id: string; initial: State; createdAt: string; sender: Sender; resumeTitle: string | null;
}) {
  const router = useRouter();
  const [company, setCompany] = useState(initial.company);
  const [role, setRole] = useState(initial.role);
  const [recipient, setRecipient] = useState(initial.content.recipient);
  const [opening, setOpening] = useState(initial.content.opening);
  const [paras, setParas] = useState<Para[]>(() => (initial.content.body.length ? initial.content.body : ['']).map(para));
  const [closing, setClosing] = useState(initial.content.closing);
  const [signOff, setSignOff] = useState(initial.content.signOff);
  const [save, setSave] = useState<Save>('idle');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const state: State = { company, role, content: { recipient, opening, body: paras.map((p) => p.text), closing, signOff } };
  const payload = JSON.stringify(state);
  const lastSaved = useRef(JSON.stringify(initial));
  const pending = useRef<string | null>(null);

  const flush = useCallback(async (json: string, keepalive = false) => {
    pending.current = null;
    setSave('saving');
    try {
      await api(`/api/cover-letters/${id}`, { method: 'PATCH', json: JSON.parse(json), keepalive });
      lastSaved.current = json;
      setSave('saved');
    } catch {
      setSave('error');
    }
  }, [id]);

  // Debounced autosave.
  useEffect(() => {
    if (payload === lastSaved.current) return;
    pending.current = payload;
    const t = setTimeout(() => flush(payload), 900);
    return () => clearTimeout(t);
  }, [payload, flush]);

  // Leaving the page with unsaved edits: send them with keepalive.
  useEffect(() => {
    const out = () => { if (pending.current) void flush(pending.current, true); };
    window.addEventListener('pagehide', out);
    return () => { window.removeEventListener('pagehide', out); out(); };
  }, [flush]);

  const date = new Date(createdAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

  async function copy() {
    try {
      await navigator.clipboard.writeText(letterText(state, sender, date));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked: nothing to do */ }
  }

  async function remove() {
    setDeleting(true);
    pending.current = null;
    try {
      await api(`/api/cover-letters/${id}`, { method: 'DELETE' });
      router.push('/area-personale/lettere');
      router.refresh();
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
      setSave('error');
    }
  }

  const setPara = (key: string, text: string) => setParas((ps) => ps.map((p) => (p.key === key ? { ...p, text } : p)));

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/area-personale/lettere" className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-mute hover:text-ink"><ArrowLeft size={15} /> Tutte le lettere</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="truncate text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
            {company || 'Lettera'}
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-3 font-body text-[16px] text-mute">
            {role || 'Ruolo non indicato'}{resumeTitle ? ` · dal CV “${resumeTitle}”` : ''}
          </motion.p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SaveState s={save} onRetry={() => flush(payload)} />
          <button type="button" onClick={copy} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[13.5px] font-bold text-white transition-colors hover:bg-ink-2">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={copied ? 'y' : 'n'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="inline-flex items-center gap-2">
                {copied ? <><Check size={15} /> Copiato</> : <><Copy size={15} /> Copia testo</>}
              </motion.span>
            </AnimatePresence>
          </button>
          {confirmDelete ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-coral-soft p-1">
              <button type="button" onClick={remove} disabled={deleting} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-coral px-3 text-[13px] font-bold text-white hover:bg-coral-deep disabled:opacity-60">
                {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Elimina
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className="grid size-8 place-items-center rounded-full text-coral-deep hover:bg-white" aria-label="Annulla"><X size={15} /></button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="grid size-10 place-items-center rounded-full text-mute hover:bg-white hover:text-coral-deep" aria-label="Elimina lettera"><Trash2 size={17} /></button>
          )}
        </div>
      </div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.6, ease: EASE }} className="space-y-5 rounded-3xl bg-white p-6 shadow-card sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Azienda" value={company} onChange={setCompany} maxLength={200} />
            <Field label="Ruolo" value={role} onChange={setRole} maxLength={200} />
          </div>
          <Field label="Saluto iniziale" value={recipient} onChange={setRecipient} placeholder="Gentile team di..." maxLength={2000} />
          <Area label="Apertura" value={opening} onChange={setOpening} minRows={3} maxLength={4000} />

          <div>
            <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">Paragrafi centrali</span>
            <Reorder.Group axis="y" values={paras} onReorder={setParas} className="space-y-3">
              {paras.map((p, i) => (
                <ParaItem key={p.key} p={p} i={i} onChange={(v) => setPara(p.key, v)} onRemove={paras.length > 1 ? () => setParas((ps) => ps.filter((x) => x.key !== p.key)) : undefined} />
              ))}
            </Reorder.Group>
            {paras.length < 6 && (
              <button type="button" onClick={() => setParas((ps) => [...ps, para('')])} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-dashed border-line px-3.5 py-1.5 text-[13px] font-bold text-ink-2 hover:border-ink/30"><Plus size={14} /> Aggiungi paragrafo</button>
            )}
          </div>

          <Area label="Chiusura" value={closing} onChange={setClosing} minRows={2} maxLength={4000} />
          <Area label="Formula di saluto e firma" value={signOff} onChange={setSignOff} minRows={2} maxLength={500} />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.7, ease: EASE }} className="lg:sticky lg:top-6">
          <Paper state={state} sender={sender} date={date} />
        </motion.div>
      </div>
    </div>
  );
}

/** Drag only from the handle, so selecting text in the textarea still works. */
function ParaItem({ p, i, onChange, onRemove }: { p: Para; i: number; onChange: (v: string) => void; onRemove?: () => void }) {
  const controls = useDragControls();
  return (
    <Reorder.Item value={p} dragListener={false} dragControls={controls} className="relative flex gap-2 bg-white" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <button type="button" onPointerDown={(e) => controls.start(e)} className="mt-7 grid size-7 flex-none cursor-grab touch-none place-items-center rounded-lg text-mute hover:bg-cloud hover:text-ink active:cursor-grabbing" aria-label={`Sposta paragrafo ${i + 1}`}><GripVertical size={16} /></button>
      <Area label={`Paragrafo ${i + 1}`} value={p.text} onChange={onChange} minRows={3} maxLength={8000} className="min-w-0 flex-1"
        action={onRemove ? <button type="button" onClick={onRemove} className="text-[12px] font-bold text-mute hover:text-coral-deep">Rimuovi</button> : undefined} />
    </Reorder.Item>
  );
}

function SaveState({ s, onRetry }: { s: Save; onRetry: () => void }) {
  return (
    <AnimatePresence mode="wait">
      <motion.span key={s} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={cn('inline-flex items-center gap-1.5 px-2 text-[12.5px] font-bold', s === 'error' ? 'text-coral-deep' : 'text-mute')}>
        {s === 'saving' && <><Loader2 size={13} className="animate-spin" /> Salvataggio</>}
        {s === 'saved' && <><Check size={13} className="text-teal-deep" /> Salvato</>}
        {s === 'error' && <>Non salvato <button type="button" onClick={onRetry} className="underline underline-offset-2">Riprova</button></>}
      </motion.span>
    </AnimatePresence>
  );
}

/** A4 sheet. Sizes are in container units so the whole page scales with
 *  the column, like a printed letter seen at a smaller zoom. */
function Paper({ state, sender, date }: { state: State; sender: Sender; date: string }) {
  const c = state.content;
  const contacts = [sender.phone, sender.email, sender.linkedin.replace(/^https?:\/\/(www\.)?/, '')].filter(Boolean);
  const pad = '9cqw';
  return (
    <div className="rounded-[6px] bg-white shadow-paper ring-1 ring-black/5 [container-type:inline-size]" style={{ aspectRatio: '210 / 297' }}>
      <div className="flex h-full flex-col overflow-hidden font-body text-ink" style={{ padding: `${pad} ${pad} 7cqw`, fontSize: '2.05cqw', lineHeight: 1.55 }}>
        <div className="flex items-start justify-between gap-[4cqw] border-b border-ink/10" style={{ paddingBottom: '3cqw' }}>
          <div className="min-w-0">
            <p className="font-sans font-bold tracking-[-0.02em]" style={{ fontSize: '4.2cqw', lineHeight: 1.1 }}>{sender.name || 'Il tuo nome'}</p>
            {sender.title && <p className="text-mute" style={{ marginTop: '0.8cqw' }}>{sender.title}</p>}
          </div>
          <div className="text-right text-mute" style={{ fontSize: '1.75cqw' }}>
            {sender.city && <p>{sender.city}</p>}
            {contacts.map((x) => <p key={x} className="truncate">{x}</p>)}
          </div>
        </div>

        <div className="flex items-start justify-between" style={{ marginTop: '5cqw' }}>
          <p className="font-bold">{state.company || 'Azienda'}</p>
          <p className="text-mute">{[sender.city, date].filter(Boolean).join(', ')}</p>
        </div>
        {state.role && <p className="font-bold" style={{ marginTop: '4cqw' }}>Oggetto: candidatura per la posizione di {state.role}</p>}

        <div className="min-h-0 flex-1 space-y-[2.4cqw] overflow-hidden" style={{ marginTop: '4cqw' }}>
          {c.recipient && <p>{c.recipient}</p>}
          {c.opening && <p>{c.opening}</p>}
          {c.body.filter((b) => b.trim()).map((b, i) => <p key={i}>{b}</p>)}
          {c.closing && <p>{c.closing}</p>}
          {c.signOff && <p className="whitespace-pre-line" style={{ marginTop: '4cqw' }}>{c.signOff}</p>}
        </div>
      </div>
    </div>
  );
}
