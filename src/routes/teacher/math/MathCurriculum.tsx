import MultiAssessmentLauncher from './MultiAssessmentLauncher';
import { usePlacementBank } from '../../student/PlacementTask';
import { useEffect, useMemo, useState } from 'react';
import type { Curriculum, McData, McGrade, McLesson, McLink } from './mathCurriculumTypes';
import { driveUrl, fileLabel, pagesLabel } from './mathCurriculumTypes';
import './mathCurriculum.css';
import PlacementResults from './PlacementResults';
import AdaptiveScores from './AdaptiveScores';

// Academics > Math Curriculum (Build Queue 778/779, teacher only).
// Home: her Math At A Glance as a progression bar (each month opens its
// links) and the concept directory, every Bridges and IM lesson ordered by
// difficulty, never by grade. Bridges and Illustrative: each publisher's own
// order. Every link opens the full Drive file at the pages shown; nothing is
// cut yet (her rule, 2026-12-01).

type Tab = 'home' | 'B' | 'IM' | 'placement' | 'scores';

const MONTH_COLORS: Record<string, string> = {
  September: '#f5c518',
  October: '#f28c38',
  November: '#e8483b',
  December: '#1f8a55',
  January: '#1a8fe0',
  February: '#e956b4',
  March: '#5fbf3f',
  April: '#6a4cf0',
  May: '#2cb9c4',
  June: '#b87fd6',
};
const SCHOOL_MONTHS = ['September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May', 'June'];

function currentSchoolMonth(): string | null {
  const name = new Date().toLocaleString('en-US', { month: 'long' });
  return SCHOOL_MONTHS.includes(name) ? name : null;
}

function Badge({ c }: { c: Curriculum }) {
  return (
    <span className={`mc-badge ${c === 'B' ? 'mc-badge-b' : 'mc-badge-im'}`} title={c === 'B' ? 'Bridges in Mathematics' : 'Illustrative Mathematics'}>
      {c === 'B' ? 'B' : 'IM'}
    </span>
  );
}

function Caret({ open }: { open: boolean }) {
  return <span className={`mc-caret ${open ? 'open' : ''}`} aria-hidden />;
}

function LinkLine({ data, link }: { data: McData; link: McLink }) {
  const url = driveUrl(data, link.f);
  const pages = pagesLabel(link);
  const showTitle = link.k !== 'Teacher lesson' && !link.k.startsWith('Section') && !link.k.startsWith('Unit') && !link.k.startsWith('End');
  const text = (
    <>
      <strong>{link.k}</strong>
      {showTitle && <span>: {link.t}</span>}
      <span className="mc-pages"> · {fileLabel(link.f)}{pages && `, ${pages}`}</span>
    </>
  );
  return (
    <li>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" title={data.fileTitles[link.f] ? `Opens ${data.fileTitles[link.f]} in Google Drive` : 'Opens in Google Drive'}>
          {text}
        </a>
      ) : (
        <span className="mc-nolink" title="This file is not in the shared Drive folders">{text}</span>
      )}
    </li>
  );
}

function LessonRow({ data, id }: { data: McData; id: string }) {
  const [open, setOpen] = useState(false);
  const l: McLesson | undefined = data.lessons[id];
  if (!l) return null;
  return (
    <div className={`mc-lesson ${open ? 'open' : ''}`}>
      <button className="mc-row mc-lesson-row" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Badge c={l.c} />
        <span className="mc-lesson-title">{l.title}</span>
        <span className="mc-code" title={l.std.length ? `Standards: ${l.std.join(', ')}` : undefined}>{l.code}</span>
        <Caret open={open} />
      </button>
      {open && (
        <ul className="mc-links">
          {l.links.map((k, i) => <LinkLine key={i} data={data} link={k} />)}
          {l.std.length > 0 && <li className="mc-std">Standards: {l.std.join(', ')}</li>}
        </ul>
      )}
    </div>
  );
}

function Disclosure({ title, meta, level, children, defaultOpen = false }: { title: string; meta?: string; level: 'header' | 'topic' | 'strategy'; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`mc-disc mc-${level} ${open ? 'open' : ''}`}>
      <button className="mc-row" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="mc-disc-title">{title}</span>
        {meta && <span className="mc-meta">{meta}</span>}
        <Caret open={open} />
      </button>
      {open && <div className="mc-disc-body">{children}</div>}
    </div>
  );
}

function countTopic(t: { lessons: string[]; strategies: { lessons: string[] }[] }) {
  return t.lessons.length + t.strategies.reduce((n, s) => n + s.lessons.length, 0);
}

function lessonsLabel(n: number) {
  return `${n} lesson${n === 1 ? '' : 's'}`;
}

function ConceptDirectory({ data }: { data: McData }) {
  return (
    <section className="mc-card">
      <div className="mc-card-head">
        <h2>Concept directory</h2>
        <p className="mc-sub">Easiest to hardest. Open a concept, then a topic, then a lesson to see its pages.</p>
      </div>
      <div className="mc-list">
        {data.directory.map((h, hi) => {
          const topics = h.topics.filter((t) => countTopic(t) > 0);
          if (!topics.length) return null;
          const total = topics.reduce((n, t) => n + countTopic(t), 0);
          const newBand = !!h.band && h.band !== data.directory[hi - 1]?.band;
          return (
            <div key={h.id}>
            {newBand && <div className="mc-band">{h.band}</div>}
            <Disclosure level="header" title={`${hi + 1}. ${h.title}`} meta={`${topics.length} topics · ${lessonsLabel(total)}`}>
              {topics.map((t) => (
                <Disclosure key={t.id} level="topic" title={t.title} meta={lessonsLabel(countTopic(t))}>
                  {t.strategies.map((s) => (
                    <Disclosure key={s.id} level="strategy" title={`Strategy: ${s.title}`} meta={lessonsLabel(s.lessons.length)}>
                      {s.lessons.map((id) => <LessonRow key={id} data={data} id={id} />)}
                    </Disclosure>
                  ))}
                  {t.lessons.map((id) => <LessonRow key={id} data={data} id={id} />)}
                </Disclosure>
              ))}
            </Disclosure>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function GlanceModal({ data, month, onClose }: { data: McData; month: string; onClose: () => void }) {
  const m = data.glance.find((g) => g.month === month);
  const topicById = useMemo(() => {
    // "topic" means the whole topic; "topic/strategy" means one strategy in it.
    const map: Record<string, { title: string; ids: string[] }> = {};
    for (const h of data.directory)
      for (const t of h.topics) {
        map[t.id] = { title: t.title, ids: [...t.strategies.flatMap((s) => s.lessons), ...t.lessons] };
        for (const s of t.strategies) map[`${t.id}/${s.id}`] = { title: s.title, ids: s.lessons };
      }
    return map;
  }, [data]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (!m) return null;
  return (
    <div className="mc-modal-back" onClick={onClose}>
      <div className="mc-modal" role="dialog" aria-modal="true" aria-label={`${month} links`} onClick={(e) => e.stopPropagation()}>
        <div className="mc-modal-head" style={{ borderColor: MONTH_COLORS[month] }}>
          <h2>{month}</h2>
          <button className="mc-close" onClick={onClose} aria-label="Close" title="Close">×</button>
        </div>
        <div className="mc-modal-body">
          {m.items.map((item) => (
            <div key={item.title} className="mc-glance-concept">
              <h3>{item.title}</h3>
              {item.topics.map((tid) => {
                const t = topicById[tid];
                if (!t || !t.ids.length) return null;
                return (
                  <div key={tid} className="mc-glance-topic">
                    <h4>{t.title}</h4>
                    <ul className="mc-bullets">
                      {t.ids.map((id) => {
                        const l = data.lessons[id];
                        return (
                          <li key={id}>
                            <Badge c={l.c} /> <strong>{l.title}</strong> <span className="mc-code">{l.code}</span>
                            <ul className="mc-links">
                              {l.links.map((k, i) => <LinkLine key={i} data={data} link={k} />)}
                            </ul>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GlanceBar({ data }: { data: McData }) {
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  const now = currentSchoolMonth();
  const nowIdx = now ? SCHOOL_MONTHS.indexOf(now) : -1;
  return (
    <section className="mc-card">
      <div className="mc-card-head">
        <h2>Math At A Glance</h2>
        <p className="mc-sub">Your pacing for this school year. Click a month's circle to see every Bridges and IM lesson for it.</p>
      </div>
      <div className="mc-bar" role="list">
        <div className="mc-bar-track" aria-hidden>
          <div className="mc-bar-fill" style={{ width: `${nowIdx < 0 ? 0 : (nowIdx / (SCHOOL_MONTHS.length - 1)) * 100}%` }} />
        </div>
        {data.glance.map((g, i) => (
          <div key={g.month} className={`mc-tick ${i < nowIdx ? 'past' : ''} ${i === nowIdx ? 'now' : ''}`} role="listitem">
            <button
              className="mc-tick-circle"
              style={{ borderColor: MONTH_COLORS[g.month], background: i <= nowIdx ? MONTH_COLORS[g.month] : undefined }}
              onClick={() => setOpenMonth(g.month)}
              aria-label={`${g.month}: open links`}
              title={g.items.map((it) => it.title).join('; ')}
            />
            <div className="mc-tick-month">{g.month}{i === nowIdx && <span className="mc-now">Now</span>}</div>
            <ul className="mc-tick-items">
              {g.items.map((it) => <li key={it.title}>{it.title}</li>)}
            </ul>
          </div>
        ))}
      </div>
      {openMonth && <GlanceModal data={data} month={openMonth} onClose={() => setOpenMonth(null)} />}
    </section>
  );
}

function gradeLabel(g: string) {
  if (g === 'INT') return 'Intervention';
  return `Grade ${g}`;
}

function PublisherView({ data, cur }: { data: McData; cur: Curriculum }) {
  const grades: McGrade[] = data.publisher[cur];
  const [grade, setGrade] = useState(grades[0]?.grade ?? '');
  const [unitN, setUnitN] = useState<number | null>(null);
  const g = grades.find((x) => x.grade === grade) ?? grades[0];
  const unit = g?.units.find((u) => u.n === unitN) ?? null;
  const unitWord = cur === 'B' && g?.grade === 'INT' ? 'Volume' : 'Unit';
  const moduleWord = cur === 'B' ? 'Module' : 'Section';
  return (
    <section className="mc-card">
      <div className="mc-card-head">
        <h2>{cur === 'B' ? 'Bridges in Mathematics' : 'Illustrative Mathematics'}</h2>
        <p className="mc-sub">The publisher's own order. Pick a {cur === 'B' ? 'grade or the Intervention kit' : 'grade'}, then a {unitWord.toLowerCase()}.</p>
      </div>
      <div className="mc-grade-cards">
        {grades.map((x) => (
          <button key={x.grade} className={`mc-grade-card ${x.grade === g?.grade ? 'active' : ''} ${cur === 'B' ? 'b' : 'im'}`} onClick={() => { setGrade(x.grade); setUnitN(null); }}>
            <Badge c={cur} />
            <strong>{gradeLabel(x.grade)}</strong>
            <span className="mc-meta">{x.units.length} {x.grade === 'INT' ? 'volumes' : 'units'}</span>
          </button>
        ))}
      </div>
      {g && g.files.length > 0 && (
        <div className="mc-book-links">
          <span className="mc-meta">Whole books:</span>
          {g.files.map((f) => {
            const url = driveUrl(data, f.f);
            return url ? <a key={f.f} href={url} target="_blank" rel="noreferrer" className="mc-chip">{f.k}</a> : null;
          })}
        </div>
      )}
      {g && (
        <div className="mc-unit-cards">
          {g.units.map((u) => {
            const n = u.modules.reduce((s, m) => s + m.lessons.length, 0);
            return (
              <button key={u.n} className={`mc-unit-card ${u.n === unitN ? 'active' : ''}`} onClick={() => setUnitN(u.n === unitN ? null : u.n)} aria-expanded={u.n === unitN}>
                <span className="mc-unit-n">{unitWord} {u.n}</span>
                <strong>{u.title}</strong>
                <span className="mc-meta">{lessonsLabel(n)}</span>
              </button>
            );
          })}
        </div>
      )}
      {unit && (
        <div className="mc-unit-detail">
          <div className="mc-unit-detail-head">
            <h3>{unitWord} {unit.n}: {unit.title}</h3>
            {unit.files.length > 0 && (
              <div className="mc-book-links">
                {unit.files.map((f) => {
                  const url = driveUrl(data, f.f);
                  return url ? <a key={f.f} href={url} target="_blank" rel="noreferrer" className="mc-chip">{f.k}</a> : null;
                })}
              </div>
            )}
          </div>
          {unit.modules.map((m) => (
            <div key={`${m.n}-${m.title}`} className="mc-module">
              <h4>{cur === 'B' ? `${moduleWord} ${m.n}${m.title ? `: ${m.title}` : ''}` : m.title || 'Lessons'}</h4>
              {m.lessons.map((id) => <LessonRow key={id} data={data} id={id} />)}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// Build Queue 803 (her words: "launch math assessment needs to be a full page view"): the launch, the join code and
// the live view fill the whole window
function LaunchPage({ onClose }: { onClose: () => void }) {
  const { bank, failed } = usePlacementBank();
  return (
    <div className="mc-fullpage" role="dialog" aria-modal="true" aria-label="Launch assessment">
      <div className="mc-fullpage-head">
        <h2>Launch assessment</h2>
        <button type="button" className="btn" onClick={onClose}>Back to Math Curriculum</button>
      </div>
      {bank ? <MultiAssessmentLauncher bank={bank} onClose={onClose} /> : <p className="mc-sub">{failed ? 'The questions did not load. Refresh the page to try again.' : 'Loading...'}</p>}
    </div>
  );
}

export default function MathCurriculum() {
  const [data, setData] = useState<McData | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [launching, setLaunching] = useState(false);
  useEffect(() => {
    import('../../../lib/mathCurriculum/data.json')
      .then((m) => setData(m.default as unknown as McData))
      .catch(() => setFailed(true));
  }, []);
  return (
    <div className="mc-root">
      <div className="lp-tabs mc-tabs" role="tablist">
        {([['home', 'Home'], ['B', 'Bridges'], ['IM', 'Illustrative'], ['placement', 'Assessments'], ['scores', 'Adaptive scores']] as [Tab, string][]).map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`lp-tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {(t === 'B' || t === 'IM') && <Badge c={t} />} {label}
          </button>
        ))}
        {/* Build Queue 802: launch the adaptive assessment from any Math Curriculum tab */}
        <button type="button" className="btn btn-primary mc-launch-btn" onClick={() => setLaunching(true)} title="Pick the test settings, then get a join code for the student">
          Launch assessment
        </button>
      </div>
      {launching && <LaunchPage onClose={() => { setLaunching(false); setTab('placement'); }} />}
      {failed && <p>The curriculum list did not load. Refresh the page to try again.</p>}
      {!data && !failed && <p className="mc-sub">Loading the curriculum...</p>}
      {data && tab === 'home' && (
        <>
          <GlanceBar data={data} />
          <ConceptDirectory data={data} />
        </>
      )}
      {data && (tab === 'B' || tab === 'IM') && <PublisherView key={tab} data={data} cur={tab} />}
      {data && tab === 'placement' && <PlacementResults data={data} />}
      {/* Build Queue 884: each student's adaptive scores, pathway and what to practice */}
      {data && tab === 'scores' && <AdaptiveScores data={data} />}
    </div>
  );
}
