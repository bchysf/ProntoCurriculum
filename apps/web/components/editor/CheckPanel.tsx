'use client';

import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, Check, Loader2, Sparkles } from 'lucide-react';
import { getTemplate } from '@/templates/registry';
import type { Design, ResumeData } from '@/lib/resume/schema';
import { api } from '@/lib/client/api';
import { cn } from '@/lib/cn';

type Check = { id: string; ok: boolean; weight: number; title: string; fix: string; section: string };

const bullets = (s: string) => s.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('-'));
const hasNumber = (s: string) => /\d/.test(s);
const WEAK = /\b(responsabile di|mi occupavo|mi sono occupat[oa]|varie attività|ecc\.?|eccetera)\b/i;

export function runChecks(d: ResumeData, design: Design): Check[] {
  const t = getTemplate(design.template);
  const allBullets = d.experience.flatMap((e) => bullets(e.description));
  const withNum = allBullets.filter(hasNumber).length;
  return [
    { id: 'contacts', section: 'personal', weight: 12, ok: Boolean(d.personal.email && d.personal.phone), title: 'Email e telefono', fix: 'Senza un recapito il selezionatore non può chiamarti.' },
    { id: 'title', section: 'personal', weight: 6, ok: d.personal.title.trim().length > 2, title: 'Titolo professionale', fix: 'Scrivi il ruolo che cerchi: è la prima cosa che si legge.' },
    { id: 'summary', section: 'summary', weight: 10, ok: d.summary.trim().length >= 200 && d.summary.trim().length <= 750, title: 'Profilo di 2-4 frasi', fix: d.summary.trim().length > 750 ? 'Il profilo è lungo: tienilo sotto i 750 caratteri.' : 'Un profilo breve aiuta a capire subito chi sei.' },
    { id: 'exp', section: 'experience', weight: 14, ok: d.experience.length > 0, title: 'Almeno un’esperienza', fix: 'Anche tirocini e lavori stagionali contano.' },
    { id: 'dates', section: 'experience', weight: 10, ok: d.experience.length > 0 && d.experience.every((e) => e.from.trim()), title: 'Date per ogni esperienza', fix: 'Le esperienze senza date sembrano nascondere qualcosa.' },
    { id: 'bullets', section: 'experience', weight: 10, ok: d.experience.length > 0 && d.experience.every((e) => bullets(e.description).length >= 2), title: 'Almeno due punti per esperienza', fix: 'Un punto per attività o risultato, iniziando con un verbo.' },
    { id: 'numbers', section: 'experience', weight: 10, ok: allBullets.length > 0 && withNum / allBullets.length >= 0.3, title: 'Risultati con numeri', fix: 'Aggiungi numeri reali dove li hai: clienti, budget, percentuali, persone.' },
    { id: 'weak', section: 'experience', weight: 6, ok: !d.experience.some((e) => WEAK.test(e.description)), title: 'Niente formule vaghe', fix: 'Evita “mi occupavo di” e “varie attività”: di’ cosa hai fatto.' },
    { id: 'edu', section: 'education', weight: 8, ok: d.education.length > 0, title: 'Formazione', fix: 'Aggiungi almeno il titolo di studio più alto.' },
    { id: 'skills', section: 'skills', weight: 8, ok: d.skills.length + d.skillGroups.reduce((n, g) => n + g.skills.length, 0) >= 5, title: 'Almeno cinque competenze', fix: 'Le competenze sono le parole che i software di selezione cercano.' },
    { id: 'langs', section: 'languages', weight: 6, ok: d.languages.length > 0 && d.languages.every((l) => l.level), title: 'Lingue con livello', fix: 'Indica il livello (ad esempio B2) per ogni lingua.' },
    { id: 'ats', section: 'design', weight: 0, ok: t.ats >= 2, title: 'Modello leggibile dai software', fix: 'Per le grandi aziende preferisci Classico, Essenziale o Compatto.' },
  ];
}

export function score(checks: Check[]) {
  const total = checks.reduce((n, c) => n + c.weight, 0);
  return Math.round((checks.filter((c) => c.ok).reduce((n, c) => n + c.weight, 0) / total) * 100);
}

type Finding = { id: string; severity: string; title: string; message: string; fix: string };

export function CheckPanel({ data, design, onJump }: { data: ResumeData; design: Design; onJump: (section: string) => void }) {
  const checks = useMemo(() => runChecks(data, design), [data, design]);
  const s = score(checks);
  const tone = s >= 80 ? 'var(--color-teal)' : s >= 55 ? 'var(--color-saffron)' : 'var(--color-coral)';
  const [ai, setAi] = useState<{ k: 'idle' } | { k: 'busy' } | { k: 'done'; verdict: string; findings: Finding[] } | { k: 'error'; msg: string }>({ k: 'idle' });

  async function review() {
    setAi({ k: 'busy' });
    try {
      const r = await api<{ verdict: string; findings: Finding[] }>('/api/ai/review', { method: 'POST', json: { resume: data, country: 'it', targetRole: data.personal.title, showPhoto: design.showPhoto && Boolean(data.personal.photo) } });
      setAi({ k: 'done', verdict: r.verdict, findings: r.findings });
    } catch (e) { setAi({ k: 'error', msg: e instanceof Error ? e.message : 'Non disponibile ora.' }); }
  }

  return (
    <div>
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 80 80" className="size-24 -rotate-90" aria-hidden>
          <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-cloud)" strokeWidth="8" />
          <motion.circle cx="40" cy="40" r="34" fill="none" stroke={tone} strokeWidth="8" strokeLinecap="round" pathLength={100} strokeDasharray="100 100" initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - s }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
        </svg>
        <div>
          <p className="text-4xl font-black tabular-nums tracking-tight">{s}<span className="text-lg text-mute">/100</span></p>
          <p className="text-[14px] text-mute">{s >= 80 ? 'Pronto da inviare.' : s >= 55 ? 'Buona base, qualche ritocco.' : 'Mancano informazioni importanti.'}</p>
        </div>
      </div>

      <ul className="mt-8 space-y-2">
        {checks.map((c, i) => (
          <motion.li key={c.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}>
            <button type="button" onClick={() => onJump(c.section)} disabled={c.ok} className={cn('flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors', !c.ok && 'hover:bg-cloud')}>
              <span className={cn('mt-0.5 grid size-6 flex-none place-items-center rounded-full', c.ok ? 'bg-teal-soft text-teal-deep' : 'bg-saffron-soft text-saffron-deep')}>
                {c.ok ? <Check size={13} strokeWidth={3} /> : <AlertTriangle size={12} strokeWidth={2.5} />}
              </span>
              <span>
                <span className={cn('block text-[14px] font-bold', c.ok && 'text-mute')}>{c.title}</span>
                {!c.ok && <span className="mt-0.5 block font-body text-[13px] leading-snug text-mute">{c.fix}</span>}
              </span>
            </button>
          </motion.li>
        ))}
      </ul>

      <div className="mt-8 rounded-2xl bg-violet-soft p-5">
        <p className="text-[15px] font-bold text-violet-deep">Revisione da selezionatore</p>
        <p className="mt-1 font-body text-[13px] leading-relaxed text-ink-2">Un controllo più approfondito secondo le abitudini dei selezionatori italiani: tono, ordine, dati sensibili, lunghezza.</p>
        {ai.k !== 'done' && (
          <button type="button" onClick={review} disabled={ai.k === 'busy'} className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet px-4 py-2 text-[13px] font-bold text-white hover:bg-violet-deep disabled:opacity-60">
            {ai.k === 'busy' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {ai.k === 'busy' ? 'Analisi in corso' : 'Avvia la revisione'}
          </button>
        )}
        {ai.k === 'error' && <p className="mt-3 text-[13px] font-medium text-coral-deep">{ai.msg}</p>}
        {ai.k === 'done' && (
          <div className="mt-4 space-y-3">
            <p className="font-body text-[14px] font-medium text-ink">{ai.verdict}</p>
            {ai.findings.map((f) => (
              <div key={f.id} className="rounded-xl bg-white p-3.5">
                <p className="text-[14px] font-bold">{f.title}</p>
                <p className="mt-1 font-body text-[13px] leading-relaxed text-ink-2">{f.message}</p>
                {f.fix && <p className="mt-1.5 font-body text-[13px] leading-relaxed text-teal-deep">{f.fix}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
