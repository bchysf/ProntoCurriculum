'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, Loader2, MailCheck } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';

type Mode = 'login' | 'signup' | 'reset';

const ERRORS: [RegExp, string][] = [
  [/invalid login credentials/i, 'Email o password non corretti.'],
  [/email not confirmed/i, 'Devi prima confermare l’indirizzo email: controlla la posta.'],
  [/already registered|already exists/i, 'Esiste già un account con questa email. Prova ad accedere.'],
  [/password should be|weak password/i, 'La password deve avere almeno 8 caratteri.'],
  [/rate limit|too many/i, 'Troppi tentativi. Riprova tra qualche minuto.'],
  [/provider is not enabled/i, 'L’accesso con Google non è disponibile al momento. Usa email e password.'],
  [/invalid email|unable to validate email/i, 'Controlla l’indirizzo email.'],
];
const toItalian = (m: string) => ERRORS.find(([r]) => r.test(m))?.[1] ?? 'Qualcosa è andato storto. Riprova.';

const LINK_ERRORS: Record<string, string> = {
  link: 'Il link non è valido o è scaduto. Richiedine uno nuovo.',
};

export function AuthForm({ mode: initialMode, next, error }: { mode: Mode; next: string; error?: string }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<'form' | 'google' | null>(null);
  const [msg, setMsg] = useState<string | null>(error ? LINK_ERRORS[error] ?? null : null);
  const [sent, setSent] = useState<string | null>(null);

  const callback = (n = next) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(n)}`;

  async function google() {
    setBusy('google'); setMsg(null);
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback() } });
    if (error) { setMsg(toItalian(error.message)); setBusy(null); }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy('form'); setMsg(null);
    const sb = supabaseBrowser();
    try {
      if (mode === 'reset') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: callback('/reimposta-password') });
        if (error) throw error;
        setSent('Se esiste un account con questa email, riceverai un link per scegliere una nuova password.');
        return;
      }
      if (mode === 'signup') {
        const [firstName = '', ...rest] = name.trim().split(/\s+/);
        const { data, error } = await sb.auth.signUp({
          email, password,
          options: { emailRedirectTo: callback(next === '/area-personale' ? '/crea-cv' : next), data: { full_name: name.trim(), first_name: firstName, last_name: rest.join(' ') } },
        });
        if (error) throw error;
        if (!data.session) { setSent(`Ti abbiamo inviato un link di conferma a ${email}. Aprilo per attivare l’account.`); return; }
        await fetch('/api/me', { cache: 'no-store' });
        window.location.assign(next === '/area-personale' ? '/crea-cv' : next);
        return;
      }
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await fetch('/api/me', { cache: 'no-store' });
      window.location.assign(next);
    } catch (err) {
      setMsg(toItalian(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(null);
    }
  }

  if (sent) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="rounded-3xl bg-teal-soft p-8">
        <span className="grid size-12 place-items-center rounded-2xl bg-teal text-white"><MailCheck size={22} /></span>
        <p className="mt-5 text-xl font-bold tracking-tight">Controlla la posta</p>
        <p className="mt-2 font-body text-[15px] leading-relaxed text-ink-2">{sent}</p>
        <button className="mt-6 text-[14px] font-bold text-teal-deep underline-offset-4 hover:underline" onClick={() => { setSent(null); setMode('login'); }}>Torna all’accesso</button>
      </motion.div>
    );
  }

  return (
    <div>
      {mode !== 'reset' && (
        <>
          <button
            type="button"
            onClick={google}
            disabled={busy !== null}
            className="flex h-13 w-full items-center justify-center gap-3 rounded-full border border-line bg-white py-3.5 text-[15px] font-bold transition-[border-color,box-shadow,transform] hover:border-ink/25 hover:shadow-card active:scale-[0.98] disabled:opacity-60"
          >
            {busy === 'google' ? <Loader2 size={18} className="animate-spin" /> : <GoogleMark />}
            Continua con Google
          </button>
          <div className="my-7 flex items-center gap-4 text-[13px] text-mute">
            <span className="h-px flex-1 bg-line" />oppure con email<span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form onSubmit={submit} className="space-y-4" noValidate={false}>
        <AnimatePresence initial={false}>
          {mode === 'signup' && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <Field label="Nome e cognome" value={name} onChange={setName} autoComplete="name" required />
            </motion.div>
          )}
        </AnimatePresence>
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required />
        {mode !== 'reset' && (
          <div className="relative">
            <Field
              label="Password" type={show ? 'text' : 'password'} value={password} onChange={setPassword} required minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-[34px] grid size-9 place-items-center rounded-full text-mute hover:bg-cloud hover:text-ink" aria-label={show ? 'Nascondi password' : 'Mostra password'}>
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        )}

        {mode === 'login' && (
          <button type="button" onClick={() => { setMode('reset'); setMsg(null); }} className="text-[14px] font-medium text-cobalt hover:underline">Password dimenticata?</button>
        )}

        <AnimatePresence>
          {msg && (
            <motion.p role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-coral-soft px-4 py-3 text-[14px] font-medium text-coral-deep">
              {msg}
            </motion.p>
          )}
        </AnimatePresence>

        <Button type="submit" size="lg" className="w-full" disabled={busy !== null}>
          {busy === 'form' ? <Loader2 size={18} className="animate-spin" /> : mode === 'login' ? 'Accedi' : mode === 'signup' ? 'Crea l’account' : 'Invia il link'}
        </Button>
      </form>

      <p className="mt-8 text-center text-[14px] text-mute">
        {mode === 'login' && <>Non hai un account? <Link href={`/registrati${q(next)}`} className="font-bold text-ink hover:text-cobalt">Registrati gratis</Link></>}
        {mode === 'signup' && <>Hai già un account? <Link href={`/accedi${q(next)}`} className="font-bold text-ink hover:text-cobalt">Accedi</Link></>}
        {mode === 'reset' && <button onClick={() => setMode('login')} className="font-bold text-ink hover:text-cobalt">Torna all’accesso</button>}
      </p>
      {mode === 'signup' && (
        <p className="mt-6 text-center text-[12px] leading-relaxed text-mute">
          Creando l’account accetti i <Link href="/termini" className="underline">Termini</Link> e confermi di aver letto l’<Link href="/privacy" className="underline">informativa sulla privacy</Link>.
        </p>
      )}
    </div>
  );
}

const q = (next: string) => (next && next !== '/area-personale' ? `?next=${encodeURIComponent(next)}` : '');

function Field({
  label, value, onChange, className, ...rest
}: { label: string; value: string; onChange: (v: string) => void } & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-[13px] font-bold text-ink-2">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-2xl border border-line bg-white px-4 font-body text-[15px] outline-none transition-[border-color,box-shadow] placeholder:text-mute/60 focus:border-cobalt focus:shadow-[0_0_0_4px_rgb(47_69_255/0.12)]"
        {...rest}
      />
    </label>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
