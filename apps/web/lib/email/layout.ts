// Email-safe HTML: tables, inline styles, system fonts.
const INK = '#0f1222';
const MUTE = '#5d6277';
const COBALT = '#2f45ff';

export const h1 = (t: string) =>
  `<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2;color:${INK};font-weight:700;letter-spacing:-0.02em">${t}</h1>`;
export const p = (t: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${INK}">${t}</p>`;
export const button = (label: string, href: string) =>
  `<p style="margin:24px 0 8px"><a href="${href}" style="display:inline-block;background:${COBALT};color:#fff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:999px">${label}</a></p>`;

const FOOTER = {
  it: "ProntoCurriculum.it. Puoi gestire o cancellare i tuoi dati in qualsiasi momento dall'area personale (Regolamento UE 2016/679).",
  en: 'ProntoCurriculum.it. You can manage or delete your data at any time from your dashboard (EU Regulation 2016/679).',
} as const;

export function layout(inner: string, locale: 'it' | 'en' = 'it') {
  return `<!doctype html><html lang="${locale}"><body style="margin:0;background:#f5f6fa;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f6fa;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:20px;overflow:hidden">
<tr><td style="height:6px;background:linear-gradient(90deg,#2f45ff 0 25%,#ff5a4e 25% 50%,#ffb321 50% 75%,#12b3a3 75%)"></td></tr>
<tr><td style="padding:32px 36px 8px;font-size:18px;font-weight:700;color:${INK};letter-spacing:-0.02em">Pronto<span style="color:${COBALT}">Curriculum</span></td></tr>
<tr><td style="padding:16px 36px 32px">${inner}</td></tr>
<tr><td style="padding:20px 36px;border-top:1px solid #e6e7ee;font-size:12px;line-height:1.6;color:${MUTE}">
${FOOTER[locale]}
</td></tr></table></td></tr></table></body></html>`;
}
