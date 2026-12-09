// Holiday Heist: answers are never stored in the page, only a short hash of each one (plan: "Answers are checked without
// showing them in the page, so a curious gamer can't find them by poking around"). The answer key lives in
// docs/holiday-heist/answer-key.json (not shipped), and scripts/heist-hash.mjs prints the hashes for the data file.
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

export const checkAnswer = (id: string, answer: string, hash: string | undefined) => !!hash && heistHash(id, answer) === hash;

// Password Scroll letters are kept scrambled the same way, so the Master Password cannot be read from the page.
export function unscrambleLetter(id: string, code: number): string {
  const h = parseInt(heistHash(id, 'letter').slice(0, 4), 36) % 26;
  return String.fromCharCode(65 + ((code - h + 26) % 26));
}
export function scrambleLetter(id: string, letter: string): number {
  const h = parseInt(heistHash(id, 'letter').slice(0, 4), 36) % 26;
  return (letter.toUpperCase().charCodeAt(0) - 65 + h) % 26;
}
