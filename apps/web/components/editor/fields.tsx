'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Loader2, RotateCcw, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n/client';
import { formsMessages } from './messages';

const input =
  'w-full rounded-xl border border-line bg-white px-3.5 font-body text-[15px] text-ink outline-none transition-[border-color,box-shadow] ' +
  'placeholder:text-mute/55 focus:border-cobalt focus:shadow-[0_0_0_4px_rgb(47_69_255/0.1)]';

export function Field({
  label, value, onChange, className, hint, ...rest
}: { label: string; value: string; onChange: (v: string) => void; hint?: string } & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className={cn(input, 'h-11')} {...rest} />
      {hint && <span className="mt-1 block text-[12px] text-mute">{hint}</span>}
    </label>
  );
}

/** Textarea that grows with its content. */
export function Area({
  label, value, onChange, className, minRows = 3, action, hint, ...rest
}: { label: string; value: string; onChange: (v: string) => void; minRows?: number; action?: React.ReactNode; hint?: string } & Omit<React.ComponentProps<'textarea'>, 'value' | 'onChange'>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return (
    <div className={className}>
      <div className="mb-1.5 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <label htmlFor={rest.id} className="text-[12.5px] font-bold text-ink-2">{label}</label>
        {action}
      </div>
      <textarea ref={ref} value={value} rows={minRows} onChange={(e) => onChange(e.target.value)} className={cn(input, 'resize-none py-3 leading-relaxed')} {...rest} />
      {hint && <span className="mt-1 block text-[12px] text-mute">{hint}</span>}
    </div>
  );
}

/** Month/year range bound to the item's `current` flag. Flags an end date
 *  that comes before the start. */
export function DateRange({ from, to, current, onChange }: {
  from: string; to: string; current: boolean; onChange: (patch: { from?: string; to?: string; current?: boolean }) => void;
}) {
  const m = useT(formsMessages).dates;
  const a = monthIndex(from);
  const b = monthIndex(to);
  const wrong = !current && a !== null && b !== null && b < a;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label={m.from} value={from} onChange={(v) => onChange({ from: fmtMonth(v) })} placeholder={m.placeholder} inputMode="numeric" />
      <div>
        <Field label={m.to} value={current ? '' : to} onChange={(v) => onChange({ to: fmtMonth(v) })} placeholder={current ? m.current : m.placeholder} disabled={current} inputMode="numeric" aria-invalid={wrong || undefined} />
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-[13px] font-medium text-ink-2">
          <input type="checkbox" checked={current} onChange={(e) => onChange(e.target.checked ? { current: true, to: '' } : { current: false })} className="size-4 accent-[var(--color-cobalt)]" />
          {m.current}
        </label>
      </div>
      {wrong && <p className="col-span-2 -mt-1 text-[12.5px] font-medium text-coral-deep">{m.order}</p>}
    </div>
  );
}

/** "03/2021" -> 2021*12+3, "2019" -> 2019*12+1; null when there is no year. */
function monthIndex(v: string) {
  const y = /(19|20)\d{2}/.exec(v);
  if (!y) return null;
  const mm = /^(\d{1,2})[/.-]/.exec(v.trim());
  const month = mm ? Math.min(12, Math.max(1, parseInt(mm[1], 10))) : 1;
  return parseInt(y[0], 10) * 12 + month;
}

/** Auto-inserts the slash: "032021" -> "03/2021". Leaves free text (e.g. "2019") alone. */
function fmtMonth(v: string) {
  const d = v.replace(/[^\d]/g, '');
  if (/^\d{3,6}$/.test(d) && !/^(19|20)\d{2}$/.test(d) && v.length > 2 && !v.includes('/')) return `${d.slice(0, 2)}/${d.slice(2, 6)}`;
  return v.slice(0, 20);
}

/** Small "Migliora" button + inline proposal (accept / discard). */
export function AiAssist({ run, onAccept, label, disabled }: {
  run: () => Promise<string>; onAccept: (text: string) => void; label?: string; disabled?: boolean;
}) {
  const m = useT(formsMessages).ai;
  const [state, setState] = useState<{ k: 'idle' } | { k: 'busy' } | { k: 'ready'; text: string } | { k: 'error'; msg: string }>({ k: 'idle' });
  async function go() {
    setState({ k: 'busy' });
    try { setState({ k: 'ready', text: await run() }); }
    catch (e) { setState({ k: 'error', msg: e instanceof Error ? e.message : m.unavailable }); }
  }
  return (
    <div className="contents">
      <button type="button" onClick={go} disabled={disabled || state.k === 'busy'} className="inline-flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1 text-[12.5px] font-bold text-violet-deep transition-colors hover:bg-[#e2dbff] disabled:opacity-50">
        {state.k === 'busy' ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} {label ?? m.improve}
      </button>
      <AnimatePresence>
        {(state.k === 'ready' || state.k === 'error') && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="w-full basis-full overflow-hidden"
          >
            {state.k === 'error' ? (
              <p className="mt-2 rounded-xl bg-coral-soft px-3.5 py-2.5 text-[13px] font-medium text-coral-deep">{state.msg}</p>
            ) : (
              <div className="mt-2 rounded-2xl border border-violet/25 bg-violet-soft/50 p-4">
                <p className="text-[12px] font-bold text-violet-deep">{m.proposal}</p>
                <p className="mt-2 whitespace-pre-line font-body text-[14px] leading-relaxed text-ink">{state.text}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => { onAccept(state.text); setState({ k: 'idle' }); }} className="inline-flex items-center gap-1.5 rounded-full bg-violet px-3.5 py-1.5 text-[13px] font-bold text-white hover:bg-violet-deep"><Check size={14} /> {m.use}</button>
                  <button type="button" onClick={go} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold text-ink-2 hover:bg-white"><RotateCcw size={13} /> {m.another}</button>
                  <button type="button" onClick={() => setState({ k: 'idle' })} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold text-mute hover:bg-white"><X size={13} /> {m.discard}</button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const SKILL_MIME = 'application/x-pc-skill';

/** Chip input: Enter or comma adds, Backspace on empty removes the last.
 *  With `group`, chips can be dragged into another Chips with a group, which
 *  receives them through onReceive. */
export function Chips({ label, values, onChange, placeholder, suggestions = [], group, onReceive, dropHint }: {
  label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[];
  group?: string; onReceive?: (skill: string, from: string) => void; dropHint?: string;
}) {
  const [over, setOver] = useState(false);
  const m = useT(formsMessages).chips;
  const [draft, setDraft] = useState('');
  const add = (raw: string) => {
    const parts = raw.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
    const have = new Set(values.map((v) => v.toLowerCase()));
    const fresh = parts.filter((p) => !have.has(p.toLowerCase()));
    if (fresh.length) onChange([...values, ...fresh]);
    setDraft('');
  };
  return (
    <div>
      <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">{label}</span>
      <div
        onDragOver={group ? (e) => { if (e.dataTransfer.types.includes(SKILL_MIME)) { e.preventDefault(); setOver(true); } } : undefined}
        onDragLeave={group ? () => setOver(false) : undefined}
        onDrop={group ? (e) => {
          setOver(false);
          const raw = e.dataTransfer.getData(SKILL_MIME);
          if (!raw) return;
          e.preventDefault();
          const { skill, from } = JSON.parse(raw) as { skill: string; from: string };
          if (from !== group) onReceive?.(skill, from);
        } : undefined}
        title={group ? dropHint : undefined}
        className={cn('flex flex-wrap gap-1.5 rounded-xl border bg-white p-2 transition-[border-color,box-shadow,background-color] focus-within:border-cobalt focus-within:shadow-[0_0_0_4px_rgb(47_69_255/0.1)]', over ? 'border-cobalt bg-cobalt-soft/40' : 'border-line')}
      >
        <AnimatePresence initial={false}>
          {values.map((v) => (
            <motion.span key={v} layout initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} className="inline-flex items-center gap-1 rounded-full bg-cobalt-soft py-1 pl-3 pr-1.5 text-[13px] font-bold text-cobalt-deep">
              <span
                draggable={Boolean(group)}
                onDragStart={group ? (e) => { e.dataTransfer.setData(SKILL_MIME, JSON.stringify({ skill: v, from: group })); e.dataTransfer.effectAllowed = 'move'; } : undefined}
                className={group ? 'cursor-grab active:cursor-grabbing' : undefined}
              >{v}</span>
              <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="grid size-5 place-items-center rounded-full hover:bg-white/70" aria-label={m.remove(v)}><X size={12} /></button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          value={draft}
          onChange={(e) => (/[,;]/.test(e.target.value) ? add(e.target.value) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); add(draft); }
            else if (e.key === 'Backspace' && !draft && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => draft && add(draft)}
          placeholder={values.length ? '' : placeholder ?? m.placeholder}
          className="min-w-[8rem] flex-1 bg-transparent px-1.5 py-1 font-body text-[14px] outline-none placeholder:text-mute/55"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase())).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-dashed border-violet/50 px-2.5 py-1 text-[12.5px] font-bold text-violet-deep hover:bg-violet-soft">+ {s}</button>
          ))}
        </div>
      )}
    </div>
  );
}
