import { useEffect, useState } from 'react';
import { DAILY_GOAL, useEngineRightToday } from '../lib/dailyGoal';
import { schoolHours, SCHOOL_START_HOUR } from '../lib/learnPlay';
import { breakAt, useBreaks } from '../lib/schoolBreaks';
import { schoolClock, serverNow } from '../lib/serverClock';
import { useTeacherPlay } from '../lib/playMode';

// Build Queues 992 and 994: one line on the Computer saying where the student is with today's Daily Goal (30 right
// answers from the adaptive engine on a school day opens Play for the rest of the day), or that it is a break.
export default function DailyGoalCard({ sid }: { sid: string }) {
  const right = useEngineRightToday(sid);
  const breaks = useBreaks();
  const teacherPlay = useTeacherPlay(sid);
  const [, setTick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setTick((n) => n + 1), 60_000); return () => window.clearInterval(t); }, []);
  const now = serverNow();
  const brk = breakAt(now, breaks);
  const { day } = schoolClock(now);
  const schoolDay = day >= 1 && day <= 5;
  let text: string;
  if (brk) text = `${brk.label}: games start in Play mode. Switch a game to Learn mode to earn money.`;
  else if (!schoolDay) text = 'Weekend: games start in Play mode. Switch a game to Learn mode to earn money.';
  else if (right >= DAILY_GOAL) text = `Daily Goal done: ${DAILY_GOAL} right answers! Play mode is open for the rest of the school day.`;
  else if (teacherPlay) text = 'Your teacher turned on Play mode today.';
  else text = `Daily Goal: ${right} of ${DAILY_GOAL} right answers. Then Play mode opens for the rest of the school day.`;
  const pct = Math.min(1, right / DAILY_GOAL);
  const showBar = !brk && schoolDay && !teacherPlay;
  const before = schoolDay && !brk && !schoolHours(now, breaks) && schoolClock(now).hour < SCHOOL_START_HOUR;
  return (
    <div className="dk-goal" role="status">
      <span>{before ? `School time starts at ${SCHOOL_START_HOUR}am. ${text}` : text}</span>
      {showBar && <span className="dk-goal-bar" aria-hidden="true"><i style={{ width: `${pct * 100}%` }} /></span>}
    </div>
  );
}
