import TeacherNav from '../../components/TeacherNav';
import { ProviderReports } from '../provider/ProviderView';

// Build Queue 849 (her words: "we have the provider portal right now, for now i want it to be like the main view"):
// the Service Provider reports now live inside the teacher view, Reports > Provider reports, with no separate password.
export default function ProviderReportsPage() {
  return (
    <div className="app-shell">
      <TeacherNav />
      <ProviderReports embedded onLock={() => { /* the teacher Exit button signs out */ }} />
    </div>
  );
}
