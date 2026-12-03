import TeacherNav from '../../components/TeacherNav';
import { CREDITS } from '../../lib/credits';

// Build Queue 854: the licensing credits on their own page (Settings > Credits, and the link at the bottom of Home).
export default function CreditsPage() {
  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <h1>Credits</h1>
        <p className="t-muted" style={{ margin: 0 }}>Art, models and sounds used in the game, with the credit each license asks for.</p>
        <table className="t-table">
          <thead><tr><th style={{ width: 200 }}>Used in</th><th>Credit</th></tr></thead>
          <tbody>
            {CREDITS.map((c) => <tr key={c.credit}><td>{c.what}</td><td>{c.credit}</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
