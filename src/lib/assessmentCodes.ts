// Build Queue 785: join codes for the Assessments app. The teacher makes a
// 4 digit code (a style_looks row `mpcode:<code>`), the student types it in
// the Assessments app on their Computer and joins, the teacher presses Start
// test, and the student's first question appears. Both devices read the row
// straight from the database every couple of seconds (style_looks has no
// live push), and every write sends the whole row so nothing is lost.
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { pushStyleLook } from './sync';
import type { CheckInSettings } from './mathPlacement';

export type CodeStatus = 'open' | 'started' | 'closed';

export interface AssessmentCode {
  code: string;
  status: CodeStatus;
  createdAt: string;
  joined?: { studentId: string; name: string; at: string };
  startedAt?: string;
  /** Build Queue 786: the teacher's settings for this test */
  settings?: CheckInSettings;
  /** Build Queue 789: the teacher's answer to a break request (0 minutes means no break now) */
  break?: { title: string; minutes: number; setAt: string };
  /** Build Queue 884: the code is kept for this one student (several students can be tested at once, each with their own code) */
  forStudentId?: string;
  /** Build Queue 888 (her words: "i want to be able to give both students one code, then they should click a buton that
   *  has their name"): one code for several students. The student types it, taps their name, and joins their own code
   *  (its settings are theirs). A shared code is never joined or started itself. */
  group?: { studentId: string; name: string; code: string }[];
}

export const codeOwner = (code: string) => `mpcode:${code}`;

export async function readCode(code: string): Promise<AssessmentCode | null> {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.from('style_looks').select('look').eq('owner_id', codeOwner(code)).maybeSingle();
  return (data?.look as AssessmentCode | undefined) ?? null;
}

export function writeCode(c: AssessmentCode) {
  pushStyleLook(codeOwner(c.code), c);
}

/** A new 4 digit code that is not already open. */
export async function newCode(settings?: CheckInSettings, forStudentId?: string): Promise<AssessmentCode> {
  for (let i = 0; i < 8; i++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const old = await readCode(code);
    if (!old || old.status === 'closed' || !isFresh(old)) {
      const c: AssessmentCode = { code, status: 'open', createdAt: new Date().toISOString(), settings, ...(forStudentId ? { forStudentId } : {}) };
      writeCode(c);
      return c;
    }
  }
  throw new Error('no code');
}

/** Codes expire after 12 hours so an old one can never start a test. */
// Build Queue 827: a code nobody has started lasts 12 hours; a started test can be picked back up with its code for 30 days
export const isFresh = (c: AssessmentCode) => Date.now() - Date.parse(c.createdAt) < (c.status === 'started' ? 30 * 24 : 12) * 3600 * 1000;
