import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import { speak } from '../../components/ReadAloud';
import { PlacementRunner, usePlacementBank, type SavedPlacement } from './PlacementTask';
import { DEFAULT_CHECKIN_SETTINGS, breakLengths, placementOwner } from '../../lib/mathPlacement';
import { isFresh, readCode, writeCode, type AssessmentCode } from '../../lib/assessmentCodes';
import { getActiveTest, setActiveTest, startBreak, takeBreakReturn, type BreakOption } from '../../lib/assessmentBreak';
import { startScreenShare } from '../../lib/screenShare';
import { useControlReceiver } from '../../lib/liveControl';
import TeacherOverlay from '../../components/TeacherOverlay';
import './PlacementTask.css';

// Build Queue 785: "Assessments", an app on the student Computer. A simple
// window with a join code field; after the code, the student waits until the
// teacher presses Start test, then question 1 appears in Quiz Mode's look.

type Stage = 'code' | 'pick' | 'waiting' | 'test' | 'resume' | 'done';

// Build Queue 808: every answer is also kept on this device, so a closed app, a lost connection or a lock out
// never loses a question. The saved copy with more answers wins, and goes back up to the class data.
const backupKey = (id: string) => `mp-backup-${id}`;
function writeBackup(id: string, look: SavedPlacement) {
  try { localStorage.setItem(backupKey(id), JSON.stringify(look)); } catch { /* private mode */ }
}
function readBackup(id: string): SavedPlacement | null {
  try { return JSON.parse(localStorage.getItem(backupKey(id)) ?? 'null'); } catch { return null; }
}
function bestSaved(server: SavedPlacement, local: SavedPlacement | null): SavedPlacement {
  if (!local?.current || local.current.finishedAt) return server;
  const done = (server.sessions ?? []).some((s) => s.id === local.current!.id);
  if (done) return server;
  if (!server.current || (server.current.id === local.current.id && local.current.answers.length > server.current.answers.length)) return { ...server, current: local.current };
  return server;
}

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
  const [pending, setPending] = useState<{ option: BreakOption; at: number; minutes?: number } | null>(null);
  const [closeBoard, setCloseBoard] = useState(0);

  // Build Queue 827 (her words: "student should always go to join screen ... it should never load the old assessment"):
  // the app opens on the join screen. The one exception is coming straight back from a break in the same test.
  // An old test left on this iPad is cleared; it comes back only when the student types its code again.
  useEffect(() => {
    if (!student) return;
    const active = getActiveTest();
    const fromBreak = takeBreakReturn();
    if (active && fromBreak && active.studentId === student.id) {
      readCode(active.code).then((c) => {
        if (c?.status === 'started' && c.joined?.studentId === student.id) { joined.current = c; setStage('resume'); }
        else setActiveTest(null);
      });
      return;
    }
    setActiveTest(null);
    // clear any old unfinished test made before join codes were kept with it
    const cur = (row?.look as SavedPlacement | undefined)?.current;
    // Build Queue 838: kept as stopped early, never deleted
    if (cur && !cur.code) {
      const look = (row?.look ?? {}) as SavedPlacement;
      const sessions = cur.answers.length ? [...(look.sessions ?? []), { ...cur, stoppedAt: new Date().toISOString(), currentId: undefined }] : look.sessions ?? [];
      mergeStyleRow(placementOwner(student.id), { current: null, sessions });
      writeBackup(student.id, { ...look, current: undefined, sessions });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.id]);

  useEffect(() => {
    if ((stage === 'test' || stage === 'resume') && joined.current && student) setActiveTest({ code: joined.current.code, studentId: student.id });
  }, [stage, student]);

  // Build Queue 791: the teacher sees a real picture of this screen while the test runs
  const testing = stage === 'test' || stage === 'resume';
  useEffect(() => {
    if (!testing || !student) return;
    return startScreenShare(student.id);
  }, [testing, student?.id]);
  // Build Queue 804 and 806: the teacher's live view can change the settings, freeze, draw and tap
  const ctl = useControlReceiver(testing && student ? student.id : null);

  // the teacher's break timer
  useEffect(() => {
    if (!pending || !joined.current || !student) return;
    const c = joined.current.code;
    // Build Queue 861: the break length comes from the settings (or the student's pick), so the break starts now
    if (pending.minutes && pending.minutes > 0) {
      const p = pending; setPending(null);
      const endsAt = new Date(Date.now() + p.minutes! * 60000).toISOString();
      mergeStyleRow(placementOwner(student.id), { live: { value: '', locked: false, tools: [], onBreak: { choice: p.option.title, endsAt }, at: new Date().toISOString() } });
      startBreak({ code: c, studentId: student.id, choice: p.option.kind, option: p.option, startedAt: Date.now(), minutes: p.minutes! });
      navigate(p.option.route);
      return;
    }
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

  // Build Queue 888: a shared code shows a button for each student on it
  const [group, setGroup] = useState<AssessmentCode | null>(null);
  useEffect(() => {
    if (stage !== 'pick' || !group) return;
    const t = window.setInterval(async () => {
      const now = await readCode(group.code);
      if (!now || now.status === 'closed') { setGroup(null); setStage('code'); setErr('Your teacher closed that code. Ask for a new one.'); return; }
      if (now.group) setGroup(now);
    }, 2000);
    return () => window.clearInterval(t);
  }, [stage, group?.code]);

  const join = async (typed = code) => {
    if (!student || typed.length !== 4 || busy) return;
    setBusy(true);
    setErr('');
    const c = await readCode(typed);
    setBusy(false);
    if (!c || c.status === 'closed' || !isFresh(c)) { setErr('That code did not work. Check the code with your teacher.'); return; }
    if (c.group) {
      setGroup(c);
      setStage('pick');
      speak('Tap your name.', tts);
      return;
    }
    if (c.forStudentId && c.forStudentId !== student.id) { setErr(group ? 'That is not your name. Tap your own name.' : 'That code is for someone else. Ask your teacher for your own code.'); return; }
    if (c.joined && c.joined.studentId !== student.id) { setErr('Someone else already joined with that code. Ask your teacher for your own code.'); return; }
    const next = { ...c, joined: { studentId: student.id, name: student.name, at: new Date().toISOString() } };
    writeCode(next);
    joined.current = next;
    setStage(c.status === 'started' ? 'resume' : 'waiting');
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
    const server = (row?.look ?? {}) as SavedPlacement;
    const saved = bestSaved(server, readBackup(student.id));
    const base = ctl?.settings ?? joined.current?.settings;
    return (
      <>
      <TeacherOverlay ctl={ctl} />
      <PlacementRunner
        student={student}
        bank={bank}
        saved={saved}
        autoStart
        code={joined.current?.code}
        allowLeave={!!ctl?.allowLeave}
        closeBoardSignal={closeBoard}
        onBreakChoice={(o, minutes) => setPending(o ? { option: o, at: Date.now(), minutes } : null)}
        settings={{ ...DEFAULT_CHECKIN_SETTINGS, ...base, supports: { ...DEFAULT_CHECKIN_SETTINGS.supports, ...base?.supports }, breakChoices: { ...DEFAULT_CHECKIN_SETTINGS.breakChoices, ...base?.breakChoices } }}
        onLive={(l) => mergeStyleRow(placementOwner(student.id), { live: l })}
        onSave={(next) => {
          const patch = { current: next.current ?? null, sessions: next.sessions ?? saved.sessions ?? [] };
          writeBackup(student.id, patch as SavedPlacement);
          mergeStyleRow(placementOwner(student.id), patch);
        }}
        onFinish={async () => {
          if (joined.current) writeCode({ ...((await readCode(joined.current.code)) ?? joined.current), status: 'closed' });
          setActiveTest(null);
          close();
        }}
        onExit={() => {
          // Build Queue 827: leaving asks first; coming back needs the code again. Build Queue 904: only reachable when the
          // test is finished or the teacher pressed Let them leave
          if (!window.confirm('Leave the assessment? To come back, you will type the code again.')) return;
          setActiveTest(null);
          close();
        }}
      />
      </>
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
          ) : stage === 'pick' && group ? (
            <>
              <div className="mp-prompt-row">
                <h2 className="mp-title">Tap your name</h2>
                <button type="button" className="mp-listen" onClick={() => speak('Tap your name.', tts)}>Listen</button>
              </div>
              {err && <p className="as-err" role="alert">{err}</p>}
              <div className="as-names">
                {(group.group ?? []).map((g) => (
                  <button key={g.code} type="button" className="mp-key as-name" disabled={busy} onClick={() => join(g.code)}>{g.name}</button>
                ))}
              </div>
              <button type="button" className="mp-idk" onClick={() => { setGroup(null); setErr(''); setCode(''); setStage('code'); }}>Back to the code</button>
            </>
          ) : (
            <>
              <div className="mp-prompt-row">
                <h2 className="mp-title">You're in!</h2>
                <button type="button" className="mp-listen" onClick={() => speak('You are in! Wait for your teacher to press start.', tts)}>Listen</button>
              </div>
              <p className="mp-text-lg">Wait for your teacher to press Start. Your first question will show up here.</p>
              {/* Build Queue 888: the settings their teacher picked for them */}
              {joined.current?.settings && (() => {
                const s = joined.current.settings;
                const mins = breakLengths(s);
                return (
                  <ul className="as-mine" aria-label="Your test">
                    <li>{s.maxItems} questions</li>
                    <li>{s.breakEvery >= 3 ? `A break every ${s.breakEvery} questions (${mins.length > 1 ? `${mins[0]} to ${mins[mins.length - 1]}` : mins[0]} ${mins[mins.length - 1] === 1 ? 'minute' : 'minutes'})` : 'No breaks'}</li>
                    {s.readQuestion && <li>Questions are read aloud</li>}
                  </ul>
                );
              })()}
              <div className="as-wait" aria-hidden><span /><span /><span /></div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
