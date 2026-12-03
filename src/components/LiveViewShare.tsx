import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../store/store';
import { useBeingWatched } from '../lib/liveWatch';
import { startScreenShare } from '../lib/screenShare';
import { useControlReceiver } from '../lib/liveControl';
import TeacherOverlay from './TeacherOverlay';

// Build Queue 855: on every student screen, while the teacher's Live View is open, send her a real picture of the
// screen every 1.5 seconds (her answer: "Sure") and follow her freeze, drawing and taps. The Assessments app already
// does this for its own test, so it is left to that screen there.
export default function LiveViewShare() {
  const role = useStore((s) => s.role);
  const studentId = useStore((s) => s.currentStudentId);
  const { pathname } = useLocation();
  const own = pathname.startsWith('/student/assessments');
  const id = role === 'student' && studentId && !own ? studentId : null;
  const watched = useBeingWatched(id);
  useEffect(() => {
    if (!watched || !id) return;
    return startScreenShare(id);
  }, [watched, id]);
  const ctl = useControlReceiver(watched ? id : null);
  if (!watched) return null;
  return <TeacherOverlay ctl={ctl} />;
}
