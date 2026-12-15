import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';

// Her rule (2026-10-01): "while in chess game, (and all games) give confirmation menu if attempting
// to leave game". The ✕ Leave button for the native games from her 2026-09-30 lists asks first.
// Build Queue 806, 2026-12-01 (her words: "In arcade games, make sure the leave buttons are actually responsive and work to go back to
// the arcade page"): the "Leave this game?" box is drawn on top of the whole page (not inside the game's header, where a
// game's own layers could cover it), the button answers on the first touch, and if the game's own leave did not move
// anywhere, it goes back to the Arcade.
// `icon` (Build Queue 923, Sky Slap): show a drawn icon instead of the word, for games where nothing should be selectable.
export default function LeaveButton({ onLeave, note = 'Everything you collected is saved, and your right answers are paid when you leave.', plain = false, icon }: { onLeave: () => void; note?: string; plain?: boolean; icon?: React.ReactNode }) {
  const [ask, setAsk] = useState(false);
  const navigate = useNavigate(); const location = useLocation();
  const here = useRef(location.key); here.current = location.key;
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const leave = () => {
    setAsk(false);
    const from = here.current;
    try { onLeave(); } finally {
      timer.current = window.setTimeout(() => { if (here.current === from) navigate('/student/games'); }, 250);
    }
  };
  return (
    <>
      <button type="button" className="btn leave-btn" style={{ touchAction: 'manipulation' }} onClick={() => setAsk(true)} aria-label={icon ? 'Leave' : undefined}>{icon ?? (plain ? 'Leave' : '✕ Leave')}</button>
      {ask && createPortal(
        <div className="pf-overlay" style={{ zIndex: 5000 }} onClick={() => setAsk(false)}>
          <div className="pf-panel fd-catch leave-confirm" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-label="Leave this game?">
            {!plain && <div className="fd-fish" aria-hidden>⚠️</div>}
            <h2>Leave this game?</h2>
            <p>{note}</p>
            <div className="pf-detail-actions">
              <button type="button" className="btn btn-primary btn-lg" style={{ touchAction: 'manipulation' }} onClick={() => setAsk(false)}>Keep playing</button>
              <button type="button" className="btn btn-lg" style={{ touchAction: 'manipulation' }} onClick={leave}>Leave</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
