// The dashboard's word type engine: reads what job a word does (noun, verb, adjective...). Build Queue 1004
// (2026-12-17, her words: "the simple sentences needs to be completely deleted out of the shared grammar engine. The
// shared grammar engine in and of itself needs to be deleted"): the shared Symbolic Grammar Engine package is gone
// from the dashboard. The word reading parts the Dictionary, Thesaurus and Word Tools use now live here, in
// src/lib/grammar (the dashboard's own code, symbol sentences removed), with the word lists in public/writer.
//
//   typesOf(word)        what a word can be: { all, common } (WordNet's rare uses are left out of common)
//   fitsType(word, pos)  does a student's word fit this job ('yes', 'no', 'unknown')
//   readSentence(words)  each word's job, read in context with its neighbors
// The dashboard keeps its live dictionary lookups (Build Queue 597/598) and its own symbol pictures.
import { configureEngine } from './grammar/config';
import { fitsJob, isKnown, jobsDetail, loadEngine, readWords } from './grammar/grammarEngine';
import { lookUpWords, onWordTypes, rememberTypes, typeOfPart } from './grammar/wordTypes';
import type { SymbolWordClass } from './grammar/grammarSymbols';

configureEngine({ dataUrl: '/writer', liveLookups: true });

export type WordType = SymbolWordClass;
export { lookUpWords, onWordTypes, rememberTypes, typeOfPart };

// Loads the engine's word lists (copied to public/writer before dev and build).
export const loadWordTypes = (): Promise<void> => loadEngine();

export interface WordTypes { all: WordType[]; common: WordType[]; from: 'dictionary' | 'online' | 'ending' }
// Every type a word can be (most common first), or null when no word list knows it.
export function typesOf(raw: string): WordTypes | null {
  const d = jobsDetail(raw);
  return d ? { all: d.all, common: d.common, from: 'dictionary' } : null;
}
// Is it a real word any word list here knows (null while the lists are still loading)?
export const isDictionaryWord = (raw: string): boolean | null => isKnown(raw);

// Plain names for the types a word is.
export const TYPE_NAME: Record<WordType, string> = {
  article: 'an article', adjective: 'an adjective', noun: 'a noun', propernoun: 'a proper noun', verb: 'a verb', adverb: 'an adverb',
  pronoun: 'a pronoun', preposition: 'a preposition', conjunction: 'a conjunction', interjection: 'an interjection',
};
export const typeList = (types: WordType[]) => {
  const n = types.slice(0, 3).map((t) => TYPE_NAME[t]);
  return n.length < 2 ? n[0] ?? '' : `${n.slice(0, -1).join(', ')} or ${n[n.length - 1]}`;
};

// Does a student's word do this job? wholeTypes also counts a word's rare uses (a teacher-given word).
export function fitsType(raw: string, want: WordType, wholeTypes = false): 'yes' | 'no' | 'unknown' {
  if (wholeTypes && typesOf(raw)?.all.includes(want)) return 'yes';
  return fitsJob(raw, want);
}

// A sentence as a list of words: each word's symbol, read in context by the engine ("a jump" is a noun, "they jump" a verb).
export const readSentence = (list: string[]): WordType[] => readWords(list);
