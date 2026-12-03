// Build Queue 858e: adopted pets live on the dashboard like desk pets. Each one hops from the top of one widget to
// another every few seconds, sits on the top edge, and shows an emote now and then (tap a pet for one too).
// Pets are the top layer; with reduced motion they sit still on one widget.
import { useEffect, useRef, useState } from 'react';
import { petDefById, thumbnailFor } from '../../lib/petCatalog';
import { sfx } from '../../lib/miniSfx';
import type { StudentPet } from '../../types';

const EMOTES = ['💛', '♪', 'zZ', '!', '?', '★'];

function OnePet({ pet, grid, still, seed }: { pet: StudentPet; grid: React.RefObject<HTMLDivElement | null>; still: boolean; seed: number }) {
  const def = petDefById(pet.petDefId);
  const [pos, setPos] = useState<{ x: number; y: number; flip: boolean } | null>(null);
  const [emote, setEmote] = useState('');
  const [hop, setHop] = useState(0);
  const [broken, setBroken] = useState(false);
  const last = useRef(-1);
  useEffect(() => {
    const move = () => {
      const g = grid.current; if (!g) return;
      const cards = [...g.querySelectorAll<HTMLElement>('[data-dk-card]')];
      if (!cards.length) return;
      let i = Math.floor(Math.random() * cards.length);
      if (cards.length > 1 && i === last.current) i = (i + 1) % cards.length;
      last.current = i;
      const r = cards[i].getBoundingClientRect(), gr = g.getBoundingClientRect();
      const x = r.left - gr.left + 10 + Math.random() * Math.max(0, r.width - 80);
      setPos((p) => ({ x, y: r.top - gr.top - 54, flip: p ? x < p.x : false }));
      setHop((n) => n + 1);
      if (Math.random() < 0.4) { setEmote(EMOTES[Math.floor(Math.random() * EMOTES.length)]); setTimeout(() => setEmote(''), 2200); }
    };
    const first = setTimeout(move, 400 + seed * 700);
    const t = still ? 0 : window.setInterval(move, 6500 + seed * 1300);
    window.addEventListener('resize', move);
    return () => { clearTimeout(first); if (t) clearInterval(t); window.removeEventListener('resize', move); };
  }, [grid, still, seed]);
  if (!def || !pos) return null;
  return (
    <button type="button" className={`dk-pet${still ? ' still' : ''} hop${hop % 2}`} aria-label={`${pet.customName}, your pet`}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
      onClick={(e) => { e.stopPropagation(); setEmote('💛'); sfx.boing(); setTimeout(() => setEmote(''), 1800); }}>
      <span className={`dk-pet-body${pos.flip ? ' flip' : ''}`}>
        {broken ? <span className="dk-pet-paw">🐾</span> : <img src={thumbnailFor(def)} alt="" onError={() => setBroken(true)} />}
      </span>
      {emote && <span className="dk-emote">{emote}</span>}
    </button>
  );
}

export default function DeskPets({ pets, grid, still }: { pets: StudentPet[]; grid: React.RefObject<HTMLDivElement | null>; still: boolean }) {
  return <>{pets.map((p, i) => <OnePet key={p.id} pet={p} grid={grid} still={still} seed={i} />)}</>;
}
