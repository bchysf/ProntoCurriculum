'use client';

import { Reorder, motion, useDragControls } from 'motion/react';
import { Eye, EyeOff, GripVertical, Minimize2 } from 'lucide-react';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { TEMPLATES, getTemplate } from '@/templates/registry';
import { ACCENT_HEX, FONTS } from '@/templates/tokens';
import { ACCENTS, CV_LANGS, FONT_PAIRS, type CvLang, type Design, type ResumeData, type SectionKey } from '@/lib/resume/schema';
import { cn } from '@/lib/cn';

const SECTION_NAMES: Record<SectionKey, string> = {
  summary: 'Profilo', experience: 'Esperienza', education: 'Formazione', skills: 'Competenze',
  languages: 'Lingue', certifications: 'Certificazioni', custom: 'Altre sezioni',
};
const LANG_NAMES: Record<CvLang, string> = { IT: 'Italiano', EN: 'Inglese', FR: 'Francese', DE: 'Tedesco', ES: 'Spagnolo', PT: 'Portoghese' };
const DENSITY: { id: Design['density']; label: string }[] = [
  { id: 'airy', label: 'Ampia' }, { id: 'normal', label: 'Normale' }, { id: 'compact', label: 'Compatta' },
];

export function DesignPanel({ data, design, setDesign, setLang, pages, onFit, fitting }: {
  data: ResumeData; design: Design; setDesign: (patch: Partial<Design>, coalesce?: boolean) => void; setLang: (l: CvLang) => void;
  pages: number; onFit: () => void; fitting: boolean;
}) {
  const t = getTemplate(design.template);
  return (
    <div className="space-y-9">
      {pages > 1 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 rounded-2xl bg-saffron-soft p-4">
          <p className="flex-1 font-body text-[14px] leading-snug text-ink-2">Il CV occupa <b>{pages} pagine</b>. Vuoi provare a farlo stare in una?</p>
          <button type="button" onClick={onFit} disabled={fitting} className="inline-flex flex-none items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[13px] font-bold text-white disabled:opacity-60">
            <Minimize2 size={14} /> {fitting ? 'Adatto...' : 'Adatta a una pagina'}
          </button>
        </motion.div>
      )}

      <Group title="Modello">
        <div className="grid grid-cols-3 gap-3">
          {TEMPLATES.map((x) => {
            const on = x.id === design.template;
            return (
              <button key={x.id} type="button" onClick={() => setDesign({ template: x.id })} className="group text-left" aria-pressed={on}>
                <div className={cn('relative rounded-xl p-1.5 transition-colors', on ? 'bg-cobalt-soft' : 'hover:bg-cloud')}>
                  {on && <motion.span layoutId="dp-tpl" className="absolute inset-0 rounded-xl ring-2 ring-cobalt" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
                  <div className="shadow-paper"><TemplateThumb id={x.id} accent={design.accent} data={data} /></div>
                </div>
                <span className={cn('mt-1.5 block text-center text-[12.5px] font-bold', on ? 'text-cobalt-deep' : 'text-ink-2')}>{x.name}</span>
              </button>
            );
          })}
        </div>
      </Group>

      <Group title="Colore">
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((a) => (
            <button key={a} type="button" onClick={() => setDesign({ accent: a })} aria-label={ACCENT_HEX[a].label} aria-pressed={design.accent === a} className="relative grid size-10 place-items-center">
              {design.accent === a && <motion.span layoutId="dp-accent" className="absolute inset-0 rounded-full ring-2 ring-ink" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
              <span className="size-7 rounded-full" style={{ background: ACCENT_HEX[a].main }} />
            </button>
          ))}
        </div>
      </Group>

      <Group title="Carattere">
        <div className="grid grid-cols-3 gap-2">
          {FONT_PAIRS.map((f) => (
            <button key={f} type="button" onClick={() => setDesign({ font: f })} className={cn('rounded-xl border px-2 py-3 text-center transition-colors', design.font === f ? 'border-cobalt bg-cobalt-soft' : 'border-line hover:border-ink/25')}>
              <span className="block text-xl" style={{ fontFamily: FONTS[f].head }}>Aa</span>
              <span className="mt-0.5 block text-[12px] font-bold text-ink-2">{FONTS[f].label}</span>
            </button>
          ))}
        </div>
      </Group>

      <Group title="Spaziatura">
        <Segmented value={design.density} options={DENSITY} onChange={(density) => setDesign({ density })} />
      </Group>

      <Group title={`Dimensione del testo: ${Math.round(design.fontScale * 100)}%`}>
        <input
          type="range" min={0.8} max={1.2} step={0.025} value={design.fontScale}
          onChange={(e) => setDesign({ fontScale: Number(e.target.value) }, true)}
          className="w-full accent-[var(--color-cobalt)]" aria-label="Dimensione del testo"
        />
      </Group>

      {t.photo && (
        <Group title="Foto">
          <Toggle on={design.showPhoto} onChange={(showPhoto) => setDesign({ showPhoto })} label={design.showPhoto ? 'Mostra la foto' : 'Foto nascosta'} />
          {!data.personal.photo && design.showPhoto && <p className="mt-2 text-[13px] text-mute">Aggiungi la foto in Dati personali.</p>}
        </Group>
      )}

      <Group title="Lingua del CV">
        <select value={data.lang} onChange={(e) => setLang(e.target.value as CvLang)} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
          {CV_LANGS.map((l) => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}
        </select>
        <p className="mt-1.5 text-[13px] text-mute">Cambia i titoli delle sezioni. Il testo che scrivi resta com’è.</p>
      </Group>

      <Group title="Ordine delle sezioni">
        <Reorder.Group axis="y" values={design.sectionOrder} onReorder={(sectionOrder) => setDesign({ sectionOrder })} className="space-y-1.5">
          {design.sectionOrder.map((k) => (
            <SectionRow key={k} k={k} hidden={design.hidden.includes(k)} onToggle={() => setDesign({ hidden: design.hidden.includes(k) ? design.hidden.filter((h) => h !== k) : [...design.hidden, k] })} />
          ))}
        </Reorder.Group>
      </Group>
    </div>
  );
}

function SectionRow({ k, hidden, onToggle }: { k: SectionKey; hidden: boolean; onToggle: () => void }) {
  const drag = useDragControls();
  return (
    <Reorder.Item value={k} dragListener={false} dragControls={drag} className="flex items-center gap-2 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-2" whileDrag={{ scale: 1.03, boxShadow: '0 16px 32px -12px rgb(15 18 34 / 0.25)' }}>
      <button type="button" onPointerDown={(e) => drag.start(e)} className="grid size-8 cursor-grab touch-none place-items-center rounded-lg text-mute hover:bg-cloud" aria-label="Trascina"><GripVertical size={15} /></button>
      <span className={cn('flex-1 text-[14px] font-bold', hidden && 'text-mute line-through')}>{SECTION_NAMES[k]}</span>
      <button type="button" onClick={onToggle} className="grid size-8 place-items-center rounded-lg text-mute hover:bg-cloud hover:text-ink" aria-label={hidden ? 'Mostra sezione' : 'Nascondi sezione'}>
        {hidden ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </Reorder.Item>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 text-[13px] font-bold text-ink-2">{title}</h3>
      {children}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-cloud p-1">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} className={cn('relative flex-1 rounded-full py-2 text-[13px] font-bold', value === o.id ? 'text-ink' : 'text-mute hover:text-ink')}>
          {value === o.id && <motion.span layoutId={`seg-${options.map((x) => x.id).join('')}`} className="absolute inset-0 rounded-full bg-white shadow-card" transition={{ type: 'spring', stiffness: 450, damping: 34 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex items-center gap-3">
      <span className={cn('flex h-7 w-12 items-center rounded-full p-1 transition-colors', on ? 'bg-teal' : 'bg-line')}>
        <motion.span layout className={cn('size-5 rounded-full bg-white shadow', on && 'ml-auto')} transition={{ type: 'spring', stiffness: 600, damping: 34 }} />
      </span>
      <span className="text-[14px] font-bold text-ink-2">{label}</span>
    </button>
  );
}
