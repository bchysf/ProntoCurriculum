import type { Accent, FontPair, Design } from '@/lib/resume/schema';
import type { CSSProperties } from 'react';

/* Document-side design tokens. Kept separate from the site palette: CV
   accents are tuned for print (darker, enough contrast on white). */
export const ACCENT_HEX: Record<Accent, { main: string; soft: string; ink: string; label: string }> = {
  cobalt:   { main: '#2f45e6', soft: '#eceffe', ink: '#1a2a99', label: 'Cobalto' },
  coral:    { main: '#e2483d', soft: '#fdecea', ink: '#a32b22', label: 'Corallo' },
  saffron:  { main: '#e8a317', soft: '#fdf3dc', ink: '#8a5c00', label: 'Zafferano' },
  teal:     { main: '#0c8f82', soft: '#e0f4f1', ink: '#08665d', label: 'Verde acqua' },
  violet:   { main: '#6a4ce6', soft: '#efebfd', ink: '#4a31b0', label: 'Viola' },
  ink:      { main: '#1c2133', soft: '#eef0f4', ink: '#0f1222', label: 'Inchiostro' },
  forest:   { main: '#2f6b4a', soft: '#e7f1eb', ink: '#1f4a33', label: 'Bosco' },
  burgundy: { main: '#8c2f45', soft: '#f6e8ec', ink: '#64202f', label: 'Bordeaux' },
};

export const FONTS: Record<FontPair, { head: string; body: string; label: string; google?: string }> = {
  satoshi:        { head: "'Satoshi', sans-serif", body: "'Satoshi', sans-serif", label: 'Satoshi' },
  inter:          { head: "'Inter', sans-serif", body: "'Inter', sans-serif", label: 'Inter', google: 'Inter:wght@400;500;600;700' },
  'source-serif': { head: "'Source Serif 4', serif", body: "'Source Sans 3', sans-serif", label: 'Source Serif', google: 'Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Source+Sans+3:wght@400;500;600;700' },
  lora:           { head: "'Lora', serif", body: "'Lato', sans-serif", label: 'Lora', google: 'Lora:wght@500;600;700&family=Lato:wght@400;700' },
  'ibm-plex':     { head: "'IBM Plex Sans', sans-serif", body: "'IBM Plex Sans', sans-serif", label: 'IBM Plex', google: 'IBM+Plex+Sans:wght@400;500;600;700' },
  'dm-sans':      { head: "'DM Sans', sans-serif", body: "'DM Sans', sans-serif", label: 'DM Sans', google: 'DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700' },
};

/** One stylesheet URL with every document font, loaded by the preview and
 *  by the print route so both measure text identically. */
export const DOC_FONTS_HREF =
  'https://fonts.googleapis.com/css2?' +
  Object.values(FONTS).filter((f) => f.google).map((f) => `family=${f.google}`).join('&') +
  '&display=block';
export const SATOSHI_HREF = 'https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700&display=block';

const DENSITY = { airy: 1.18, normal: 1, compact: 0.84 } as const;

/** CSS variables consumed by templates.css. */
export function docVars(design: Design): CSSProperties {
  const a = ACCENT_HEX[design.accent] ?? ACCENT_HEX.cobalt;
  const f = FONTS[design.font] ?? FONTS.satoshi;
  return {
    '--accent': a.main,
    '--accent-soft': a.soft,
    '--accent-ink': a.ink,
    // Text colour on a solid accent fill: dark on light accents.
    '--on-accent': design.accent === 'saffron' ? '#1c2133' : '#ffffff',
    '--font-head': f.head,
    '--font-body': f.body,
    '--fs': `${(13 * design.fontScale).toFixed(2)}px`,
    '--gap': `${DENSITY[design.density] ?? 1}`,
  } as CSSProperties;
}

// A4 at 96 dpi. Chromium prints CSS px at this resolution, so a page laid out
// at 794x1123 px maps exactly onto one PDF page.
export const PAGE_W = 794;
export const PAGE_H = 1123;

/** Accent colour names in the site language (ACCENT_HEX.label is the Italian one). */
export const ACCENT_NAMES: Record<'it' | 'en', Record<Accent, string>> = {
  it: { cobalt: 'Cobalto', coral: 'Corallo', saffron: 'Zafferano', teal: 'Verde acqua', violet: 'Viola', ink: 'Inchiostro', forest: 'Bosco', burgundy: 'Bordeaux' },
  en: { cobalt: 'Cobalt', coral: 'Coral', saffron: 'Saffron', teal: 'Teal', violet: 'Violet', ink: 'Ink', forest: 'Forest', burgundy: 'Burgundy' },
};
