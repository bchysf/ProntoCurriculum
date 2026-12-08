'use client';

import { useState } from 'react';
import { AnimatePresence, Reorder, motion, useDragControls } from 'motion/react';
import { Eye, EyeOff, GripVertical, Languages, Loader2, Minimize2 } from 'lucide-react';
import { TemplateThumb } from '@/components/cv/TemplateThumb';
import { TEMPLATES, getTemplate } from '@/templates/registry';
import { ACCENT_HEX, ACCENT_NAMES, FONTS } from '@/templates/tokens';
import { ACCENTS, CV_LANGS, FONT_PAIRS, LEVELS, type CvLang, type Design, type Level, type ResumeData, type SectionKey } from '@/lib/resume/schema';
import { COUNTRY_CODES, conventionFor, countryName } from '@/lib/resume/conventions';
import { INTL } from '@/lib/i18n';
import { useLocale, useT } from '@/lib/i18n/client';
import { editorMessages, type EditorMessages } from './editorMessages';
import { cn } from '@/lib/cn';

export function DesignPanel({ data, design, setDesign, setLang, setTarget, translate, translating, pages, onFit, fitting }: {
  data: ResumeData; design: Design; setDesign: (patch: Partial<Design>, coalesce?: boolean) => void; setLang: (l: CvLang) => void;
  setTarget: (country: string, level: Level) => void; translate: (to: CvLang) => void; translating: boolean;
  pages: number; onFit: () => void; fitting: boolean;
}) {
  const m = useT(editorMessages);
  const d = m.design;
  const locale = useLocale();
  const t = getTemplate(design.template);
  const country = data.meta.country;
  const conv = conventionFor(country || (data.lang === 'IT' ? 'it' : 'gb'));
  const known = (COUNTRY_CODES as readonly string[]).includes(country);
  const [langTarget, setLangTarget] = useState<CvLang | null>(null);

  // A new template brings its own font, unless the user picked one by hand.
  const pickTemplate = (id: string) => {
    const next = getTemplate(id);
    setDesign({ template: id, ...(design.font === t.defaults.font ? { font: next.defaults.font } : {}) });
  };

  return (
    <div className="space-y-9">
      {pages > 1 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 rounded-2xl bg-saffron-soft p-4">
          <p className="flex-1 font-body text-[14px] leading-snug text-ink-2">{d.tooLong(pages)}</p>
          <button type="button" onClick={onFit} disabled={fitting} className="inline-flex flex-none items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[13px] font-bold text-white disabled:opacity-60">
            <Minimize2 size={14} /> {fitting ? d.fitting : d.fit}
          </button>
        </motion.div>
      )}

      <Group title={d.target}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">{d.country}</span>
            <select value={country} onChange={(e) => setTarget(e.target.value, data.meta.level)} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
              {!country && <option value="">-</option>}
              {COUNTRY_CODES.map((c) => <option key={c} value={c}>{countryName(c, INTL[locale])}</option>)}
              {country && !known && <option value={country}>{countryName(country, INTL[locale])}</option>}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-bold text-ink-2">{d.level}</span>
            <select value={data.meta.level} onChange={(e) => setTarget(country, e.target.value as Level)} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
              {LEVELS.map((l) => <option key={l} value={l}>{m.levels[l]}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-mute">{d.targetHint}</p>
      </Group>

      <Group title={d.template}>
        <div className="grid grid-cols-3 gap-3">
          {TEMPLATES.map((x) => {
            const on = x.id === design.template;
            return (
              <button key={x.id} type="button" onClick={() => pickTemplate(x.id)} className="group text-left" aria-pressed={on}>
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

      <Group title={d.color}>
        <div className="flex flex-wrap gap-2">
          {ACCENTS.map((a) => (
            <button key={a} type="button" onClick={() => setDesign({ accent: a })} aria-label={ACCENT_NAMES[locale][a]} aria-pressed={design.accent === a} className="relative grid size-10 place-items-center">
              {design.accent === a && <motion.span layoutId="dp-accent" className="absolute inset-0 rounded-full ring-2 ring-ink" transition={{ type: 'spring', stiffness: 500, damping: 34 }} />}
              <span className="size-7 rounded-full" style={{ background: ACCENT_HEX[a].main }} />
            </button>
          ))}
        </div>
      </Group>

      <Group title={d.font}>
        <div className="grid grid-cols-3 gap-2">
          {FONT_PAIRS.map((f) => (
            <button key={f} type="button" onClick={() => setDesign({ font: f })} className={cn('rounded-xl border px-2 py-3 text-center transition-colors', design.font === f ? 'border-cobalt bg-cobalt-soft' : 'border-line hover:border-ink/25')}>
              <span className="block text-xl" style={{ fontFamily: FONTS[f].head }}>Aa</span>
              <span className="mt-0.5 block text-[12px] font-bold text-ink-2">{FONTS[f].label}</span>
            </button>
          ))}
        </div>
      </Group>

      <Group title={d.density}>
        <Segmented value={design.density} options={(['airy', 'normal', 'compact'] as const).map((id) => ({ id, label: d.densities[id] }))} onChange={(density) => setDesign({ density })} />
      </Group>

      <Group title={d.size(Math.round(design.fontScale * 100))}>
        <input
          type="range" min={0.8} max={1.2} step={0.025} value={design.fontScale}
          onChange={(e) => setDesign({ fontScale: Number(e.target.value) }, true)}
          className="w-full accent-[var(--color-cobalt)]" aria-label={d.sizeLabel}
        />
      </Group>

      {t.photo && (
        <Group title={d.photo}>
          <Toggle on={design.showPhoto} onChange={(showPhoto) => setDesign({ showPhoto })} label={design.showPhoto ? d.photoShown : d.photoHidden} />
          {!data.personal.photo && design.showPhoto && <p className="mt-2 text-[13px] text-mute">{d.photoMissing}</p>}
          {conv.photo === 'avoid' && design.showPhoto && data.personal.photo && <p className="mt-2 text-[13px] font-medium text-saffron-deep">{d.photoAvoid}</p>}
        </Group>
      )}

      <Group title={d.lang}>
        <select value={data.lang} onChange={(e) => { setLang(e.target.value as CvLang); setLangTarget(null); }} disabled={translating} className="h-11 w-full rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
          {CV_LANGS.map((l) => <option key={l} value={l}>{m.langNames[l]}</option>)}
        </select>
        <p className="mt-1.5 text-[13px] text-mute">{d.langHint}</p>
        <TranslateBox m={m} current={data.lang} target={langTarget} setTarget={setLangTarget} translate={translate} translating={translating} />
      </Group>

      <Group title={d.order}>
        <Reorder.Group axis="y" values={design.sectionOrder} onReorder={(sectionOrder) => setDesign({ sectionOrder })} className="space-y-1.5">
          {design.sectionOrder.map((k) => (
            <SectionRow key={k} k={k} m={m} hidden={design.hidden.includes(k)} onToggle={() => setDesign({ hidden: design.hidden.includes(k) ? design.hidden.filter((h) => h !== k) : [...design.hidden, k] })} />
          ))}
        </Reorder.Group>
      </Group>
    </div>
  );
}

/** Translating the text is a separate, confirmed action: switching the CV
 *  language alone only changes the headings. */
function TranslateBox({ m, current, target, setTarget, translate, translating }: {
  m: EditorMessages; current: CvLang; target: CvLang | null; setTarget: (l: CvLang | null) => void; translate: (to: CvLang) => void; translating: boolean;
}) {
  const d = m.design;
  return (
    <div className="mt-3">
      <AnimatePresence mode="wait" initial={false}>
        {target ? (
          <motion.div key="confirm" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="rounded-2xl bg-violet-soft p-4">
            <p className="font-body text-[13.5px] leading-relaxed text-ink-2">{d.translateConfirm}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => translate(target)} disabled={translating} className="inline-flex items-center gap-1.5 rounded-full bg-violet px-4 py-2 text-[13px] font-bold text-white hover:bg-violet-deep disabled:opacity-60">
                {translating ? <Loader2 size={14} className="animate-spin" /> : <Languages size={14} />} {translating ? d.translating : d.translateGo}
              </button>
              <button type="button" onClick={() => setTarget(null)} disabled={translating} className="rounded-full px-3 py-2 text-[13px] font-bold text-ink-2 hover:bg-white">{d.cancel}</button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap gap-1.5">
            {CV_LANGS.filter((l) => l !== current).map((l) => (
              <button key={l} type="button" onClick={() => setTarget(l)} className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[12.5px] font-bold text-ink-2 hover:border-violet hover:text-violet-deep">
                <Languages size={13} /> {d.translate(m.langTo[l])}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SectionRow({ k, m, hidden, onToggle }: { k: SectionKey; m: EditorMessages; hidden: boolean; onToggle: () => void }) {
  const drag = useDragControls();
  return (
    <Reorder.Item value={k} dragListener={false} dragControls={drag} className="flex items-center gap-2 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-2" whileDrag={{ scale: 1.03, boxShadow: '0 16px 32px -12px rgb(15 18 34 / 0.25)' }}>
      <button type="button" onPointerDown={(e) => drag.start(e)} className="grid size-8 cursor-grab touch-none place-items-center rounded-lg text-mute hover:bg-cloud" aria-label={m.design.drag}><GripVertical size={15} /></button>
      <span className={cn('flex-1 text-[14px] font-bold', hidden && 'text-mute line-through')}>{m.sectionNames[k]}</span>
      <button type="button" onClick={onToggle} className="grid size-8 place-items-center rounded-lg text-mute hover:bg-cloud hover:text-ink" aria-label={hidden ? m.design.show : m.design.hide}>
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
