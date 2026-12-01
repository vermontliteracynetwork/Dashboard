// Shapes of src/lib/mathCurriculum/data.json, built by
// scripts/math-curriculum/build.py (Build Queue 779).

export type Curriculum = 'B' | 'IM';

export interface McLink {
  /** what it is: Teacher lesson, Student book page, Blackline master... */
  k: string;
  /** short file key, looked up in `files` for the Drive id */
  f: string;
  /** first and last PDF page in the full file (nothing is cut yet) */
  p?: number;
  e?: number;
  /** the page's own title */
  t: string;
}

export interface McLesson {
  c: Curriculum;
  /** B_G5 U2 M1 S3, B_INT V8 M2 S6, IM_G5 U2 L3 */
  code: string;
  title: string;
  grade: string;
  unit: number;
  unitTitle: string;
  module: number;
  moduleTitle: string;
  n: number;
  std: string[];
  main: string | null;
  links: McLink[];
}

export interface McTopic {
  id: string;
  title: string;
  std: string[];
  lessons: string[];
  strategies: { id: string; title: string; lessons: string[] }[];
}

export interface McHeader {
  id: string;
  title: string;
  /** a divider label shown above the first header of a band ("Beyond this year (6th grade)") */
  band?: string;
  topics: McTopic[];
}

export interface McGlanceMonth {
  month: string;
  items: { title: string; topics: string[] }[];
}

export interface McUnit {
  n: number;
  title: string;
  modules: { n: number; title: string; lessons: string[] }[];
  files: { k: string; f: string }[];
}

export interface McGrade {
  grade: string;
  units: McUnit[];
  files: { k: string; f: string }[];
}

export interface McData {
  files: Record<string, string>;
  fileTitles: Record<string, string>;
  lessons: Record<string, McLesson>;
  directory: McHeader[];
  glance: McGlanceMonth[];
  publisher: Record<Curriculum, McGrade[]>;
}

export function driveUrl(data: McData, f: string): string | null {
  const id = data.files[f];
  return id ? `https://drive.google.com/file/d/${id}/view` : null;
}

export function pagesLabel(l: { p?: number; e?: number }): string {
  if (!l.p) return '';
  if (!l.e || l.e === l.p) return `page ${l.p}`;
  return `pages ${l.p} to ${l.e}`;
}

/** Her naming (778): the grade shows only in the resource names, e.g.
 * "B_G5 Teacher Guide", "IM_G4 Unit 3 Teacher Guide", "B_INT Volume 8". */
export function fileLabel(f: string): string {
  let m = f.match(/^br(\d)-(tg|sb|tm|hc|ag)$/);
  if (m) return `B_G${m[1]} ${{ tg: 'Teacher Guide', sb: 'Student Book', tm: 'Teacher Masters', hc: 'Home Connections', ag: 'Assessment Guide' }[m[2]]}`;
  m = f.match(/^bir-v(\d+)$/);
  if (m) return `B_INT Volume ${m[1]}`;
  m = f.match(/^im(\d)-(\d+)-(tg|glance|targets|family)$/);
  if (m) return `IM_G${m[1]} Unit ${m[2]} ${{ tg: 'Teacher Guide', glance: 'Unit at a Glance', targets: 'Learning Targets', family: 'Family Support' }[m[3]]}`;
  m = f.match(/^im(\d)-(\d+)-(\d+)-blm$/);
  if (m) return `IM_G${m[1]} U${m[2]} L${m[3]} Blackline Masters`;
  return f;
}
