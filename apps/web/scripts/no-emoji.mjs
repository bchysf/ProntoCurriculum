// Fails the build if any source file contains an emoji. Product rule: no
// emojis anywhere in the UI, copy, templates or generated content.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SKIP = new Set(['node_modules', '.next', '.vercel', 'public']);
const EXT = new Set(['.ts', '.tsx', '.js', '.mjs', '.css', '.md', '.json']);
// Extended_Pictographic covers emoji; also catch variation selector 16 and
// regional indicators (flags). Plain symbols like the euro sign are fine.
const RE = /[\p{Extended_Pictographic}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u;
// Typographic characters that are technically pictographic but are ordinary
// text in Italian copy and CVs.
const ALLOWED = new Set(['©', '®', '™', '▪', '▫']);

const hits = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { walk(path); continue; }
    if (!EXT.has(extname(name))) continue;
    readFileSync(path, 'utf8').split('\n').forEach((line, i) => {
      for (const ch of line) {
        if (RE.test(ch) && !ALLOWED.has(ch)) {
          hits.push(`${path}:${i + 1}  U+${ch.codePointAt(0).toString(16).toUpperCase()}`);
          break;
        }
      }
    });
  }
}
walk(ROOT);
if (hits.length) {
  console.error('Emoji found (forbidden in this project):\n' + hits.join('\n'));
  process.exit(1);
}
console.log('no-emoji: clean');
