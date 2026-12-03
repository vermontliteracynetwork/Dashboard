import { useState } from 'react';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import { StylePortrait } from '../../style/StylePortrait';
import { SEL_ZONE_LABELS, SEL_ZONE_FACE } from '../../lib/selZones';
import { resolveGameReport, useAllGameReports, type GameReport } from '../../lib/gameReports';
import { formatMoney } from '../../lib/money';
import AzaleaLog from '../../components/AzaleaLog';
import GameBuilderLog from '../../components/GameBuilderLog';
import { RECEIPT_TO, isPrizeReceipt, mailtoFor } from '../../lib/prizeReceipts';
import ClassMessageComposer from '../../components/ClassMessageComposer';

type InboxItem =
  | { kind: 'help'; id: string; studentId: string; timestamp: string; done: boolean }
  | {
      kind: 'selNote';
      id: string;
      studentId: string;
      timestamp: string;
      done: boolean;
      zone: 'blue' | 'yellow';
      emotion: string;
      noteText?: string;
    }
  | {
      kind: 'offscreen';
      id: string;
      studentId: string;
      timestamp: string;
      done: boolean;
      taskTitle: string;
      subject: string;
      photoUrl?: string;
    }
  | {
      kind: 'feedback';
      id: string;
      studentId: string;
      timestamp: string;
      done: boolean;
      category: string;
      subcategoryLabel?: string;
      customLabel?: string;
      text: string;
    }
  | { kind: 'gameReport'; id: string; studentId: string; timestamp: string; done: boolean; report: GameReport }
  | {
      kind: 'quizStruggle';
      id: string;
      studentId: string;
      timestamp: string;
      done: boolean;
      subject: string;
      taskTitle: string;
      questionPrompt: string;
    };

export default function ReviewInbox() {
  const students = useStore((s) => s.students);
  const offscreenReviews = useStore((s) => s.offscreenReviews);
  const helpPings = useStore((s) => s.helpPings);
  const studentFeedback = useStore((s) => s.studentFeedback);
  const quizStruggles = useStore((s) => s.quizStruggles);
  const selCheckIns = useStore((s) => s.selCheckIns);
  const verifyOffscreen = useStore((s) => s.verifyOffscreen);
  const resolveHelp = useStore((s) => s.resolveHelp);
  const resolveFeedback = useStore((s) => s.resolveFeedback);
  const resolveQuizStruggle = useStore((s) => s.resolveQuizStruggle);
  const resolveSelCheckIn = useStore((s) => s.resolveSelCheckIn);
  const gameReports = useAllGameReports();
  // Build Queue 394: prize receipts (real-life prizes a grown-up hands over), newest first, with a Given check.
  const transactions = useStore((s) => s.transactions);
  const styleLooks = useStore((s) => s.styleLooks);
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  const given = ((styleLooks.find((r) => r.ownerId === 'prize-receipts')?.look as { given?: string[] } | undefined)?.given) ?? [];
  const receipts = transactions.filter(isPrizeReceipt).slice(0, 40);
  const toggleGiven = (id: string) => mergeStyleRow('prize-receipts', { given: given.includes(id) ? given.filter((x) => x !== id) : [...given, id] });

  const nameFor = (id: string) => students.find((s) => s.id === id)?.name ?? 'Unknown';
  const [zoomedPhoto, setZoomedPhoto] = useState<string | null>(null);
  const [view, setView] = useState<'all' | 'azalea' | 'builder'>('all');
  const [composeOpen, setComposeOpen] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('compose') === '1');

  const items: InboxItem[] = [
    ...helpPings.map((h): InboxItem => ({ kind: 'help', id: h.id, studentId: h.studentId, timestamp: h.timestamp, done: h.resolved })),
    ...offscreenReviews.map((o): InboxItem => ({
      kind: 'offscreen',
      id: o.id,
      studentId: o.studentId,
      timestamp: o.timestamp,
      done: o.verified,
      taskTitle: o.taskTitle,
      subject: o.subject,
      photoUrl: o.photoUrl,
    })),
    ...studentFeedback.map((f): InboxItem => ({
      kind: 'feedback',
      id: f.id,
      studentId: f.studentId,
      timestamp: f.createdAt,
      done: f.resolved,
      category: f.category,
      subcategoryLabel: f.subcategoryLabel,
      customLabel: f.customLabel,
      text: f.text,
    })),
    ...quizStruggles.map((q): InboxItem => ({
      kind: 'quizStruggle',
      id: q.id,
      studentId: q.studentId,
      timestamp: q.timestamp,
      done: q.resolved,
      subject: q.subject,
      taskTitle: q.taskTitle,
      questionPrompt: q.questionPrompt,
    })),
    ...gameReports.map((r): InboxItem => ({ kind: 'gameReport', id: r.id, studentId: r.studentId, timestamp: r.at, done: !!r.resolved, report: r })),
    // Zones of Regulation check-in (docs/ZONES_OF_REGULATION_CHECKIN.md §5):
    // only Blue/Yellow land here — Red reuses the help-ping full-screen
    // alert above instead (recordSelCheckIn/completeSelRecheck in store.ts),
    // so it's deliberately excluded from this normal-priority list.
    ...selCheckIns
      .filter((c) => c.zone === 'blue' || c.zone === 'yellow')
      .map((c): InboxItem => ({
        kind: 'selNote',
        id: c.id,
        studentId: c.studentId,
        timestamp: c.timestamp,
        done: c.inboxResolved ?? false,
        zone: c.zone as 'blue' | 'yellow',
        emotion: c.energy ? `${c.emotion}, ${c.energy} energy` : c.emotion,
        noteText: c.noteText,
      })),
  ].sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

  const CATEGORY_LABEL: Record<string, string> = { gameplay: 'Game Play', visuals: 'Visuals & Design', assignments: 'Assignments & Focuses', other: 'Other', wishlist: 'Wishlist' };

  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <div className="cm-inbox-head"><h1>Inbox</h1><button type="button" className="btn btn-primary" onClick={() => setComposeOpen(true)}>Message students</button></div>
        {composeOpen && <ClassMessageComposer onClose={() => setComposeOpen(false)} />}
        <div className="az-log-tabs big" role="tablist">
          <button type="button" role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>Everything</button>
          <button type="button" role="tab" aria-selected={view === 'azalea'} className={view === 'azalea' ? 'on' : ''} onClick={() => setView('azalea')}>Azalea's log (bugs and ideas)</button>
          <button type="button" role="tab" aria-selected={view === 'builder'} className={view === 'builder' ? 'on' : ''} onClick={() => setView('builder')} title="Every request students make to Azalea in Game Builder, for speech goals">Game Builder requests</button>
        </div>
        {view === 'builder' ? <GameBuilderLog nameFor={nameFor} /> : view === 'azalea' ? <AzaleaLog nameFor={nameFor} onPhoto={setZoomedPhoto} /> : <>
        {receipts.length > 0 && (
          <section className="receipts" aria-label="Prize receipts">
            <h2>Prize receipts <small>real-life prizes to hand over · tap Email to send one to {RECEIPT_TO.join(' and ')}</small></h2>
            <div className="inbox-list">
              {receipts.map((t) => { const done = given.includes(t.id); return (
                <div key={t.id} className={`inbox-row ${done ? 'inbox-row-done' : ''}`}>
                  <span className="inbox-avatar"><StylePortrait studentId={t.studentId} size={40} /></span>
                  <div className="inbox-body">
                    <div className="inbox-subject">{t.icon && !t.icon.startsWith('/') ? `${t.icon} ` : ''}{nameFor(t.studentId)} bought {t.description.replace(/^Prize: /, '')} for {formatMoney(Math.abs(t.amountCents))}</div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.75 }}>{new Date(t.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })} · receipt {t.id}</div>
                  </div>
                  <a className="btn btn-sm" href={mailtoFor(t, nameFor(t.studentId))}>Email</a>
                  <button type="button" className={`btn btn-sm${done ? '' : ' btn-primary'}`} onClick={() => toggleGiven(t.id)}>{done ? '✓ Given' : 'Mark given'}</button>
                </div>
              ); })}
            </div>
          </section>
        )}
        {items.length === 0 ? (
          <p style={{ opacity: 0.7 }}>Nothing here yet.</p>
        ) : (
          <div className="inbox-list">
            {items.map((item) => (
              <div key={`${item.kind}-${item.id}`} className={`inbox-row ${item.done ? 'inbox-row-done' : ''}`}>
                <span className="inbox-avatar"><StylePortrait studentId={item.studentId} size={40} /></span>
                {item.kind === 'offscreen' && item.photoUrl && (
                  <button
                    className="inbox-photo-thumb"
                    onClick={() => setZoomedPhoto(item.photoUrl!)}
                    title="View the photo they uploaded"
                  >
                    <img src={item.photoUrl} alt="Student's uploaded work" />
                  </button>
                )}
                <div className="inbox-body">
                  <div className="inbox-subject">
                    {item.kind === 'help' ? (
                      <>{nameFor(item.studentId)} asked for help</>
                    ) : item.kind === 'selNote' ? (
                      <>
                        {SEL_ZONE_FACE[item.zone]} {nameFor(item.studentId)} checked in {SEL_ZONE_LABELS[item.zone]} ({item.emotion})
                        {item.noteText && <div style={{ fontSize: '0.85rem', marginTop: 4, fontStyle: 'italic' }}>"{item.noteText}"</div>}
                      </>
                    ) : item.kind === 'offscreen' ? (
                      <>{nameFor(item.studentId)} marked "{item.taskTitle}" done ({item.subject}){item.photoUrl ? ' · photo attached' : ''}</>
                    ) : item.kind === 'gameReport' ? (
                      <>
                        {item.report.icon} {nameFor(item.studentId)} played {item.report.game} for {item.report.minutes} min{item.report.ended === 'left' ? ' (left early)' : ''}
                        {item.report.assignment ? ` · assignment: ${item.report.assignment}` : ''}
                        <div style={{ fontSize: '0.85rem', marginTop: 4 }}>
                          {item.report.right} right answer{item.report.right === 1 ? '' : 's'}{item.report.skipped ? ` · ${item.report.skipped} tried a different question` : ''} · {formatMoney(item.report.earnedCents)}
                        </div>
                        <div style={{ fontSize: '0.8rem', opacity: 0.75 }}>{item.report.detail}</div>
                      </>
                    ) : item.kind === 'feedback' ? (
                      <>
                        {nameFor(item.studentId)} sent feedback — {CATEGORY_LABEL[item.category] ?? item.category}
                        {item.customLabel ? ` (${item.customLabel})` : ''}
                        {item.subcategoryLabel ? <div style={{ fontSize: '0.75rem', opacity: 0.7 }}>{item.subcategoryLabel}</div> : null}
                        {item.text && <div style={{ fontSize: '0.85rem', marginTop: 4, fontStyle: 'italic', whiteSpace: 'pre-line' }}>"{item.text.replace(/\n?Voice memo \(\d+ seconds\): \S+/, '').replace(/\n?Photo: \S+/g, '')}"</div>}
                        {/* Azalea's reports can carry a student's voice memo and photos (2026-10-14). */}
                        {[...(item.text?.matchAll(/Photo: (\S+)/g) ?? [])].map((m) => <button key={m[1]} type="button" className="inbox-photo-thumb" onClick={() => setZoomedPhoto(m[1])} title="View the photo"><img src={m[1]} alt="Student's photo of the bug" /></button>)}
                        {item.text?.match(/Voice memo \((\d+) seconds\): (\S+)/) && <div style={{ marginTop: 6 }}>Voice memo: <audio controls preload="none" src={item.text.match(/Voice memo \(\d+ seconds\): (\S+)/)![1]} style={{ verticalAlign: 'middle', height: 36 }} /></div>}
                      </>
                    ) : (
                      <>
                        {nameFor(item.studentId)} got stuck on a question in "{item.taskTitle}" ({item.subject})
                        <div style={{ fontSize: '0.85rem', marginTop: 4, fontStyle: 'italic' }}>"{item.questionPrompt}"</div>
                      </>
                    )}
                  </div>
                  <div className="inbox-time">{new Date(item.timestamp).toLocaleString()}</div>
                </div>
                {item.done ? (
                  <span className="inbox-check">✓</span>
                ) : (
                  <button
                    className="btn btn-sm btn-success"
                    onClick={() =>
                      item.kind === 'help' ? resolveHelp(item.id)
                      : item.kind === 'offscreen' ? verifyOffscreen(item.id)
                      : item.kind === 'quizStruggle' ? resolveQuizStruggle(item.id)
                      : item.kind === 'selNote' ? resolveSelCheckIn(item.id)
                      : item.kind === 'gameReport' ? resolveGameReport(item.studentId, item.id)
                      : resolveFeedback(item.id)
                    }
                  >
                    {item.kind === 'offscreen' ? 'Verify' : 'Got it'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        </>}

        {zoomedPhoto && (
          <div className="overlay-backdrop" onClick={() => setZoomedPhoto(null)}>
            <div className="overlay-panel chrome-frame" style={{ padding: 16 }} onClick={(e) => e.stopPropagation()}>
              <div className="space-between" style={{ marginBottom: 10 }}>
                <strong>Uploaded work</strong>
                <button className="btn btn-sm" onClick={() => setZoomedPhoto(null)}>✕ Close</button>
              </div>
              <img src={zoomedPhoto} alt="Student's uploaded work" style={{ maxWidth: '100%', maxHeight: '75vh', borderRadius: 10 }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
