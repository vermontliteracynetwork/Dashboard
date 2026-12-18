import { useEffect, useState } from 'react';
import { MenuItems } from '../../lib/mainMenu';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import Onboarding from '../../components/Onboarding';
import HelpOverlay from '../../components/HelpOverlay';
import StepGuide from '../../components/StepGuide';
import { todayISO } from '../../lib/dates';
import DailySpinWheel from '../../components/DailySpinWheel';
import ToolsPanel from '../../components/ToolsPanel';
import WhatsNewBook from '../../components/WhatsNewBook';
import { useStreakCardDue } from '../../components/StreakLayer';
import { hasUnseenChangelog } from '../../lib/changelog';
import MusicPicker from '../../components/MusicPicker';
import Desktop from '../../components/desktop/Desktop';
import GiftCelebration from '../../components/GiftCelebration';
import { refundArcadeCoins } from '../../lib/arcadeCoins';

export default function StudentHome() {
  const navigate = useNavigate();
  const [showMusic, setShowMusic] = useState(false);
  const currentStudentId = useStore((s) => s.currentStudentId);
  const students = useStore((s) => s.students);
  const logoutStudent = useStore((s) => s.logoutStudent);
  const hydrated = useStore((s) => s.hydrated);
  const applyTodaysScheduleIfNeeded = useStore((s) => s.applyTodaysScheduleIfNeeded);
  const [showHelp, setShowHelp] = useState(false);
  const [showWhatNow, setShowWhatNow] = useState(false);
  const [showSpinWheel, setShowSpinWheel] = useState(false);
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [, setTick] = useState(0);

  const student = students.find((s) => s.id === currentStudentId);
  // Build Queue 1002: Arcade Coins are retired; any left are changed back into bank money once
  const arcadeLeft = useStore((s) => ((s.styleLooks.find((r) => r.ownerId === `arcade:${currentStudentId}`)?.look as { coins?: number } | undefined)?.coins ?? 0));
  useEffect(() => { if (currentStudentId && arcadeLeft > 0) refundArcadeCoins(currentStudentId); }, [currentStudentId, arcadeLeft]);

  useEffect(() => {
    if (!currentStudentId) navigate('/student/login');
  }, [currentStudentId, navigate]);

  // Refreshes today's plan from the weekly schedule (if any template is
  // assigned to today) the first time this student is seen on a new day.
  useEffect(() => {
    if (hydrated && currentStudentId) applyTodaysScheduleIfNeeded(currentStudentId);
  }, [hydrated, currentStudentId, applyTodaysScheduleIfNeeded]);

  // Ticks once a second so the analog clock widget stays live.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Build Queue 848 (her words: "on launch, students should launch to their computer dashboard"): the Computer is
  // where every student starts now, so the arrival greetings that used to wait for Town Square happen here, one at a
  // time: the Daily Streak card first (StreakLayer), then What's New if something new shipped, then the Daily Spin.
  const streakDue = useStreakCardDue();
  const onboardedIds = useStore((s) => s.onboardedIds);
  const [greeted, setGreeted] = useState<{ news: boolean; spin: boolean }>({ news: false, spin: false });
  const me = students.find((s) => s.id === currentStudentId);
  useEffect(() => {
    if (!me || streakDue || showWhatsNew || showSpinWheel) return;
    if (!greeted.news) {
      setGreeted((g) => ({ ...g, news: true }));
      if (hasUnseenChangelog(me.lastSeenChangelogId)) { setShowWhatsNew(true); return; }
    }
    if (!greeted.spin) {
      setGreeted((g) => ({ ...g, spin: true }));
      if (onboardedIds.includes(me.id) && (me.lastSpinDate !== todayISO() || me.bonusSpinAvailable)) setShowSpinWheel(true);
    }
  }, [me, streakDue, showWhatsNew, showSpinWheel, greeted, onboardedIds]);

  if (!student) return null;

  // Build Queue 858 + 866 (2026-12-03): the Computer is a widget dashboard now (no laptop frame, no address bar), with
  // the Christmas takeover in December. Math, Literacy, Mail, Chat and Badges are off it; Arcade games can be added
  // one by one in Edit.
  return (
    <>
      <Desktop student={student} onMusic={() => setShowMusic(true)} onWhatsNew={() => setShowWhatsNew(true)} onSpin={() => setShowSpinWheel(true)} />
      <ToolsPanel student={student} subject="both" />
      <Onboarding studentId={student.id} />
      {/* Build Queue 996: a gift from the teacher plays its celebration once the welcome screens are closed */}
      {!showWhatsNew && !showSpinWheel && !streakDue && <GiftCelebration />}
      {showHelp && <HelpOverlay studentId={student.id} onClose={() => setShowHelp(false)} />}
      {showWhatNow && (
        <div className="overlay-backdrop" onClick={() => setShowWhatNow(false)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack">
              <h2 style={{ margin: 0 }}>What do I do?</h2>
              <StepGuide
                steps={[
                  { id: '1', icon: '👉', text: 'Tap a widget to open it' },
                  { id: '2', icon: '✏️', text: 'Tap Edit to move, resize, add or take off widgets' },
                  { id: '3', icon: '📅', text: 'Tap My day to plan your day' },
                ]}
              />
              <button className="btn btn-primary btn-lg" style={{ alignSelf: 'center' }} onClick={() => setShowWhatNow(false)}>Got it!</button>
            </div>
          </div>
        </div>
      )}
      {showSpinWheel && <DailySpinWheel studentId={student.id} onClose={() => setShowSpinWheel(false)} />}
      {showWhatsNew && <WhatsNewBook studentId={student.id} onClose={() => setShowWhatsNew(false)} />}
      {showMusic && <MusicPicker onClose={() => setShowMusic(false)} />}
      {/* Build Queue 224: What now? and Help live in the one main menu, not their own floating circles. */}
      <MenuItems items={[
        { id: 'help', icon: '🧘', label: 'Help / Break', bg: '#fb923c', order: 10, onSelect: () => setShowHelp(true) },
        { id: 'whatnow', icon: '❓', label: 'What now?', bg: '#c2953f', order: 11, onSelect: () => setShowWhatNow(true) },
        { id: 'logout', icon: '👋', label: 'Log out', bg: '#868e96', order: 12, onSelect: () => { logoutStudent(); navigate('/'); } },
      ]} />
    </>
  );
}
