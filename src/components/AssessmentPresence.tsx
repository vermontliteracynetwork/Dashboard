import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../store/store';
import { getActiveTest } from '../lib/assessmentBreak';
import { startPresence } from '../lib/assessmentPresence';
import { placeOf } from './GameReportBubble';

// Build Queue 830: mounted once for the whole app. While this student has an assessment going (in it, or on its
// break), tell the teacher's live view where they are.
export default function AssessmentPresence() {
  const studentId = useStore((s) => s.currentStudentId);
  const loc = useLocation();
  const where = useRef({ route: loc.pathname, place: placeOf(loc.pathname) });
  where.current = { route: loc.pathname, place: placeOf(loc.pathname) };
  const active = getActiveTest();
  const on = !!studentId && !!active && active.studentId === studentId;
  useEffect(() => {
    if (!on || !studentId) return;
    return startPresence(studentId, () => where.current);
  }, [on, studentId]);
  return null;
}
