import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import { speak } from '../../components/ReadAloud';
import { PlacementRunner, usePlacementBank, type SavedPlacement } from './PlacementTask';
import { DEFAULT_CHECKIN_SETTINGS, placementOwner } from '../../lib/mathPlacement';
import { isFresh, readCode, writeCode, type AssessmentCode } from '../../lib/assessmentCodes';
import { getActiveTest, setActiveTest, startBreak, type BreakOption } from '../../lib/assessmentBreak';
import { startScreenShare } from '../../lib/screenShare';
import './PlacementTask.css';

// Build Queue 785: "Assessments", an app on the student Computer. A simple
// window with a join code field; after the code, the student waits until the
// teacher presses Start test, then question 1 appears in Quiz Mode's look.

type Stage = 'code' | 'waiting' | 'test' | 'resume' | 'done';

export default function AssessmentsApp() {
  const navigate = useNavigate();
  const student = useStore((s) => s.students.find((st) => st.id === s.currentStudentId));
  const row = useStore((s) => (student ? s.styleLooks.find((r) => r.ownerId === placementOwner(student.id)) : undefined));
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  const { bank, failed } = usePlacementBank();
  const [stage, setStage] = useState<Stage>('code');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const joined = useRef<AssessmentCode | null>(null);
  const tts = student?.ttsSettings;
  // Build Queue 789: a break picked on the choice board, waiting for the teacher's timer
  const [pending, setPending] = useState<{ option: BreakOption; at: number } | null>(null);
  const [closeBoard, setCloseBoard] = useState(0);

  // back from a break (or the app reopened mid test): pick the same test back up at the next question
  useEffect(() => {
    const active = getActiveTest();
    if (!active || !student || active.studentId !== student.id) return;
    readCode(active.code).then((c) => {
      if (c?.status === 'started' && c.joined?.studentId === student.id) { joined.current = c; setStage('resume'); }
      else setActiveTest(null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.id]);

  useEffect(() => {
    if (stage === 'test' && joined.current && student) setActiveTest({ code: joined.current.code, studentId: student.id });
  }, [stage, student]);

  // Build Queue 791: the teacher sees a real picture of this screen while the test runs
  const testing = stage === 'test' || stage === 'resume';
  useEffect(() => {
    if (!testing || !student) return;
    return startScreenShare(student.id);
  }, [testing, student?.id]);

  // the teacher's break timer
  useEffect(() => {
    if (!pending || !joined.current || !student) return;
    const c = joined.current.code;
    const t = window.setInterval(async () => {
      const now = await readCode(c);
      const b = now?.break;
      if (!b || Date.parse(b.setAt) < pending.at) return;
      window.clearInterval(t);
      setPending(null);
      if (b.minutes <= 0) { setCloseBoard((n) => n + 1); speak('No break right now. Let us keep going.', tts); return; }
      const endsAt = new Date(Date.now() + b.minutes * 60000).toISOString();
      mergeStyleRow(placementOwner(student.id), { live: { value: '', locked: false, tools: [], onBreak: { choice: pending.option.title, endsAt }, at: new Date().toISOString() } });
      startBreak({ code: c, studentId: student.id, choice: pending.option.kind, option: pending.option, startedAt: Date.now(), minutes: b.minutes });
      navigate(pending.option.route);
    }, 1500);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, student?.id]);

  // while waiting, check every 1.5 seconds for the teacher's Start test
  useEffect(() => {
    if (stage !== 'waiting' || !joined.current) return;
    const c = joined.current.code;
    const t = window.setInterval(async () => {
      const now = await readCode(c);
      if (now?.status === 'started' && now.joined?.studentId === student?.id) { joined.current = now; setStage('test'); }
      if (now?.status === 'closed') { setStage('code'); setErr('Your teacher closed that code. Ask for a new one.'); }
    }, 1500);
    return () => window.clearInterval(t);
  }, [stage, student?.id]);

  const join = async () => {
    if (!student || code.length !== 4 || busy) return;
    setBusy(true);
    setErr('');
    const c = await readCode(code);
    setBusy(false);
    if (!c || c.status === 'closed' || !isFresh(c)) { setErr('That code did not work. Check the code with your teacher.'); return; }
    if (c.joined && c.joined.studentId !== student.id) { setErr('Someone else already joined with that code. Ask your teacher for your own code.'); return; }
    const next = { ...c, joined: { studentId: student.id, name: student.name, at: new Date().toISOString() } };
    writeCode(next);
    joined.current = next;
    setStage(c.status === 'started' ? 'test' : 'waiting');
    speak('You are in! Wait for your teacher to press start.', tts);
  };

  // a physical keyboard works too
  useEffect(() => {
    if (stage !== 'code') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) setCode((c) => (c + e.key).slice(0, 4));
      else if (e.key === 'Backspace') setCode((c) => c.slice(0, -1));
      else if (e.key === 'Enter') join();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!student) return null;
  const close = () => navigate('/student/home');

  if (stage === 'test' || stage === 'resume') {
    if (failed) return <div className="mp-screen"><div className="mp-main"><div className="mp-card"><p className="mp-text-lg">The questions did not load. Tell your teacher.</p></div></div></div>;
    if (!bank) return null;
    const saved = (row?.look ?? {}) as SavedPlacement;
    return (
      <PlacementRunner
        student={student}
        bank={bank}
        saved={saved}
        autoStart={stage === 'test'}
        closeBoardSignal={closeBoard}
        onBreakChoice={(o) => setPending(o ? { option: o, at: Date.now() } : null)}
        settings={{ ...DEFAULT_CHECKIN_SETTINGS, ...joined.current?.settings, supports: { ...DEFAULT_CHECKIN_SETTINGS.supports, ...joined.current?.settings?.supports } }}
        onLive={(l) => mergeStyleRow(placementOwner(student.id), { live: l })}
        onSave={(next) => mergeStyleRow(placementOwner(student.id), { current: next.current ?? null, sessions: next.sessions ?? saved.sessions ?? [] })}
        onFinish={async () => {
          if (joined.current) writeCode({ ...((await readCode(joined.current.code)) ?? joined.current), status: 'closed' });
          setActiveTest(null);
          close();
        }}
        onExit={close}
      />
    );
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'erase', '0', 'Join'];
  return (
    <div className="mp-screen">
      <div className="mp-topbar">
        <button type="button" className="mp-close" aria-label="Close" title="Close" onClick={close}>✕</button>
        <span className="mp-who">Assessments</span>
      </div>
      <div className="mp-main">
        <div className="mp-card as-card">
          {stage === 'code' ? (
            <>
              <div className="mp-prompt-row">
                <h2 className="mp-title">Type your join code</h2>
                <button type="button" className="mp-listen" onClick={() => speak('Type the join code your teacher gives you, then tap Join.', tts)}>Listen</button>
              </div>
              <div className="as-code" aria-live="polite" aria-label="Join code">
                {[0, 1, 2, 3].map((i) => <span key={i} className={code[i] ? 'on' : ''}>{code[i] ?? ''}</span>)}
              </div>
              {err && <p className="as-err" role="alert">{err}</p>}
              <div className="as-pad">
                {keys.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`mp-key ${k === 'Join' ? 'as-join' : ''}`}
                    disabled={k === 'Join' && (code.length !== 4 || busy)}
                    onClick={() => (k === 'erase' ? setCode((c) => c.slice(0, -1)) : k === 'Join' ? join() : setCode((c) => (c + k).slice(0, 4)))}
                  >
                    {k === 'Join' && busy ? '...' : k}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="mp-prompt-row">
                <h2 className="mp-title">You're in!</h2>
                <button type="button" className="mp-listen" onClick={() => speak('You are in! Wait for your teacher to press start.', tts)}>Listen</button>
              </div>
              <p className="mp-text-lg">Wait for your teacher to press Start. Your first question will show up here.</p>
              <div className="as-wait" aria-hidden><span /><span /><span /></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
