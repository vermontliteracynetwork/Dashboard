// Holiday Heist: answers are never stored in the page, only a short hash of each one (plan: "Answers are checked without
// showing them in the page, so a curious gamer can't find them by poking around"). The answer key lives in
// docs/holiday-heist/answer-key.json (not shipped), and scripts/heist-hash.mjs writes the hashes into hashes.ts.
export const normAnswer = (s: string) => s.toUpperCase().replace(/[^A-Z0-9:,|]/g, '');

export function heistHash(id: string, answer: string): string {
  const s = `hh26|${id}|${normAnswer(answer)}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  // a second pass with a different start makes accidental matches far less likely
  let g = 0x2f6b1a3d;
  for (let i = s.length - 1; i >= 0; i--) { g ^= s.charCodeAt(i); g = Math.imul(g, 0x01000193) >>> 0; }
  return h.toString(36) + g.toString(36);
}

// A puzzle can accept more than one answer (a list of hashes).
export const checkAnswer = (id: string, answer: string, hash: string | string[] | undefined) => {
  if (!hash) return false;
  const h = heistHash(id, answer);
  return Array.isArray(hash) ? hash.includes(h) : hash === h;
};

// Build Queue 916: is this the right start of a step-by-step answer? `null` when the puzzle has no step hashes.
export function stepCheck(id: string, parts: string[], hashes: Record<string, string[]>): boolean | null {
  const n = parts.length;
  if (n === 0) return true;
  const k = `${id}#${n}`;
  if (!hashes[k]) return null;
  return checkAnswer(k, parts.join(','), hashes[k]);
}
