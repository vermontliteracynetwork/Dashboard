import { useRef, useState } from 'react';
import { useStore } from '../store/store';
import { BookPanel } from './BookPanel';
import { Icon } from './Icon';
import { CHANGELOG_ENTRIES, LATEST_CHANGELOG_ID } from '../lib/changelog';

// The student What's New book (same book Town Square shows), so the Computer can open it on its own (Build Queue 848:
// students now start on the Computer, not in Town Square). Closing it marks every entry seen.
export default function WhatsNewBook({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const updateStudent = useStore((s) => s.updateStudent);
  const seenAtOpen = useRef(useStore.getState().students.find((s) => s.id === studentId)?.lastSeenChangelogId ?? null);
  const [page, setPage] = useState(0);
  const close = () => {
    if (LATEST_CHANGELOG_ID) updateStudent(studentId, { lastSeenChangelogId: LATEST_CHANGELOG_ID });
    onClose();
  };
  const seenIndex = CHANGELOG_ENTRIES.findIndex((e) => e.id === seenAtOpen.current);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 240, background: 'rgba(31,17,71,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={close}>
      <div style={{ position: 'relative', width: '100%', maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <button
          aria-label="Close what's new"
          onClick={close}
          style={{ position: 'absolute', top: -14, right: -14, width: 44, height: 44, borderRadius: '50%', border: '2px solid #3d2612', background: '#f3e6c4', color: '#3d2612', fontWeight: 800, cursor: 'pointer', zIndex: 1 }}
        >
          <Icon name="close" size={16} fallback="✕" />
        </button>
        <BookPanel
          title="What's New"
          pageIndex={page}
          onPageChange={setPage}
          pages={CHANGELOG_ENTRIES.map((entry, i) => ({
            key: entry.id,
            content: (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                <span style={{ fontSize: '2.2rem', marginBottom: 6 }}>{entry.icon}</span>
                {(seenIndex === -1 || i < seenIndex) && (
                  <span style={{ background: '#e2775c', color: '#fff', fontSize: '0.62rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, marginBottom: 6, letterSpacing: '0.03em' }}>NEW</span>
                )}
                <p style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 800, color: '#8a5a1f' }}>{entry.title}</p>
                <p style={{ margin: 0, fontSize: '0.9rem' }}>{entry.body}</p>
              </div>
            ),
          }))}
        />
      </div>
    </div>
  );
}
