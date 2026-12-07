'use client';

import { useEffect } from 'react';

/** Remembers ?ref=CODE for 30 days so a later sign-up credits the friend. */
export function ReferralCatcher() {
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref && /^[A-Z0-9]{4,12}$/i.test(ref)) {
      document.cookie = `pc_ref=${ref.toUpperCase()}; Max-Age=${60 * 60 * 24 * 30}; Path=/; SameSite=Lax`;
    }
  }, []);
  return null;
}
