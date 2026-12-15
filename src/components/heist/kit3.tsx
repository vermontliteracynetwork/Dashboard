// Holiday Heist puzzle kit, part 3 (Build Queue 909): the detective puzzles. Search a scene for clues, decode words,
// put things in order, compare two pictures, and the notebook locks that only open with the right clue cards (her
// rule: "cases need to actually have clues that need to be used to think critically to solve").
import { useState } from 'react';
import { CLUES } from '../../lib/heist/data';
import { checkAnswer, stepCheck } from '../../lib/heist/hash';
import { HASHES } from '../../lib/heist/hashes';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { Keypad, Listen, Px } from './ui';
import { ClosetBackdrop, SearchArtOf, type SearchArt } from './scenes';
import { D, type KitProps } from './kit1';

// ---------------------------------------------------------------- search the scene: tap every clue
interface Thing { id: string; label: string; x: number; y: number; r: number; art: SearchArt; clue?: boolean }
export function Search({ def, win }: KitProps) {
  const things = D(def).things as Thing[];
  const need = things.filter((t) => t.clue).length;
  const [found, setFound] = useState<string[]>([]);
  const [said, setSaid] = useState<string>('');
  const tap = (t: Thing) => {
    setSaid(t.label); sayPlain(t.clue ? `${t.label}. A clue! Into the notebook it goes.` : t.label);
    if (!t.clue) { hs('festive-click', 0.5); return; }
    if (found.includes(t.id)) return;
    hs('glass-bauble-ting');
    const f = [...found, t.id]; setFound(f);
    if (f.length === need) window.setTimeout(win, 900);
  };
  return (
    <div className="hh-pz-search">
      <svg viewBox="0 0 320 200" className="hh-pic big" role="img" aria-label="Santa's sock closet">
        <ClosetBackdrop />
        {things.map((t) => (
          <g key={t.id} className={`hh-thing${found.includes(t.id) ? ' got' : ''}`} onClick={() => tap(t)} role="button" aria-label={t.label}>
            <circle cx={t.x} cy={t.y} r={Math.max(t.r, 18)} fill="transparent" />
            <SearchArtOf art={t.art} x={t.x} y={t.y} />
            {found.includes(t.id) && <circle cx={t.x} cy={t.y} r={t.r + 4} fill="none" stroke="#e8b04a" strokeWidth="3" />}
          </g>
        ))}
      </svg>
      <p className="hh-pill">Clues found: {found.length} of {need}</p>
      {said && <p className="hh-soft" aria-live="polite">{said}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- decode words (letter blanks, big keys)
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export function Word({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const words = d.words as number[];
  const total = words.reduce((a, b) => a + b, 0);
  const [v, setV] = useState('');
  const onKey = (k: string) => {
    if (k === 'Back') return setV(v.slice(0, -1));
    const next = (v + k).slice(0, total); setV(next);
    if (next.length === total) {
      let at = 0;
      const parts = words.map((n) => { const w = next.slice(at, at + n); at += n; return w; });
      window.setTimeout(() => { if (!tryAnswer(parts.join(','))) setV(''); }, 250);
    }
  };
  let at = 0;
  return (
    <div className="hh-pz-word">
      {d.code && <div className="hh-codeline">{(d.code as string[]).map((c) => <span key={c} className="hh-code-txt">{c}</span>)}</div>}
      <div className="hh-wordblanks">
        {words.map((n, w) => { const from = at; at += n; return (
          <div key={w} className="hh-blanks">{Array.from({ length: n }, (_, i) => <span key={i} className={v[from + i] ? 'set' : ''}>{v[from + i] ?? ''}</span>)}</div>
        ); })}
      </div>
      <Keypad keys={[...AZ, 'Back']} onKey={onKey} wide />
    </div>
  );
}

// ---------------------------------------------------------------- put things in order (tap them in turn)
interface OrderItem { id: string; label: string; pic?: string; color?: string }
export function Order({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const items = d.items as OrderItem[];
  const need: number = d.need ?? items.length;
  const clues = d.clues as string[] | undefined;
  const [picked, setPicked] = useState<string[]>([]);
  const [nope, setNope] = useState<string | null>(null);
  const byId = (id: string) => items.find((i) => i.id === id)!;
  // Build Queue 916 (her words: "easier ... less ordering steps"): each tap is checked right away. A right pick snaps
  // into the line; a wrong pick wiggles and bounces off, so nobody has to redo a whole list.
  const tap = (it: OrderItem) => {
    if (picked.includes(it.id) || picked.length >= need) return;
    sayPlain(it.label);
    const next = [...picked, it.id];
    if (next.length < need && stepCheck(def.id, next, HASHES) === false) { hs('snowball-throw', 0.5); setNope(it.id); window.setTimeout(() => setNope(null), 600); return; }
    hs('festive-click', 0.6);
    setPicked(next);
    if (next.length === need && !tryAnswer(next.join(','))) window.setTimeout(() => setPicked([]), 500);
  };
  const grid = d.cols ? { gridTemplateColumns: `repeat(${d.cols}, 1fr)` } : undefined;
  return (
    <div className="hh-pz-order">
      {clues && <ul className="hh-clues">{clues.map((c) => <li key={c}><Listen text={c} />{c}</li>)}</ul>}
      <ol className="hh-order-line" aria-label="Your order">
        {Array.from({ length: need }, (_, i) => { const it = picked[i] ? byId(picked[i]) : null; return (
          <li key={i} className={it ? 'set' : ''}>
            <b>{i + 1}</b>
            {it ? <button type="button" className="hh-order-chip" onClick={() => setPicked(picked.slice(0, i))} aria-label={`${it.label}. Tap to take it and the ones after it back.`}>
              {it.pic && <Px src={it.pic} size={28} />}{it.color && <i style={{ background: it.color }} />}<span>{it.label}</span></button> : <span className="hh-soft">?</span>}
          </li>
        ); })}
      </ol>
      <div className={`hh-order-items${d.cols ? ' grid' : ''}`} style={grid}>
        {items.map((it) => (
          <button key={it.id} type="button" className={`hh-option${picked.includes(it.id) ? ' used' : ''}${nope === it.id ? ' nope' : ''}`} disabled={picked.includes(it.id)} onClick={() => tap(it)}>
            {it.pic && <Px src={it.pic} size={d.cols ? 26 : 36} />}{it.color && <i className="hh-swatch" style={{ background: it.color }} />}<span>{it.label}</span>
          </button>
        ))}
      </div>
      <div className="hh-row">
        <button type="button" className="hh-btn ghost" disabled={!picked.length} onClick={() => setPicked([])}>Start over</button>
        <span className="hh-soft">{nope ? 'Not that one yet. Try another!' : 'Each right pick snaps into place.'}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- compare two pictures: tap what changed
interface Fig { id: string; label: string; pic?: string; text?: string; atext?: string; x: number; y: number; w?: number; ax?: number; ay?: number; only?: 'after' }
const changed = (f: Fig) => f.ax !== undefined || f.ay !== undefined || f.atext !== undefined || f.only === 'after';
export function Spot2({ def, win }: KitProps) {
  const d = D(def);
  const figs = d.figures as Fig[];
  const diffs = figs.filter(changed);
  const [found, setFound] = useState<string[]>([]);
  const [miss, setMiss] = useState(0);
  const pos = (f: Fig, after: boolean) => ({ x: after ? f.ax ?? f.x : f.x, y: after ? f.ay ?? f.y : f.y });
  const tapFig = (f: Fig) => {
    if (!changed(f)) { hs('snowball-throw', 0.35); setMiss((n) => n + 1); sayPlain(`${f.label}. That one looks the same.`); return; }
    if (found.includes(f.id)) return;
    hs('step-snow'); sayPlain(f.label);
    const n = [...found, f.id]; setFound(n);
    if (n.length === diffs.length) window.setTimeout(win, 800);
  };
  const panel = (after: boolean, label: string) => (
    <figure className="hh-spot-panel">
      <figcaption>{label}</figcaption>
      <svg viewBox="0 0 200 140" role="img" aria-label={label}>
        <rect width="200" height="70" fill={d.sky} /><rect y="70" width="200" height="70" fill={d.bg} />
        {figs.filter((f) => after || f.only !== 'after').map((f) => {
          const { x, y } = pos(f, after); const w = f.w ?? 20;
          const txt = after ? f.atext ?? f.text : f.text;
          return (
            <g key={f.id} onClick={() => tapFig(f)} role="button" aria-label={f.label} className="hh-thing">
              <rect x={x - 4} y={y - 4} width={w + 8} height={w + 8} fill="transparent" />
              {f.pic && <image href={f.pic} x={x} y={y} width={w} height={w} style={{ imageRendering: 'pixelated' }} />}
              {txt && <g><rect x={x - 2} y={y - 2} width="30" height="14" rx="3" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="1.5" /><text x={x + 13} y={y + 9} textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#2a0f0f">{txt}</text></g>}
              {found.includes(f.id) && <circle cx={x + w / 2} cy={y + w / 2} r={w / 2 + 6} fill="none" stroke="#e8b04a" strokeWidth="3" />}
            </g>
          );
        })}
      </svg>
    </figure>
  );
  return (
    <div className="hh-pz-spot">
      <div className="hh-spot-pair">{panel(false, d.a)}{panel(true, d.b)}</div>
      <p className="hh-pill">Found {found.length} of {diffs.length}{miss ? `. Same in both: ${miss}` : ''}</p>
    </div>
  );
}

// ---------------------------------------------------------------- notebook locks: answer each question with a clue card
export function Notebook({ def, win, clues, miss }: KitProps) {
  const qs = D(def).questions as { q: string; ans: string[] }[];
  const [step, setStep] = useState(0);
  const [used, setUsed] = useState<string[]>([]);
  const [bad, setBad] = useState<string[]>([]);
  const q = qs[step];
  if (!q) return null;
  const pick = (id: string) => {
    if (checkAnswer(`${def.id}#${step}`, id, q.ans)) {
      hs('glass-bauble-ting'); sayPlain(`Yes. ${CLUES[id].title}.`);
      setUsed([...used, id]); setBad([]);
      if (step + 1 >= qs.length) window.setTimeout(win, 700); else setStep(step + 1);
      return;
    }
    hs('ice-crack'); miss(); setBad([...bad, id]); sayPlain('The lock stays shut. That clue does not answer this question.');
  };
  return (
    <div className="hh-pz-notebook">
      <ol className="hh-nb-qs">{qs.map((x, i) => <li key={x.q} className={i < step ? 'ok' : i === step ? 'now' : ''}><Listen text={x.q} />{x.q}{i < step && <b> {CLUES[used[i]]?.title}</b>}</li>)}</ol>
      {clues.length === 0 ? <p className="hh-soft">Your Clue Notebook is empty. Find some clues first.</p> : (
        <div className="hh-nb-cards">
          {clues.map((id) => CLUES[id] && (
            <button key={id} type="button" className={`hh-cluecard${bad.includes(id) ? ' bad' : ''}${used.includes(id) ? ' used' : ''}`} disabled={used.includes(id)} onClick={() => pick(id)}>
              <b>{CLUES[id].title}</b><small>{CLUES[id].from}</small>
            </button>
          ))}
        </div>
      )}
      <p className="hh-soft">Question {step + 1} of {qs.length}. Tap a clue card to answer.</p>
    </div>
  );
}
