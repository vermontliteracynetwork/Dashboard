import type { SymbolWordClass } from './grammarSymbols';
import type { PatternWord } from './sentenceSearch';
import { wordJobs } from './sentenceSearch';
import { tagForCheck } from './writer/sentenceCheck';
import { jobsOf, type TaggedWord } from './writer/tagger';
import { commonDictionaryJobs, dictionaryJobs, isWord, loadWords, wordsReady } from './writer/spell';
import { closedTypesOf, loadWordTypes } from './wordTypes';

// The dashboard's word reader (Build Queue 1004, 2026-12-17: the shared engine package was deleted, and these parts are
// now the dashboard's own, with symbol sentences removed). It gives a word its job, one word on its own or a sentence
// read word by word in context, for the Dictionary, Thesaurus and Word Tools (src/lib/wordTypes.ts).
// Underneath: the tagger (writer/tagger.ts) and its rules (writer/sentenceCheck.ts), the teacher's fixes
// (writer/corrections.ts), and the word lists in public/writer (WordNet parts of speech in pos.json, most common first).

export type { TaggedWord };
export const ENGINE_VERSION = '1.4.0';

// Load the word lists every tool needs before reading (safe to call many times).
export function loadEngine(): Promise<void> {
  return Promise.all([loadWords(), loadWordTypes()]).then(() => undefined);
}
export const engineReady = () => wordsReady();

// ---------- a sentence ----------
// Each word of a sentence with its symbol, read in context (contractions carry their two jobs in `parts`).
export const readText = (text: string): TaggedWord[] => tagForCheck(text);
// The same as symbols (one per word), for the whiteboard.
export const symbolsFor = (text: string): PatternWord[] => readText(text).map((w) => ({ wordClass: w.wordClass, word: w.word }));

// ---------- one word ----------
const low = (w: string) => w.trim().toLowerCase().replace(/[’]/g, "'").replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
// Every job a word can do (most common first), as the engine sees it.
export function jobsOfWord(raw: string): SymbolWordClass[] {
  const w = low(raw);
  if (!w) return [];
  // The closed word groups first ("that" is a pointing word, a pronoun and a joining word), then the dictionary.
  const closed = closedTypesOf(w) as SymbolWordClass[];
  const order = [...closed, ...(commonDictionaryJobs(w) ?? []), ...(dictionaryJobs(w) ?? []), ...jobsOf(w)];
  return [...new Set(order)];
}
// Is the word in any word list the engine has (null while the lists are still loading)?
export function isKnown(raw: string): boolean | null {
  const w = low(raw);
  if (!wordsReady()) return null;
  return isWord(w) || !!dictionaryJobs(w)?.length || wordJobs(w).size > 0;
}

const POSSESSIVE = /^(my|your|his|her|its|our|their)$/;
const NUMBER = /^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|hundred|first|second|third|last)$/;
// A word's jobs in two lists: every job it can do, and its common jobs (WordNet's rare uses left out, so "cat" is not
// a verb). null when no word list has the word.
export function jobsDetail(raw: string): { all: SymbolWordClass[]; common: SymbolWordClass[] } | null {
  const w = low(raw);
  if (!w || !isKnown(raw)) return null;
  const common = new Set<SymbolWordClass>([...(closedTypesOf(w) as SymbolWordClass[]), ...(commonDictionaryJobs(w) ?? []), ...wordJobs(w)]);
  for (const j of jobsOf(w)) if (!(dictionaryJobs(w) ?? []).includes(j)) common.add(j);
  const all = jobsOfWord(raw);
  return { all, common: common.size ? all.filter((j) => common.has(j)).concat([...common].filter((j) => !all.includes(j))) : all };
}

// A sentence given as a list of words (each item one word, punctuation already removed): one symbol per item, read in
// context by the engine. Numbers and other items without letters describe the noun after them.
export function readWords(list: string[]): SymbolWordClass[] {
  const read = readText(list.join(' '));
  let k = 0;
  return list.map((item) => {
    const n = (item.match(/[A-Za-z']+/g) ?? []).length;
    if (!n) return 'adjective';
    const first = read[k];
    k += n;
    return first?.wordClass ?? 'noun';
  });
}

// Does a student's word do this job? It uses the word's common jobs (so "cat" is not a verb) and the things her
// symbols count under another name: a name is a noun too; my, their, a number or an 's word describes a noun;
// an -ing or -ed doing word can describe one ("the running water"). 'unknown' when no word list has the word.
export function fitsJob(raw: string, want: SymbolWordClass): 'yes' | 'no' | 'unknown' {
  const w = low(raw);
  if (!w) return 'unknown';
  if (want === 'propernoun') return /^[A-Z]/.test(raw.trim()) ? 'yes' : isKnown(raw) ? 'no' : 'unknown';
  const d = jobsDetail(raw);
  if (!d) return 'unknown';
  const common = new Set<SymbolWordClass>(d.common);
  if (common.has(want)) return 'yes';
  if (want === 'noun' && common.has('propernoun')) return 'yes';
  // An action word can name a thing too: "a jump", "a swim" (WordNet lists it as a noun).
  if (want === 'noun' && (dictionaryJobs(w) ?? []).includes('noun')) return 'yes';
  if (want === 'adjective' && (POSSESSIVE.test(w) || NUMBER.test(w) || /'s?$/.test(w) || (/(ing|ed|en)$/.test(w) && common.has('verb')))) return 'yes';
  if (want === 'pronoun' && POSSESSIVE.test(w)) return 'yes';
  return 'no';
}
// What a word that does not fit looks like instead (its most common job).
export const mainJob = (raw: string): SymbolWordClass | undefined => jobsOfWord(raw)[0];

// ---------- why a word got its symbol, in plain words (Word Explorer) ----------
export const TYPE_NAME: Record<SymbolWordClass, string> = {
  article: 'an article', adjective: 'an adjective', noun: 'a noun', propernoun: 'a proper noun', verb: 'a verb', adverb: 'an adverb',
  pronoun: 'a pronoun', preposition: 'a preposition', conjunction: 'a conjunction', interjection: 'an interjection',
};
const BE = /^(am|is|are|was|were|be|been|being|feel|feels|felt|seem|seems|seemed|look|looks|looked|become|becomes|became|turned|turns|stay|stays|stayed|sound|sounds|smell|smells|taste|tastes|get|gets|got|grew|grow|grows)$/;
const HELPER = /^(will|would|can|could|should|may|might|must|shall|do|does|did|to)$/;
const DETERMINER = /^(a|an|the|my|your|his|her|its|our|their|this|that|these|those|\d+|two|three|four|five|six|seven|eight|nine|ten)$/;

export interface WordReading { word: string; type: SymbolWordClass; why: string }
// Each word of a sentence with its symbol and the reason, from the engine's own reading.
export function readWithWhy(text: string): WordReading[] {
  const words = readText(text);
  return words.map((w, i) => {
    const t = w.wordClass;
    const me = `'${w.word}'`;
    const prev = words[i - 1], next = words[i + 1];
    const before = prev ? `'${prev.word}'` : '', after = next ? `'${next.word}'` : '';
    const lp = prev?.word.toLowerCase() ?? '';
    let why = '';
    const jobs = jobsOfWord(w.word);
    if (t === 'propernoun' && i > 0) why = `${me} starts with a capital letter in the middle of the sentence, so it is a proper noun.`;
    else if (jobs.length === 1 && jobs[0] === t && t !== 'noun' && t !== 'verb') why = `${me} is always ${TYPE_NAME[t]}.`;
    else if (t === 'adjective' && prev && (BE.test(lp) || prev.parts?.includes('verb'))) why = `${before} comes before ${me}, so ${me} describes the subject and is an adjective.`;
    else if (t === 'adjective' && next && ['noun', 'propernoun'].includes(next.wordClass)) why = `${me} comes before ${after} and describes it, so it is an adjective.`;
    else if (t === 'noun' && prev && (DETERMINER.test(lp) || prev.wordClass === 'adjective' || prev.wordClass === 'preposition')) why = `${before} comes before ${me}, so ${me} is a noun.`;
    else if (t === 'noun' && prev?.wordClass === 'verb') why = `${me} comes after the verb ${before} and names a thing, so it is a noun.`;
    else if (t === 'verb' && prev && (['noun', 'propernoun', 'pronoun'].includes(prev.wordClass) || HELPER.test(lp))) why = `${before} comes before ${me}, so ${me} is a verb.`;
    else if (t === 'verb' && i === 0) why = `${me} starts the sentence and tells someone what to do, so it is a verb.`;
    else if (t === 'adverb' && prev?.wordClass === 'verb') why = `${me} comes after the verb ${before} and tells how, when or where, so it is an adverb.`;
    else if (t === 'adverb') why = `${me} tells how, when or where, so it is an adverb.`;
    else if (t === 'preposition' && next) { const n = words.slice(i + 1).find((x) => ['noun', 'propernoun', 'pronoun'].includes(x.wordClass)); why = `${me} points to ${n ? `'${n.word}'` : after}, so it is a preposition.`; }
    else if (t === 'conjunction') why = `${me} joins two parts of the sentence, so it is a conjunction.`;
    else why = `${me} is ${TYPE_NAME[t]} here.`;
    return { word: w.word, type: t, why };
  });
}
