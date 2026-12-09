'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Copy, Download, Globe2, Loader2, Share2, Trash2, UserPlus, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/editor/fields';
import { api } from '@/lib/client/api';
import { defineMessages, INTL } from '@/lib/i18n';
import { useHref, useLocale, useT } from '@/lib/i18n/client';
import { COUNTRY_CODES, countryName } from '@/lib/resume/conventions';
import { cn } from '@/lib/cn';
import { isUnlimited } from '@/lib/billing/limits';

const messages = defineMessages(
  {
    title: 'Il tuo account',
    signedIn: (email: string) => `Accedi con ${email}`,
    profileTitle: 'I tuoi dati sono nel profilo',
    profileText: 'Nome, contatti, esperienze e competenze stanno nel tuo profilo: ogni nuovo CV parte da lì.',
    openProfile: 'Apri il profilo',
    countryTitle: 'Paese di destinazione',
    countryText: 'Il paese per cui scrivi di solito i CV. Decide lingua, foto e clausola privacy dei nuovi CV; puoi cambiarlo per ogni CV.',
    other: 'Altro',
    saved: 'Salvato',
    saveFailed: 'Salvataggio non riuscito.',
    credits: 'Crediti',
    creditsCount: (n: number) => (n === 1 ? 'Un credito disponibile.' : `${n} crediti disponibili.`),
    unlimited: 'Illimitati',
    unlimitedText: 'Il tuo account scarica tutti i CV senza consumare crediti.',
    creditsText: 'Ogni credito sblocca il download di un CV, in PDF e Word; le modifiche successive allo stesso CV non ne consumano altri.',
    buy: 'Acquista crediti',
    refTitle: (n: number) => `Invita un amico, ricevi ${n} crediti`,
    refText: (n: number) => `Condividi il tuo link. Quando qualcuno si registra dopo averlo aperto, ricevi ${n} crediti. Il link resta valido 30 giorni dal primo clic.`,
    shareText: 'Crea il tuo CV con ProntoCurriculum:',
    copied: 'Copiato',
    copyLink: 'Copia link',
    share: 'Condividi',
    code: 'Codice:',
    codeCopied: 'copiato',
    noCode: 'Il tuo codice invito non è ancora disponibile. Riprova più tardi.',
    invited: 'Amici registrati',
    earned: 'Crediti ottenuti',
    dataTitle: 'Scarica i tuoi dati',
    dataText: 'Un file JSON con profilo, CV, lettere, candidature e movimenti dei crediti. Puoi conservarlo o importarlo altrove.',
    dataExpired: 'Sessione scaduta. Accedi di nuovo.',
    dataFailed: 'Esportazione non riuscita. Riprova tra poco.',
    dataFile: 'prontocurriculum-dati',
    deleteTitle: 'Elimina account',
    deleteText: 'Cancella in modo definitivo account, CV, lettere e crediti residui. Non si può annullare.',
    deleteWord: 'ELIMINA',
    deleteConfirm: 'Per confermare scrivi ELIMINA',
    deleteNow: 'Elimina definitivamente',
    deleteFailed: 'Eliminazione non riuscita.',
    cancel: 'Annulla',
  },
  {
    title: 'Your account',
    signedIn: (email: string) => `Signed in as ${email}`,
    profileTitle: 'Your details live in your profile',
    profileText: 'Name, contact details, roles and skills are kept in your profile: every new CV starts from there.',
    openProfile: 'Open your profile',
    countryTitle: 'Target country',
    countryText: 'The country you usually write CVs for. It sets the language, photo and privacy line of new CVs; you can change it on each CV.',
    other: 'Other',
    saved: 'Saved',
    saveFailed: 'Could not save.',
    credits: 'Credits',
    creditsCount: (n: number) => (n === 1 ? 'One credit available.' : `${n} credits available.`),
    unlimited: 'Unlimited',
    unlimitedText: 'Your account downloads every CV without using credits.',
    creditsText: 'Each credit unlocks the download of one CV, as PDF and Word; later edits to the same CV do not use another.',
    buy: 'Buy credits',
    refTitle: (n: number) => `Invite a friend, get ${n} credits`,
    refText: (n: number) => `Share your link. When someone signs up after opening it, you get ${n} credits. The link stays valid for 30 days from the first click.`,
    shareText: 'Make your CV with ProntoCurriculum:',
    copied: 'Copied',
    copyLink: 'Copy link',
    share: 'Share',
    code: 'Code:',
    codeCopied: 'copied',
    noCode: 'Your invite code is not ready yet. Try again later.',
    invited: 'Friends signed up',
    earned: 'Credits earned',
    dataTitle: 'Download your data',
    dataText: 'A JSON file with your profile, CVs, letters, applications and credit history. Keep it or import it elsewhere.',
    dataExpired: 'Your session has expired. Please sign in again.',
    dataFailed: 'Export failed. Try again shortly.',
    dataFile: 'prontocurriculum-data',
    deleteTitle: 'Delete account',
    deleteText: 'Permanently deletes your account, CVs, letters and remaining credits. This cannot be undone.',
    deleteWord: 'DELETE',
    deleteConfirm: 'To confirm, type DELETE',
    deleteNow: 'Delete permanently',
    deleteFailed: 'Could not delete the account.',
    cancel: 'Cancel',
  },
);
type M = (typeof messages)['it'];

const EASE = [0.16, 1, 0.3, 1] as const;

type Referral = { code: string; link: string; invited: number; rewarded: number; reward: number };

const card = 'rounded-3xl bg-white p-6 shadow-card sm:p-7';
const rise = (i: number) => ({ initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease: EASE, delay: 0.1 + i * 0.07 } });

export function Account({ email, credits, referral, targetCountry }: { email: string; credits: number; referral: Referral; targetCountry: string }) {
  const m = useT(messages);
  return (
    <div className="mx-auto max-w-6xl">
      <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="text-[clamp(2.2rem,4.4vw,3.4rem)] font-bold leading-[1] tracking-[-0.04em]">
        {m.title}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mt-3 font-body text-[16px] text-mute">
        {m.signedIn(email)}
      </motion.p>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <motion.div {...rise(0)} className="grid gap-6"><ProfileLink m={m} /><CountryCard m={m} initial={targetCountry} /></motion.div>
        <motion.div {...rise(1)}><CreditsCard m={m} credits={credits} /></motion.div>
        <motion.div {...rise(2)} className="lg:col-span-2"><ReferralCard m={m} referral={referral} /></motion.div>
        <motion.div {...rise(3)}><DataCard m={m} /></motion.div>
        <motion.div {...rise(4)}><DeleteCard m={m} /></motion.div>
      </div>
    </div>
  );
}

function ProfileLink({ m }: { m: M }) {
  const to = useHref();
  return (
    <Link href={to('profile')} className={cn(card, 'group flex items-start gap-5 transition-shadow hover:shadow-lift')}>
      <span className="grid size-11 flex-none place-items-center rounded-xl bg-violet-soft text-violet-deep"><UserRound size={19} /></span>
      <span className="min-w-0">
        <span className="block text-xl font-bold tracking-[-0.02em]">{m.profileTitle}</span>
        <span className="mt-1 block font-body text-[14px] leading-relaxed text-mute">{m.profileText}</span>
        <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-bold text-cobalt">{m.openProfile} <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></span>
      </span>
    </Link>
  );
}

function CountryCard({ m, initial }: { m: M; initial: string }) {
  const locale = useLocale();
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const known = (COUNTRY_CODES as readonly string[]).includes(value);
  async function pick(code: string) {
    const prev = value;
    setValue(code); setState('saving');
    try { await api('/api/me', { method: 'PATCH', json: { targetCountry: code } }); setState('done'); }
    catch { setValue(prev); setState('error'); }
  }
  return (
    <div className={card}>
      <div className="flex items-start gap-5">
        <span className="grid size-11 flex-none place-items-center rounded-xl bg-teal-soft text-teal-deep"><Globe2 size={19} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold tracking-[-0.02em]">{m.countryTitle}</h2>
          <p className="mt-1 font-body text-[14px] leading-relaxed text-mute">{m.countryText}</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <select value={value} onChange={(e) => void pick(e.target.value)} disabled={state === 'saving'} className="h-11 rounded-xl border border-line bg-white px-3 font-body text-[15px] outline-none focus:border-cobalt">
              {COUNTRY_CODES.map((c) => <option key={c} value={c}>{countryName(c, INTL[locale])}</option>)}
              {!known && <option value={value}>{value ? countryName(value, INTL[locale]) : m.other}</option>}
            </select>
            <AnimatePresence mode="wait">
              {state === 'saving' && <motion.span key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Loader2 size={16} className="animate-spin text-mute" /></motion.span>}
              {state === 'done' && <motion.span key="d" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1.5 text-[13px] font-bold text-teal-deep"><Check size={14} /> {m.saved}</motion.span>}
              {state === 'error' && <motion.span key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13px] font-medium text-coral-deep">{m.saveFailed}</motion.span>}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function CreditsCard({ m, credits }: { m: M; credits: number }) {
  const to = useHref();
  return (
    <div className="relative overflow-hidden rounded-3xl bg-cobalt p-6 text-white shadow-card sm:p-7">
      <h2 className="text-xl font-bold tracking-[-0.02em]">{m.credits}</h2>
      <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.7, ease: EASE }} className={cn('mt-5 font-black leading-none tracking-[-0.05em] tabular-nums', isUnlimited(credits) ? 'text-5xl' : 'text-7xl')}>
        {isUnlimited(credits) ? m.unlimited : credits}
      </motion.p>
      <p className="mt-3 max-w-[16rem] font-body text-[14px] leading-relaxed text-white/75">
        {isUnlimited(credits) ? m.unlimitedText : `${m.creditsCount(credits)} ${m.creditsText}`}
      </p>
      <Link href={to('pricing')} className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-bold text-ink transition-colors hover:bg-saffron">{m.buy} <ArrowRight size={15} /></Link>
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full border-[18px] border-white/10" />
    </div>
  );
}

function ReferralCard({ m, referral }: { m: M; referral: Referral }) {
  const to = useHref();
  const home = to('home');
  const [link, setLink] = useState(referral.link);
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);
  const [canShare, setCanShare] = useState(false);

  // Same ?ref= parameter ReferralCatcher reads on the marketing pages.
  useEffect(() => {
    const site = (process.env.NEXT_PUBLIC_SITE_URL || window.location.origin).replace(/\/$/, '');
    setLink(`${site}${home === '/' ? '/' : home}?ref=${encodeURIComponent(referral.code)}`);
    setCanShare(typeof navigator.share === 'function');
  }, [referral.code, home]);

  async function copy(what: 'link' | 'code') {
    try {
      await navigator.clipboard.writeText(what === 'link' ? link : referral.code);
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch { /* clipboard blocked */ }
  }
  async function share() {
    try { await navigator.share({ title: 'ProntoCurriculum', text: m.shareText, url: link }); } catch { /* dismissed */ }
  }

  return (
    <div className={cn(card, 'grid gap-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]')}>
      <div>
        <span className="grid size-11 place-items-center rounded-xl bg-saffron-soft text-saffron-deep"><UserPlus size={19} /></span>
        <h2 className="mt-5 text-xl font-bold tracking-[-0.02em]">{m.refTitle(referral.reward)}</h2>
        <p className="mt-1 max-w-lg font-body text-[14px] leading-relaxed text-mute">{m.refText(referral.reward)}</p>

        {referral.code ? (
          <>
            <div className="mt-6 flex flex-wrap items-stretch gap-2">
              <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line bg-cloud px-3.5 font-body text-[14px] text-ink-2">
                <span className="truncate py-3">{link}</span>
              </div>
              <button type="button" onClick={() => copy('link')} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 text-[13.5px] font-bold text-white transition-colors hover:bg-ink-2">
                {copied === 'link' ? <><Check size={15} /> {m.copied}</> : <><Copy size={15} /> {m.copyLink}</>}
              </button>
              {canShare && (
                <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-xl border border-line px-4 text-[13.5px] font-bold text-ink hover:border-ink/30"><Share2 size={15} /> {m.share}</button>
              )}
            </div>
            <p className="mt-3 text-[13px] text-mute">
              {m.code} <button type="button" onClick={() => copy('code')} className="font-mono font-bold tracking-wider text-ink underline decoration-line underline-offset-4 hover:decoration-ink">{referral.code}</button>
              {copied === 'code' && <span className="ml-2 font-bold text-teal-deep">{m.codeCopied}</span>}
            </p>
          </>
        ) : (
          <p className="mt-6 rounded-xl bg-cloud px-4 py-3 text-[13.5px] text-mute">{m.noCode}</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 self-end">
        <Stat label={m.invited} value={referral.invited} tone="bg-violet-soft text-violet-deep" />
        <Stat label={m.earned} value={referral.rewarded * referral.reward} tone="bg-teal-soft text-teal-deep" />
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

function DataCard({ m }: { m: M }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/account/export', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status === 401 ? m.dataExpired : m.dataFailed);
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `${m.dataFile}-${new Date().toISOString().slice(0, 10)}.json`;
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : m.dataFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn(card, 'h-full')}>
      <h2 className="text-xl font-bold tracking-[-0.02em]">{m.dataTitle}</h2>
      <p className="mt-1 font-body text-[14px] leading-relaxed text-mute">{m.dataText}</p>
      {error && <p className="mt-4 rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{error}</p>}
      <Button variant="outline" onClick={download} disabled={busy} className="mt-6">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {m.dataTitle}
      </Button>
    </div>
  );
}

function DeleteCard({ m }: { m: M }) {
  const to = useHref();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ok = typed.trim().toUpperCase() === m.deleteWord;

  async function remove() {
    if (!ok) return;
    setBusy(true); setError('');
    try {
      await api('/api/account', { method: 'DELETE' });
      window.location.assign(to('home'));
    } catch (e) {
      setError(e instanceof Error ? e.message : m.deleteFailed);
      setBusy(false);
    }
  }

  return (
    <div className={cn(card, 'h-full ring-1 ring-coral/20')}>
      <h2 className="text-xl font-bold tracking-[-0.02em] text-coral-deep">{m.deleteTitle}</h2>
      <p className="mt-1 font-body text-[14px] leading-relaxed text-mute">{m.deleteText}</p>
      <AnimatePresence initial={false} mode="wait">
        {open ? (
          <motion.form key="confirm" onSubmit={(e) => { e.preventDefault(); void remove(); }} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="pt-5">
              <Field label={m.deleteConfirm} value={typed} onChange={setTyped} autoComplete="off" autoCapitalize="characters" spellCheck={false} autoFocus />
              {error && <p className="mt-3 rounded-xl bg-coral-soft px-4 py-3 text-[13.5px] font-medium text-coral-deep">{error}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="submit" disabled={!ok || busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-coral px-5 text-[14px] font-bold text-white transition-colors hover:bg-coral-deep disabled:pointer-events-none disabled:opacity-40">
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} {m.deleteNow}
                </button>
                <button type="button" onClick={() => { setOpen(false); setTyped(''); setError(''); }} className="h-11 rounded-full px-4 text-[14px] font-bold text-mute hover:bg-cloud hover:text-ink">{m.cancel}</button>
              </div>
            </div>
          </motion.form>
        ) : (
          <motion.div key="cta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" onClick={() => setOpen(true)} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-coral/40 px-5 text-[14px] font-bold text-coral-deep transition-colors hover:bg-coral-soft"><Trash2 size={15} /> {m.deleteTitle}</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
