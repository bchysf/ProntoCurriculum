import 'server-only';

/* Text helpers shared by providers and the classifier: HTML to plain text,
   entity decoding, accent folding. */

export const MAX_DESCRIPTION = 15_000;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', sbquo: '‚', bdquo: '„',
  ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', laquo: '«',
  raquo: '»', copy: '©', reg: '®', trade: '™', deg: '°', euro: '€',
  pound: '£', yen: '¥', cent: '¢', times: '×', divide: '÷', plusmn: '±',
  frac12: '½', frac14: '¼', frac34: '¾', sect: '§', para: '¶', shy: '',
  zwj: '', zwnj: '', iexcl: '¡', iquest: '¿', ordm: 'º', ordf: 'ª',
  agrave: 'à', aacute: 'á', acirc: 'â', atilde: 'ã', auml: 'ä', aring: 'å',
  aelig: 'æ', ccedil: 'ç', egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë',
  igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï', ntilde: 'ñ', ograve: 'ò',
  oacute: 'ó', ocirc: 'ô', otilde: 'õ', ouml: 'ö', oslash: 'ø', ugrave: 'ù',
  uacute: 'ú', ucirc: 'û', uuml: 'ü', yacute: 'ý', yuml: 'ÿ', szlig: 'ß',
  Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Auml: 'Ä', Ccedil: 'Ç', Egrave: 'È',
  Eacute: 'É', Ecirc: 'Ê', Igrave: 'Ì', Iacute: 'Í', Ntilde: 'Ñ', Ograve: 'Ò',
  Oacute: 'Ó', Ouml: 'Ö', Ugrave: 'Ù', Uacute: 'Ú', Uuml: 'Ü', oelig: 'œ',
  OElig: 'Œ', scaron: 'š', Scaron: 'Š', zcaron: 'ž', Zcaron: 'Ž',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]{1,8});/gi, (m, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return m;
      if (code === 160) return ' ';
      try {
        return String.fromCodePoint(code);
      } catch {
        return m;
      }
    }
    return NAMED_ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()] ?? m;
  });
}

/** HTML (or entity-escaped HTML, as Greenhouse sends it) to plain text with
    paragraph breaks preserved and list items as "- " lines. */
export function htmlToText(input: string | null | undefined, max = MAX_DESCRIPTION): string {
  if (!input) return '';
  let s = input;
  // Greenhouse double-encodes: the markup itself arrives as &lt;p&gt;.
  if (!/<[a-z]/i.test(s) && /&lt;\/?[a-z]/i.test(s)) s = decodeEntities(s);
  s = s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|iframe|svg)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/?(p|div|section|article|header|footer|h[1-6]|ul|ol|table|tr|blockquote|pre|hr)[^>]*>/gi, '\n\n')
    .replace(/<\/t[dh]>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  s = decodeEntities(s);
  return tidy(s, max);
}

/** Normalises whitespace of text that is already plain, keeping paragraphs. */
export function tidy(s: string, max = MAX_DESCRIPTION): string {
  const out = s
    .replace(/\r\n?/g, '\n')
    .replace(/[   \t\f\v ]+/g, ' ')
    .replace(/[​-‍﻿]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/^- *$/gm, '') // empty bullets
    .replace(/\n{3,}/g, '\n\n')
    .replace(/([^\n])\n(- )/g, '$1\n$2')
    .trim();
  return cap(out, max);
}

export function cap(s: string, max = MAX_DESCRIPTION): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const para = cut.lastIndexOf('\n\n');
  if (para > max * 0.8) return cut.slice(0, para).trimEnd() + '\n\n…';
  const space = cut.lastIndexOf(' ');
  return cut.slice(0, space > max * 0.9 ? space : max).trimEnd() + '…';
}

/** Single line, no markup: titles, companies, locations. */
export function cleanLine(s: string | null | undefined): string {
  if (!s) return '';
  return decodeEntities(String(s).replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/** Lower case, accents folded, for matching. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const STOPWORDS = new Set([
  'and', 'or', 'the', 'of', 'in', 'at', 'for', 'to', 'a', 'an', 'with', 'job', 'jobs', 'di', 'da', 'del', 'della',
  'e', 'il', 'lo', 'la', 'le', 'per', 'de', 'des', 'du', 'et', 'en', 'un', 'une', 'der', 'die', 'das', 'und',
  'fur', 'mit', 'y', 'el', 'los', 'las', 'm/w/d', 'f/h', 'h/f', 'm/f',
]);

/** Search terms from a free-text query, folded, stopwords removed. */
export function queryTerms(q: string): string[] {
  return fold(q)
    .split(/[^\p{L}\p{N}+#.]+/u)
    .map((t) => t.replace(/^\.+|\.+$/g, ''))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

/** Folded, punctuation-free form of a text for repeated term checks. */
export function searchable(haystack: string): string {
  return ' ' + fold(haystack).replace(/[^\p{L}\p{N}+#.]+/gu, ' ') + ' ';
}

/** True when every term starts a word in a searchable() string. */
export function hasAllTerms(prepared: string, terms: string[]): boolean {
  return terms.every((t) => prepared.includes(' ' + t));
}

/** True when every term starts a word somewhere in the haystack. */
export function matchesAllTerms(haystack: string, terms: string[]): boolean {
  return terms.length === 0 || hasAllTerms(searchable(haystack), terms);
}
