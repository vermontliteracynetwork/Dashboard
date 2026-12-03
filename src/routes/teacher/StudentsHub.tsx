import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import TeacherIcon from '../../components/TeacherIcon';
import { StylePortrait } from '../../style/StylePortrait';
import ChatPanel from '../../components/ChatPanel';
import type { StudentStatus } from '../../types';
import { setAssignmentsPaused, useAssignmentsPaused } from '../../lib/assignmentPause';
import { setTeacherPlay, useTeacherPlay } from '../../lib/playMode';

const STATUS_META: Record<StudentStatus, { label: string; dot: string }> = {
  'not-started': { label: 'Not started yet', dot: 'status-idle' },
  working: { label: 'Working', dot: 'status-working' },
  'done-for-day': { label: 'Done for today', dot: 'status-done' },
};

// Build Queue 850: one card per student, the daily controls only (Live View, Chat, Plan, Bank, Learn or Play mode,
// Pause assignments). Used on Home and on Students. Adding and deleting students is gone (her words: "remove adding
// other students as this is always just for Geoff and Xander").
export function StudentCards({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const store = useStore();
  const { students, studentStatus, helpPings } = store;
  const [chatStudentId, setChatStudentId] = useState<string | null>(null);
  return (
    <>
      {chatStudentId && <ChatPanel studentId={chatStudentId} role="teacher" onClose={() => setChatStudentId(null)} />}
      <div className="th-students">
        {students.map((st) => {
          const meta = STATUS_META[studentStatus(st.id)];
          const openPing = helpPings.find((h) => h.studentId === st.id && !h.resolved);
          return (
            <div key={st.id} className="t-card th-student">
              <div className="th-student-top">
                <span className="avatar-sm" style={{ width: 56, height: 56 }}><StylePortrait studentId={st.id} size={52} /></span>
                <div>
                  <div className="th-student-name">{st.name}</div>
                  <div className="th-student-meta">
                    <span className="row" style={{ gap: 6 }}><span className={`status-dot ${meta.dot}`} />{meta.label}</span>
                    <span className="row" style={{ gap: 4 }}><TeacherIcon name="flame" size={14} />{st.streak}-day streak</span>
                    {openPing && <span className="th-needs"><TeacherIcon name="hand" size={14} />Needs you</span>}
                  </div>
                </div>
              </div>
              <div className="th-actions">
                <button className="btn btn-sm" onClick={() => navigate(`/teacher/live/${st.id}`)}><TeacherIcon name="monitor" size={16} />Live View</button>
                <button className="btn btn-sm" onClick={() => setChatStudentId(st.id)}><TeacherIcon name="chat" size={16} />Chat</button>
                <button className="btn btn-sm" onClick={() => navigate(`/teacher/lesson-plan/${st.id}`)}><TeacherIcon name="clipboard" size={16} />Plan</button>
                <button className="btn btn-sm" onClick={() => navigate(`/teacher/bank/${st.id}`)}><TeacherIcon name="wallet" size={16} />Bank</button>
              </div>
              {!compact && (
                <div className="th-actions">
                  <ModeSwitch studentId={st.id} name={st.name} />
                  <PauseButton studentId={st.id} name={st.name} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export default function StudentsHub() {
  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <h1>Students</h1>
        <StudentCards />
      </div>
    </div>
  );
}

// Build Queue 730: two halves, exactly one always picked. Learn keeps the usual rules; Play opens Play mode for this
// student for the rest of today.
export function ModeSwitch({ studentId, name }: { studentId: string; name: string }) {
  const play = useTeacherPlay(studentId);
  return (
    <div className="mode-switch" role="radiogroup" aria-label={`${name}: Learn mode or Play mode`}>
      <button type="button" role="radio" aria-checked={!play} className={`btn btn-sm${!play ? ' btn-primary' : ''}`} onClick={() => setTeacherPlay(studentId, false)}
        title={`Learn mode for ${name}: the usual rules (Learn is required Monday to Friday, 7am to 3pm).`}>Learn mode</button>
      <button type="button" role="radio" aria-checked={play} className={`btn btn-sm${play ? ' btn-primary' : ''}`} onClick={() => setTeacherPlay(studentId, true)}
        title={`Play mode for ${name} for the rest of today: games run with no questions.`}>Play mode</button>
    </div>
  );
}

// Build Queue 593: pause every current assignment for this student so they can just play, and resume when ready.
export function PauseButton({ studentId, name }: { studentId: string; name: string }) {
  const paused = useAssignmentsPaused(studentId);
  return (
    <button className={`btn btn-sm${paused ? ' btn-primary' : ''}`} title={paused ? `${name}'s assignments are paused. Click to turn them back on.` : `Pause all of ${name}'s current assignments so they can just play.`} onClick={() => setAssignmentsPaused(studentId, !paused)}>
      <TeacherIcon name={paused ? 'play' : 'pause'} size={16} />{paused ? 'Resume assignments' : 'Pause assignments'}
    </button>
  );
}
