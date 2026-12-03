import TeacherNav from '../../components/TeacherNav';
import GusBoardsPanel from './GusBoardsPanel';
import GusLibraryPanel from '../../games/grammarGus/reading/GusLibraryPanel';
import GusReportPanel from '../../games/grammarGus/ui/GusReportPanel';

// Build Queue 850: Grammar Gus's academic parts moved out of Game (a settings page) into Academics and Reports.
function Page({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  );
}
export function WritingPage() { return <Page title="Writing"><GusBoardsPanel /></Page>; }
export function ReadingPage() { return <Page title="Reading"><GusLibraryPanel /></Page>; }
export function GusReportPage() { return <Page title="Grammar Gus report"><GusReportPanel /></Page>; }
