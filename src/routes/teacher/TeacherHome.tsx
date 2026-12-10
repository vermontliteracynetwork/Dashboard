import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import TeacherIcon from '../../components/TeacherIcon';
import { StudentCards } from './StudentsHub';
import { useSettingsOpen } from '../../lib/settingsLock';
import { SEL_ZONE_LABELS } from '../../lib/selZones';
import { useHeistConfig } from '../../lib/heist/events';
import { isInitiated, isLive } from '../../lib/heist/state';

// Build Queue 850 (her words: "on the overview make it a full card based dahsboard directory where i can acess other
// things i need in cards and buttons"). Row 1: today's students. Row 2: the daily cards she named (create and assign
// work, Inbox and help, SEL check-ins). Row 3: every other tool. Row 4: Settings, behind her PIN. Credits at the foot
// (Build Queue 854).
interface CardProps { to: string; icon: string; title: string; text: string; count?: number; locked?: boolean }
function Card({ to, icon, title, text, count, locked }: CardProps) {
  return (
    <Link to={to} className={`th-card${locked ? ' locked' : ''}`}>
      <span className="th-card-icon"><TeacherIcon name={icon} size={22} /></span>
      <span className="th-card-body">
        <span className="th-card-title">{title}{count ? <span className="th-count">{count}</span> : null}</span>
        <span className="th-card-text">{text}</span>
      </span>
    </Link>
  );
}

export default function TeacherHome() {
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const helpPings = useStore((s) => s.helpPings);
  const offscreenReviews = useStore((s) => s.offscreenReviews);
  const selCheckIns = useStore((s) => s.selCheckIns);
  const students = useStore((s) => s.students);
  const open = useSettingsOpen();
  const heistCfg = useHeistConfig();
  const heistText = !isInitiated(heistCfg) ? 'Present the launch show to the class, then press Initiate Quest. Students see nothing until then.' : isLive(heistCfg) ? 'Live for students. Present the show again, or see progress and accusations.' : 'Paused. Turn it back on from the Holiday Heist page.';

  useEffect(() => { if (role !== 'teacher') setRole('teacher'); }, [role, setRole]);

  const inbox = helpPings.filter((h) => !h.resolved).length + offscreenReviews.filter((o) => !o.verified).length;
  const today = new Date().toDateString();
  const todays = selCheckIns.filter((c) => new Date(c.timestamp).toDateString() === today);
  const zoneLine = students
    .map((st) => {
      const last = todays.filter((c) => c.studentId === st.id).sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))[0];
      return last ? `${st.name}: ${SEL_ZONE_LABELS[last.zone]}` : null;
    })
    .filter(Boolean)
    .join(', ');

  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <h1 style={{ margin: 0 }}>Home</h1>

        <h2 className="th-section-title">Today</h2>
        <StudentCards compact />

        <h2 className="th-section-title">Holiday Heist</h2>
        <div className="th-grid big">
          <Card to="/teacher/holiday-heist/show" icon="play" title={isInitiated(heistCfg) ? 'Launch show' : 'Launch show and Initiate Quest'} text={heistText} />
          <Card to="/teacher/holiday-heist" icon="clipboard" title="Holiday Heist setup" text="Who plays, progress, accusations and the Grand Reveal." />
        </div>

        <h2 className="th-section-title">Daily</h2>
        <div className="th-grid big">
          <Card to="/teacher/assignments?create=1" icon="plus" title="Create an assignment" text="Make and assign work for Geoff and Xander." />
          <Card to="/teacher/inbox" icon="inbox" title="Inbox and help" text="Help requests, notes, and offscreen work to check." count={inbox} />
          <Card to="/teacher/sel-checkins" icon="smile" title="SEL check-ins" text={todays.length ? `Today: ${zoneLine || `${todays.length} check-ins`}` : 'No check-ins yet today.'} />
        </div>

        <h2 className="th-section-title">Tools</h2>
        <div className="th-grid">
          <Card to="/teacher/assignments" icon="clipboard" title="Assignments" text="Active, upcoming, past and drafts." />
          <Card to="/teacher/assignments?tab=question-sets" icon="library" title="Library" text="Question sets and activities." />
          <Card to="/teacher/assignments?tab=math" icon="calculator" title="Math" text="Bridges, Illustrative and Assessments." />
          <Card to="/teacher/academics/writing" icon="pencil" title="Writing" text="Grammar Gus boards." />
          <Card to="/teacher/academics/reading" icon="book" title="Reading" text="Gus's Library: read and respond." />
          <Card to="/teacher/scores" icon="chart" title="Scores" text="Quiz scores by student and subject." />
          <Card to="/teacher/question-reports" icon="file" title="Question reports" text="Every answer by game and by day." />
          <Card to="/teacher/reports/provider" icon="users" title="Provider reports" text="Reports for specialists, as PDF." />
          <Card to="/teacher/inbox?compose=1" icon="send" title="Message students" text="Send a message to the class." />
        </div>

        <h2 className="th-section-title">Settings</h2>
        <div className="th-grid">
          <Card to="/teacher/game" icon={open ? 'unlock' : 'lock'} title="Settings" text="Game play, Marketplace, Characters, World and student settings. Needs your PIN." locked />
        </div>

        <p className="th-foot"><Link to="/teacher/credits">Art and sound credits</Link></p>
      </div>
    </div>
  );
}
