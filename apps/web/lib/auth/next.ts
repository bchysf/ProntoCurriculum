/** Only same-site relative paths are allowed as post-auth redirects. */
export function safeNext(n?: string | null) {
  return n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/area-personale';
}
