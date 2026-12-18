import type { SymbolWordClass } from './grammarSymbols';
// Where the word lists come from. In the browser they are fetched from `dataUrl` (default /writer, public/writer
// committed in the repository); a Node script or test passes its own `loadJson` that reads the files.
let dataUrl = '/writer';
let custom: ((name: string) => Promise<unknown>) | null = null;
// liveLookups: true lets the engine ask outside dictionaries for words its lists do not have (the independent work
// dashboard); false never does; left out, a teacher's "Allow live lookups" setting decides (Literacy Manipulatives).
// ownWord: an app's own word list (a student's "My dictionary" in Literacy Manipulatives): the engine asks it first for a
// word's job. The list itself belongs to the app, not the engine.
export interface EngineConfig { dataUrl?: string; loadJson?: (name: string) => Promise<unknown>; liveLookups?: boolean; ownWord?: (raw: string) => SymbolWordClass | undefined }
let live: boolean | undefined;
let own: ((raw: string) => SymbolWordClass | undefined) | null = null;
export const ownWordClass = (raw: string): SymbolWordClass | undefined => own?.(raw.toLowerCase().replace(/^'+|'+$/g, ''));
export const liveLookupsSetting = () => live;
export function configureEngine(c: EngineConfig) {
  if (c.dataUrl) dataUrl = c.dataUrl.replace(/\/$/, '');
  if (c.loadJson) custom = c.loadJson;
  if (c.liveLookups !== undefined) live = c.liveLookups;
  if (c.ownWord) own = c.ownWord;
}
export function loadJson<T>(name: string): Promise<T> {
  if (custom) return custom(name) as Promise<T>;
  return fetch(`${dataUrl}/${name}`).then((r) => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json() as Promise<T>; });
}
