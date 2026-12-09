// Prints the Holiday Heist answer hashes for src/lib/heist/data.ts from docs/holiday-heist/answer-key.json.
// Same function as src/lib/heist/hash.ts (kept in step by the test in src/lib/__tests__/heist.test.ts).
import { readFileSync } from 'node:fs';
const norm = (s) => s.toUpperCase().replace(/[^A-Z0-9:,|]/g, '');
function hash(id, answer) {
  const s = `hh26|${id}|${norm(answer)}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  let g = 0x2f6b1a3d;
  for (let i = s.length - 1; i >= 0; i--) { g ^= s.charCodeAt(i); g = Math.imul(g, 0x01000193) >>> 0; }
  return h.toString(36) + g.toString(36);
}
const key = JSON.parse(readFileSync(new URL('../docs/holiday-heist/answer-key.json', import.meta.url), 'utf8'));
const out = {};
for (const [id, a] of Object.entries(key)) if (!id.startsWith('_')) out[id] = hash(id, a);
console.log(JSON.stringify(out, null, 1));
const letters = 'THETHIEFHASCOLDHOOVES';
const days = ['2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20','2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-26','2026-12-27','2026-12-28','2026-12-29'];
const sl = {};
days.forEach((d, i) => { const hh = parseInt(hash('d' + d, 'letter').slice(0, 4), 36) % 26; sl[d] = (letters.charCodeAt(i) - 65 + hh) % 26; });
console.log(JSON.stringify(sl));
