'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Copy, Download, Loader2, Share2, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/editor/fields';
import { api } from '@/lib/client/api';
import { cn } from '@/lib/cn';

const EASE = [0.16, 1, 0.3, 1] as const;

type Profile = { email: string; firstName: string; lastName: string; phone: string; city: string };
type Referral = { code: string; link: string; invited: number; rewarded: number; reward: number };

const card = 'rounded-3xl bg-white p-6 shadow-card sm:p-7';
const rise = (i: number) => ({ initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE, delay: 0.1 + i * 0.07 } });

export function Account({ profile, credits, referral }: { profile: Profile; credits: number; referral: Referral }) {
  return (
    <div className="mx-auto max-w-6xl">
      <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
        Il tuo account
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-3 font-body text-[16px] text-mute">
        Accedi con {profile.email}
      </motion.p>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <motion.div {...rise(0)}><ProfileCard profile={profile} /></motion.div>
        <motion.div {...rise(1)}><CreditsCard credits={credits} /></motion.div>
        <motion.div {...rise(2)} className="lg:col-span-2"><ReferralCard referral={referral} /></motion.div>
        <motion.div {...rise(3)}><DataCard /></motion.div>
        <motion.div {...rise(4)}><DeleteCard /></motion.div>
      </div>
    </div>
  );
}

function ProfileCard({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [v, setV] = useState({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone, city: profile.city });
  const [saved, setSaved] = useState(v);
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const set = (k: keyof typeof v) => (x: string) => { setV((p) => ({ ...p, [k]: x })); if (state !== 'saving') setState('idle'); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('saving'); setError('');
    try {
      const out = await api<Profile>('/api/me', { method: 'PATCH', json: v });
      const next = { firstName: out.firstName, lastName: out.lastName, phone: out.phone, city: out.city };
      setV(next); setSaved(next); setState('done');
      router.refresh(); // sidebar shows the name
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Salvataggio non riuscito.');
      setState('error');
    }
  }

  return (
    <form onSubmit={submit} className={card}>
      <h2 className="text-xl font-bold tracking-[-0.02em]">Dati personali</h2>
      <p className="mt-1 font-body text-[14px] text-mute">Li usiamo per precompilare i nuovi CV. Quelli già creati non cambiano.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Field label="Nome" value={v.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={80} />
        <Field label="Cognome" value={v.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={80} />
        <Field label="Telefono" value={v.phone} onChange={set('phone')} type="tel" autoComplete="tel" maxLength={40} />
        <Field label="Città" value={v.city} onChange={set('city')} autoComplete="address-level2" maxLength={120} />
      </div>
      {state === 'error' && <p className="mt-4 rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{error}</p>}
      <div className="mt-6 flex items-center justify-end gap-3">
        <AnimatePresence>
          {state === 'done' && !dirty && (
            <motion.span initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-teal-deep"><Check size={14} /> Salvato</motion.span>
          )}
        </AnimatePresence>
        <Button type="submit" variant="ink" disabled={!dirty || state === 'saving'}>
          {state === 'saving' && <Loader2 size={15} className="animate-spin" />} Salva modifiche
        </Button>
      </div>
    </form>
  );
}

function CreditsCard({ credits }: { credits: number }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-cobalt p-6 text-white shadow-card sm:p-7">
      <h2 className="text-xl font-bold tracking-[-0.02em]">Crediti</h2>
      <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.7, ease: EASE }} className="mt-5 text-7xl font-black leading-none tracking-[-0.05em] tabular-nums">
        {credits}
      </motion.p>
      <p className="mt-3 max-w-[16rem] font-body text-[14px] leading-relaxed text-white/75">
        {credits === 1 ? 'Un credito disponibile.' : `${credits} crediti disponibili.`} Ogni credito sblocca il download di un CV, in PDF e Word; le modifiche successive allo stesso CV non ne consumano altri.
      </p>
      <Link href="/prezzi" className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-ink transition-colors hover:bg-saffron">Acquista crediti <ArrowRight size={15} /></Link>
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full border-[18px] border-white/10" />
    </div>
  );
}

function ReferralCard({ referral }: { referral: Referral }) {
  const [link, setLink] = useState(referral.link);
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const [canShare, setCanShare] = useState(false);

  // Same ?ref= parameter ReferralCatcher reads on the marketing pages.
  useEffect(() => {
    const site = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, '');
    setLink(`${site}/?ref=${encodeURIComponent(referral.code)}`);
    setCanShare(typeof navigator.share === 'function');
  }, [referral.code]);

  async function copy(what: 'link' | 'code') {
    try {
      await navigator.clipboard.writeText(what === 'link' ? link : referral.code);
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch { /* clipboard blocked */ }
  }
  async function share() {
    try { await navigator.share({ title: 'ProntoCurriculum', text: 'Crea il tuo CV con ProntoCurriculum:', url: link }); } catch { /* dismissed */ }
  }

  return (
    <div className={cn(card, 'grid gap-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]')}>
      <div>
        <span className="grid size-11 place-items-center rounded-xl bg-saffron-soft text-saffron-deep"><UserPlus size={19} /></span>
        <h2 className="mt-5 text-xl font-bold tracking-[-0.02em]">Invita un amico, ricevi {referral.reward} crediti</h2>
        <p className="mt-1 max-w-lg font-body text-[14px] leading-relaxed text-mute">Condividi il tuo link. Quando qualcuno si registra dopo averlo aperto, ricevi {referral.reward} crediti. Il link resta valido 30 giorni dal primo clic.</p>

        {referral.code ? (
          <>
            <div className="mt-6 flex flex-wrap items-stretch gap-2">
              <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line bg-cloud px-3.5 font-body text-[14px] text-ink-2">
                <span className="truncate py-3">{link}</span>
              </div>
              <button type="button" onClick={() => copy('link')} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 text-[13.5px] font-bold text-white transition-colors hover:bg-ink-2">
                {copied === 'link' ? <><Check size={15} /> Copiato</> : <><Copy size={15} /> Copia link</>}
              </button>
              {canShare && (
                <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-xl border border-line px-4 text-[13.5px] font-bold text-ink hover:border-ink/30"><Share2 size={15} /> Condividi</button>
              )}
            </div>
            <p className="mt-3 text-[13px] text-mute">
              Codice: <button type="button" onClick={() => copy('code')} className="font-mono font-bold tracking-wider text-ink underline decoration-line underline-offset-4 hover:decoration-ink">{referral.code}</button>
              {copied === 'code' && <span className="ml-2 font-bold text-teal-deep">copiato</span>}
            </p>
          </>
        ) : (
          <p className="mt-6 rounded-xl bg-cloud px-4 py-3 text-[13.5px] text-mute">Il tuo codice invito non è ancora disponibile. Riprova più tardi.</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 self-end">
        <Stat label="Amici registrati" value={referral.invited} tone="bg-violet-soft text-violet-deep" />
        <Stat label="Crediti ottenuti" value={referral.rewarded * referral.reward} tone="bg-teal-soft text-teal-deep" />
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={cn('rounded-2xl p-5', tone)}>
      <p className="text-4xl font-black tabular-nums tracking-[-0.04em]">{value}</p>
      <p className="mt-1 text-[13px] font-bold opacity-80">{label}</p>
    </div>
  );
}

function DataCard() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/account/export', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 401 ? 'Sessione scaduta. Accedi di nuovo.' : 'Esportazione non riuscita. Riprova tra poco.');
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `prontocurriculum-dati-${new Date().toISOString().slice(0, 10)}.json`;
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Esportazione non riuscita.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn(card, 'h-full')}>
      <h2 className="text-xl font-bold tracking-[-0.02em]">Scarica i tuoi dati</h2>
      <p className="mt-1 font-body text-[14px] leading-relaxed text-mute">Un file JSON con profilo, CV, lettere, candidature e movimenti dei crediti. Puoi conservarlo o importarlo altrove.</p>
      {error && <p className="mt-4 rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{error}</p>}
      <Button variant="outline" onClick={download} disabled={busy} className="mt-6">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Scarica i tuoi dati
      </Button>
    </div>
  );
}

function DeleteCard() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ok = typed.trim() === 'ELIMINA';

  async function remove() {
    if (!ok) return;
    setBusy(true); setError('');
    try {
      await api('/api/account', { method: 'DELETE' });
      window.location.assign('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Eliminazione non riuscita.');
      setBusy(false);
    }
  }

  return (
    <div className={cn(card, 'h-full ring-1 ring-coral/20')}>
      <h2 className="text-xl font-bold tracking-[-0.02em] text-coral-deep">Elimina account</h2>
      <p className="mt-1 font-body text-[14px] leading-relaxed text-mute">Cancella in modo definitivo account, CV, lettere e crediti residui. Non si può annullare.</p>
      <AnimatePresence initial={false} mode="wait">
        {open ? (
          <motion.form key="confirm" onSubmit={(e) => { e.preventDefault(); void remove(); }} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="pt-5">
              <Field label="Per confermare scrivi ELIMINA" value={typed} onChange={setTyped} autoComplete="off" autoCapitalize="characters" spellCheck={false} autoFocus />
              {error && <p className="mt-3 rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{error}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="submit" disabled={!ok || busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-coral px-5 text-[14px] font-bold text-white transition-colors hover:bg-coral-deep disabled:pointer-events-none disabled:opacity-40">
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Elimina definitivamente
                </button>
                <button type="button" onClick={() => { setOpen(false); setTyped(''); setError(''); }} className="h-11 rounded-full px-4 text-[14px] font-bold text-mute hover:bg-cloud hover:text-ink">Annulla</button>
              </div>
            </div>
          </motion.form>
        ) : (
          <motion.div key="cta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" onClick={() => setOpen(true)} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-coral/40 px-5 text-[14px] font-bold text-coral-deep transition-colors hover:bg-coral-soft"><Trash2 size={15} /> Elimina account</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
