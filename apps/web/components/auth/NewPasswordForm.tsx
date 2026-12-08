'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { useHref, useT } from '@/lib/i18n/client';
import { authMessages } from './messages';

export function NewPasswordForm() {
  const t = useT(authMessages);
  const to = useHref();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg(t.errors.weakPassword); return; }
    setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().auth.updateUser({ password });
    setBusy(false);
    if (error) { setMsg(/session/i.test(error.message) ? t.errors.linkExpired : t.errors.saveFailed); return; }
    window.location.assign(to('dashboard'));
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-bold text-ink-2">{t.newPassword}</span>
        <input
          type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
          className="h-12 w-full rounded-2xl border border-line bg-white px-4 font-body text-[15px] outline-none transition-[border-color,box-shadow] focus:border-cobalt focus:shadow-[0_0_0_4px_rgb(47_69_255/0.12)]"
        />
      </label>
      {msg && <p role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-[14px] font-medium text-coral-deep">{msg}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 size={18} className="animate-spin" /> : t.saveContinue}</Button>
    </form>
  );
}
