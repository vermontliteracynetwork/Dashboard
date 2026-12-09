import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store/store';
import { signOutTeacher } from '../lib/teacherAuth';
import TeacherIcon from './TeacherIcon';
import { lockSettings, touchSettings, useSettingsOpen } from '../lib/settingsLock';

// Build Queue 850 (her words: "updating the tabs and adding clear subtabs instead, making sure game play and
// accademics are easily sorted"; the tab map from the 847 report, her answer "Default"). Six top tabs, one row each:
// Home, Students, Academics, Reports, Inbox, and Settings behind her PIN (Build Queue 849). Every teacher page renders
// this nav, so the subtab row for the page's own tab shows here too, and each page keeps its own address.
interface Sub { label: string; to: string; icon?: string; on: (path: string, q: URLSearchParams) => boolean }
interface Section { id: string; label: string; icon: string; to: string; on: (path: string, q: URLSearchParams) => boolean; subs: Sub[] }

const starts = (...ps: string[]) => (path: string) => ps.some((p) => path === p || path.startsWith(`${p}/`));
const STUDENT_PAGE = /^\/teacher\/(live|bank|lesson-plan)\/([^/]+)/;

function sections(studentId: string | null, studentName: string): Section[] {
  const tab = (q: URLSearchParams) => q.get('tab') ?? 'assignments';
  const studentSubs: Sub[] = [{ label: 'All students', to: '/teacher/students', icon: 'users', on: (p) => p === '/teacher/students' }];
  if (studentId) {
    studentSubs.push(
      { label: `${studentName}: Live View`, to: `/teacher/live/${studentId}`, icon: 'monitor', on: (p) => p.startsWith('/teacher/live/') },
      { label: 'Plan', to: `/teacher/lesson-plan/${studentId}`, icon: 'clipboard', on: (p) => p.startsWith('/teacher/lesson-plan/') },
      { label: 'Bank', to: `/teacher/bank/${studentId}`, icon: 'wallet', on: (p) => p.startsWith('/teacher/bank/') },
    );
  }
  return [
    { id: 'home', label: 'Home', icon: 'home', to: '/teacher', on: (p) => p === '/teacher' || p === '/teacher/', subs: [] },
    { id: 'students', label: 'Students', icon: 'users', to: '/teacher/students', on: (p) => p === '/teacher/students' || STUDENT_PAGE.test(p), subs: studentSubs },
    {
      id: 'academics', label: 'Academics', icon: 'book', to: '/teacher/assignments',
      on: (p) => starts('/teacher/assignments', '/teacher/question-sets', '/teacher/academics')(p),
      subs: [
        { label: 'Assignments', to: '/teacher/assignments', icon: 'clipboard', on: (p, q) => p === '/teacher/assignments' && tab(q) === 'assignments' },
        { label: 'Library', to: '/teacher/assignments?tab=question-sets', icon: 'library', on: (p, q) => (p === '/teacher/assignments' && tab(q) === 'question-sets') || p.startsWith('/teacher/question-sets') },
        { label: 'Math', to: '/teacher/assignments?tab=math', icon: 'calculator', on: (p, q) => p === '/teacher/assignments' && tab(q) === 'math' },
        { label: 'Writing', to: '/teacher/academics/writing', icon: 'pencil', on: (p) => p === '/teacher/academics/writing' },
        { label: 'Reading', to: '/teacher/academics/reading', icon: 'book', on: (p) => p === '/teacher/academics/reading' },
      ],
    },
    {
      id: 'reports', label: 'Reports', icon: 'chart', to: '/teacher/scores',
      on: (p) => starts('/teacher/scores', '/teacher/question-reports', '/teacher/sel-checkins', '/teacher/reports')(p),
      subs: [
        { label: 'Scores', to: '/teacher/scores', icon: 'chart', on: starts('/teacher/scores') },
        { label: 'Question reports', to: '/teacher/question-reports', icon: 'file', on: starts('/teacher/question-reports') },
        { label: 'SEL check-ins', to: '/teacher/sel-checkins', icon: 'smile', on: starts('/teacher/sel-checkins') },
        { label: 'Provider reports', to: '/teacher/reports/provider', icon: 'users', on: starts('/teacher/reports/provider') },
        { label: 'Grammar Gus report', to: '/teacher/reports/gus', icon: 'pencil', on: starts('/teacher/reports/gus') },
      ],
    },
    { id: 'inbox', label: 'Inbox', icon: 'inbox', to: '/teacher/inbox', on: starts('/teacher/inbox'), subs: [] },
    {
      id: 'settings', label: 'Settings', icon: 'lock', to: '/teacher/game',
      on: (p) => starts('/teacher/game', '/teacher/marketplace', '/teacher/supernature', '/teacher/style', '/teacher/world-editor', '/teacher/settings', '/teacher/credits', '/teacher/holiday-heist')(p),
      subs: [
        { label: 'Game play', to: '/teacher/game', icon: 'gamepad', on: starts('/teacher/game') },
        { label: 'Marketplace', to: '/teacher/marketplace', icon: 'bag', on: starts('/teacher/marketplace') },
        { label: 'Supernature', to: '/teacher/supernature', icon: 'sparkles', on: starts('/teacher/supernature') },
        { label: 'Characters', to: '/teacher/style', icon: 'shirt', on: starts('/teacher/style') },
        { label: 'World', to: '/teacher/world-editor', icon: 'map', on: starts('/teacher/world-editor') },
        { label: 'Holiday Heist', to: '/teacher/holiday-heist', icon: 'sparkles', on: starts('/teacher/holiday-heist') },
        { label: 'Student settings', to: '/teacher/settings/students', icon: 'user', on: starts('/teacher/settings/students') },
        { label: 'Access', to: '/teacher/settings/access', icon: 'key', on: starts('/teacher/settings/access') },
        { label: 'Credits', to: '/teacher/credits', icon: 'file', on: starts('/teacher/credits') },
      ],
    },
  ];
}

export default function TeacherNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const setRole = useStore((s) => s.setRole);
  const helpPings = useStore((s) => s.helpPings);
  const offscreenReviews = useStore((s) => s.offscreenReviews);
  const students = useStore((s) => s.students);
  const open = useSettingsOpen();

  // Every teacher screen renders this nav, so it's the one place that can scope the whole document to the teacher
  // visual system (see the `body.teacher-mode` rules in index.css).
  useEffect(() => {
    document.body.classList.add('teacher-mode');
    return () => document.body.classList.remove('teacher-mode');
  }, []);
  useEffect(() => { touchSettings(); }, [location.pathname, location.search]);

  const openHelp = helpPings.filter((h) => !h.resolved).length;
  const unverified = offscreenReviews.filter((o) => !o.verified).length;
  const inboxCount = openHelp + unverified;

  const path = location.pathname;
  const q = new URLSearchParams(location.search);
  const sid = STUDENT_PAGE.exec(path)?.[2] ?? null;
  const all = sections(sid, students.find((s) => s.id === sid)?.name ?? 'Student');
  const active = all.find((s) => s.on(path, q));

  return (
    <header className="teacher-header">
      <nav className="teacher-nav space-between" aria-label="Teacher">
        <div className="row-wrap" style={{ alignItems: 'center' }}>
          {all.map((s) => (
            <Link key={s.id} to={s.to} className={active?.id === s.id ? 'active' : ''} aria-current={active?.id === s.id ? 'page' : undefined}>
              <TeacherIcon name={s.id === 'settings' && open ? 'unlock' : s.icon} />
              <span>{s.label}{s.id === 'inbox' && inboxCount > 0 ? ` (${inboxCount})` : ''}</span>
            </Link>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {open && (
            <button className="btn btn-sm teacher-nav-btn" onClick={lockSettings} title="Lock Settings on this computer">
              <TeacherIcon name="lock" /> Lock
            </button>
          )}
          <button
            className="btn btn-sm teacher-nav-btn"
            onClick={async () => {
              lockSettings();
              setRole('none');
              await signOutTeacher();
              navigate('/');
            }}
          >
            <TeacherIcon name="logout" /> Exit
          </button>
        </div>
      </nav>
      {active && active.subs.length > 0 && (
        <nav className="teacher-subnav" aria-label={`${active.label} pages`}>
          {active.subs.map((s) => {
            const on = s.on(path, q);
            return (
              <Link key={s.label} to={s.to} className={on ? 'active' : ''} aria-current={on ? 'page' : undefined}>
                {s.icon && <TeacherIcon name={s.icon} size={16} />}
                <span>{s.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
