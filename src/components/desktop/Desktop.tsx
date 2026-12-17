// Build Queue 858 (2026-12-03): the student Computer as a widget dashboard, like an iPad home screen or a Notion page.
// No computer frame and no address bar: one long page of widgets in three sizes. Edit mode moves widgets (drag),
// resizes them (drag or tap the corner dot), takes them off (x), adds new ones from the shelf, and decorates
// (wallpaper, desk pets, winter theme). Saved per student on this iPad.
// Build Queue 866: in December the Christmas takeover turns on by itself (snow, caps and icicles, winter widgets).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DailyGoalCard from '../DailyGoalCard';
import { useStore } from '../../store/store';
import { NATIVE_GAME_CARDS } from '../../lib/nativeGames';
import { formatMoney } from '../../lib/money';
import { todayISO } from '../../lib/dates';
import { speak } from '../ReadAloud';
import { sfx } from '../../lib/miniSfx';
import {
  WIDGETS, SIZES, SIZE_NAME, WALLPAPERS, widgetDef, loadLayout, saveLayout, nextSize, winterOn, daysToChristmas, loadDay, hourText,
  type DeskLayout, type DeskWidget, type WSize, type WidgetDef, type DayItem,
} from '../../lib/desktop';
import { ClockFace } from './ClockApp';
import ClockApp from './ClockApp';
import DayPlanner, { nowNext } from './DayPlanner';
import DeskPets from './DeskPets';
import { Snowfall, DogRow, DogChooser, SnowWidget } from './Winter';
import type { Student } from '../../types';
import { HeistWidget, HiddenFind, heistGlow, heistStatusText, heistWidgetVisible, useHeistForStudent } from '../heist/Widget';
import { heistEvent } from '../../lib/heist/events';
import { questEnd } from '../../lib/heist/state';
import '../heist/widget.css';
import './desktop.css';

function GamesCycle({ still }: { still: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (still) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % NATIVE_GAME_CARDS.length), 3000);
    return () => clearInterval(t);
  }, [still]);
  return (
    <div className="dk-cycle">
      {NATIVE_GAME_CARDS.map((c, k) => <img key={c.id} src={c.cover} alt="" className={k === i ? 'on' : ''} />)}
      <span className="dk-cycle-name">{NATIVE_GAME_CARDS[i].title}</span>
    </div>
  );
}

function Spark({ totals }: { totals: number[] }) {
  if (totals.length < 2) return <span className="dk-soft">Your balance grows as you earn.</span>;
  const max = Math.max(...totals, 1), min = Math.min(...totals, 0);
  const pts = totals.map((v, i) => `${(i / (totals.length - 1)) * 100},${30 - ((v - min) / Math.max(max - min, 1)) * 28}`).join(' ');
  return <svg viewBox="0 0 100 32" className="dk-spark" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts} fill="none" stroke="#2b8a3e" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export default function Desktop({ student, onMusic, onWhatsNew, onSpin }: { student: Student; onMusic: () => void; onWhatsNew: () => void; onSpin: () => void }) {
  const navigate = useNavigate();
  const transactions = useStore((s) => s.transactions);
  const allPets = useStore((s) => s.pets);
  const [layout, setLayoutState] = useState<DeskLayout>(() => loadLayout(student.id));
  const setLayout = (f: (l: DeskLayout) => DeskLayout) => setLayoutState((l) => { const n = f(l); saveLayout(student.id, n); return n; });
  const [edit, setEdit] = useState(false);
  const [addSize, setAddSize] = useState<WSize | 'auto'>('auto');
  const [open, setOpen] = useState<'' | 'clock' | 'day' | 'dogs'>('');
  const [now, setNow] = useState(() => new Date());
  const date = todayISO();
  const [dayItems, setDayItems] = useState<DayItem[]>(() => loadDay(student.id, date));
  const wrap = useRef<HTMLDivElement | null>(null);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const still = !!student.worldReduceMotion || !!reduced;
  const winter = winterOn(layout, now);

  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { setLayoutState(loadLayout(student.id)); setDayItems(loadDay(student.id, date)); }, [student.id, date]);

  // Build Queue 897: the Holiday Heist widget appears by itself once (her rule 2026-12-09: "automatically added", the
  // size of the calendar widget, in the calendar's spot with the calendar moved to its right). It comes off again a
  // week after the quest closes or when the teacher hides it.
  const heist = useHeistForStudent(student.id);
  const heistShown = heistWidgetVisible(heist.on, questEnd(heist.cfg), now);
  useEffect(() => {
    const flag = `heist-widget-placed-${student.id}`;
    if (!heistShown) return;
    try { if (localStorage.getItem(flag)) return; localStorage.setItem(flag, '1'); } catch { return; }
    setLayout((l) => {
      const rest = l.widgets.filter((w) => w.key !== 'heist');
      const at = rest.findIndex((w) => w.key === 'day');
      const i = at >= 0 ? at : Math.min(1, rest.length);
      return { ...l, widgets: [...rest.slice(0, i), { key: 'heist', size: 'l' }, ...rest.slice(i)] };
    });
  }, [heistShown, student.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Build Queue 913 (her words: "add this link as an app called "Join" (should be auto added at 1:1 scale onto student
  // dashboards)"): the Join app goes on every dashboard once, as one tile. A student can still move or remove it.
  useEffect(() => {
    const flag = `join-app-placed-${student.id}`;
    try { if (localStorage.getItem(flag)) return; localStorage.setItem(flag, '1'); } catch { return; }
    setLayout((l) => (l.widgets.some((w) => w.key === 'join') ? l : { ...l, widgets: [...l.widgets, { key: 'join', size: 's' }] }));
  }, [student.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const bankTotals = useMemo(() => {
    const byDay = new Map<string, number>();
    transactions.filter((t) => t.studentId === student.id && !t.voided).forEach((t) => byDay.set(t.createdAt.slice(0, 10), (byDay.get(t.createdAt.slice(0, 10)) ?? 0) + t.amountCents));
    let run = 0; return [...byDay.keys()].sort().map((d) => (run += byDay.get(d)!));
  }, [transactions, student.id]);
  const myPets = allPets.filter((p) => p.studentId === student.id);
  const deskPets = myPets.filter((p) => layout.pets.includes(p.id));

  // ---- edit: drag to move, corner dot to resize ----
  const drag = useRef<{ key: string; x: number; y: number; moved: boolean } | null>(null);
  const [lifted, setLifted] = useState('');
  const onCardDown = (w: DeskWidget, e: React.PointerEvent) => {
    if (!edit) return;
    if ((e.target as HTMLElement).closest('[data-dk-ctl]')) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { key: w.key, x: e.clientX, y: e.clientY, moved: false };
  };
  const onCardMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
    if (!d.moved) { d.moved = true; setLifted(d.key); sfx.pop(); }
    const over = document.elementsFromPoint(e.clientX, e.clientY).map((el) => (el as HTMLElement).closest?.('[data-dk-card]') as HTMLElement | null).find((el) => el && el.dataset.dkCard !== d.key);
    if (!over) return;
    const target = over.dataset.dkCard!;
    setLayout((l) => {
      const from = l.widgets.findIndex((x) => x.key === d.key), to = l.widgets.findIndex((x) => x.key === target);
      if (from < 0 || to < 0 || from === to) return l;
      const ws = [...l.widgets]; const [m] = ws.splice(from, 1); ws.splice(to, 0, m);
      return { ...l, widgets: ws };
    });
  };
  const onCardUp = () => { drag.current = null; setLifted(''); };

  const rz = useRef<{ key: string; x: number; y: number; acted: boolean } | null>(null);
  const resize = (key: string, s: WSize) => setLayout((l) => ({ ...l, widgets: l.widgets.map((w) => (w.key === key ? { ...w, size: s } : w)) }));
  const onDotDown = (w: DeskWidget, e: React.PointerEvent) => { e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); rz.current = { key: w.key, x: e.clientX, y: e.clientY, acted: false }; };
  const onDotMove = (w: DeskWidget, e: React.PointerEvent) => {
    const r = rz.current; if (!r) return;
    const d = (e.clientX - r.x) + (e.clientY - r.y);
    if (Math.abs(d) < 70) return;
    const s = nextSize(w.size, d > 0 ? 1 : -1);
    r.x = e.clientX; r.y = e.clientY; r.acted = true;
    if (s !== w.size) { resize(w.key, s); sfx.tick(); }
  };
  const onDotUp = (w: DeskWidget) => {
    const r = rz.current; rz.current = null;
    if (r && !r.acted) { resize(w.key, w.size === 'l' ? 's' : nextSize(w.size, 1)); sfx.tick(); }
  };

  const add = (def: WidgetDef) => { setLayout((l) => ({ ...l, widgets: [...l.widgets, { key: def.key, size: def.kind === 'heist' || addSize === 'auto' ? def.size : addSize }] })); sfx.pop(); heistEvent({ type: 'app', app: def.key }); };
  const remove = (key: string) => { setLayout((l) => ({ ...l, widgets: l.widgets.filter((w) => w.key !== key) })); sfx.whoosh(); };

  const openWidget = (def: WidgetDef) => {
    if (edit) return;
    sfx.click();
    if (def.kind === 'clock') return setOpen('clock');
    if (def.kind === 'day') return setOpen('day');
    if (def.kind === 'dogs') return setOpen('dogs');
    // Build Queue 901: the whole Holiday Heist widget is the button into the quest (no separate button to cut off).
    if (def.kind === 'heist') { speak(heistStatusText(heist.p, heist.cfg), student.ttsSettings); return navigate('/student/holiday-heist'); }
    if (def.kind === 'countdown') { const n = daysToChristmas(now); return speak(n === 0 ? 'Merry Christmas!' : `${n} day${n === 1 ? '' : 's'} until Christmas.`, student.ttsSettings); }
    if (def.action === 'music') return onMusic();
    if (def.action === 'whatsnew') return onWhatsNew();
    if (def.action === 'spin') return onSpin();
    if (def.route) navigate(def.route);
  };

  const body = (def: WidgetDef, size: WSize) => {
    switch (def.kind) {
      case 'clock': {
        const m = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
        return <div className="dk-clock"><ClockFace min={m} sec={now.getSeconds()} className="dk-clock-face" /><span className="dk-clock-dig">{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div>;
      }
      case 'day': {
        const { now: nowItems, next } = nowNext(dayItems, now.getHours());
        const later = [...dayItems].filter((i) => i.hour >= now.getHours() && !i.done).sort((a, b) => a.hour - b.hour).slice(0, size === 'l' ? 4 : 1);
        return (
          <div className="dk-day">
            <div className="dk-day-date"><span>{now.toLocaleDateString([], { weekday: 'long' })}</span><b>{now.getDate()}</b><span>{now.toLocaleDateString([], { month: 'long' })}</span></div>
            <div className="dk-day-list">
              <span className="dk-w-title">Now: {nowItems.length ? nowItems.map((i) => i.text).join(', ') : 'Free time'}</span>
              <span className="dk-soft">Next: {next ? `${hourText(next.hour)} ${next.text}` : 'Tap to plan my day'}</span>
              {size === 'l' && later.map((i) => <span key={i.id} className="dk-day-row"><i>{hourText(i.hour)}</i>{i.text}</span>)}
            </div>
          </div>
        );
      }
      case 'diary': {
        const items = [...dayItems].sort((a, b) => a.hour - b.hour);
        return (
          <div className="dk-diary">
            <span className="dk-w-title">My diary</span>
            <span className="dk-soft">Today on my day plan</span>
            {items.length ? items.slice(0, size === 's' ? 1 : 4).map((i) => <span key={i.id} className={`dk-day-row${i.done ? ' done' : ''}`}><i>{hourText(i.hour)}</i>{i.text}{i.done ? ' ✓' : ''}</span>) : <span className="dk-soft">Nothing planned yet</span>}
          </div>
        );
      }
      case 'bank': return <div className="dk-bank"><span className="dk-w-title">Piggy Bank</span><b className="dk-big">{formatMoney(student.coins)}</b>{size !== 's' && <Spark totals={bankTotals} />}</div>;
      case 'arcade': return <div className="dk-arcade"><span className="dk-w-title">Arcade</span><GamesCycle still={still} /></div>;
      case 'game': return <div className="dk-game"><img src={def.cover} alt="" /><span>{def.name}</span></div>;
      case 'countdown': {
        const n = daysToChristmas(now);
        return <div className="dk-count">{n === 0 ? <b className="dk-big">Merry Christmas!</b> : <><b className="dk-huge">{n}</b><span>day{n === 1 ? '' : 's'} until Christmas</span></>}</div>;
      }
      case 'snow': return <SnowWidget />;
      case 'heist': return <HeistWidget sid={student.id} size={size} />;
      case 'dogs': return <div className="dk-dogs-w"><span className="dk-w-title">My dogs</span><DogRow ids={layout.dogs} still={still} /></div>;
      default:
        return (
          <div className="dk-appicon">
            <span className="dk-icon">{def.img ? <img src={def.img} alt="" style={def.pixel ? { imageRendering: 'pixelated' } : undefined} /> : def.icon}</span>
            <span className="dk-label">{def.name}</span>
          </div>
        );
    }
  };

  const have = new Set(layout.widgets.map((w) => w.key));
  const groups: WidgetDef['group'][] = ['Apps', 'Arcade games', 'Winter'];
  const wall = winter ? 'dk-wall-winter' : '';
  const wallBg = winter ? undefined : WALLPAPERS.find((w) => w.id === layout.wallpaper)?.bg;
  const listen = () => speak(edit
    ? 'Editing my dashboard. Drag a widget to move it. Drag or tap the corner dot to make it bigger or smaller. Tap the x to take it off. Add widgets from the shelf. Tap Done when you are finished.'
    : `Hi, ${student.name}! This is your dashboard. Tap a widget to open it. Tap Edit to move, resize, add or take off widgets.`, student.ttsSettings);

  return (
    <div className={`dk-root ${wall}${edit ? ' editing' : ''}${winter ? ' dk-winter' : ''}`} style={wallBg ? { background: wallBg } : undefined}>
      {winter && <Snowfall still={still} />}
      {winter && <div className="dk-hills" aria-hidden="true" />}
      <div className="dk-main">
        <header className="dk-head" style={{ position: 'relative' }}>
          {!edit && <HiddenFind id="croissant" />}
          <div className="dk-hi">
            <h1>{edit ? 'Editing my dashboard' : `Hi, ${student.name}!`}</h1>
            {!edit && !student.streakHidden && <span className="dk-pill">{student.streak}-day streak</span>}
          </div>
          {!edit && <DailyGoalCard sid={student.id} />}
          <button type="button" className="dk-round" onClick={listen} aria-label="Listen">🔊</button>
          <button type="button" className={edit ? 'dk-done' : 'dk-edit'} onClick={() => { setEdit((v) => !v); sfx.click(); }}>{edit ? 'Done' : 'Edit'}</button>
        </header>
        {edit && <p className="dk-edit-tip">Drag a widget to move it. Drag or tap the corner dot to change its size. Tap the x to take it off.</p>}
        <div className="dk-grid-wrap" ref={wrap}>
          <div className="dk-grid">
            {layout.widgets.map((w) => {
              const def = widgetDef(w.key); if (!def) return null;
              if (def.kind === 'heist' && !heistShown) return null;
              // Build Queue 903: the Holiday Heist widget has one size (Big) and can not be resized.
              const size: WSize = def.kind === 'heist' ? 'l' : w.size;
              return (
                <div key={w.key} data-dk-card={w.key} role={edit ? undefined : 'button'} tabIndex={edit ? -1 : 0}
                  aria-label={edit ? `${def.name}, ${SIZE_NAME[size]}` : def.name}
                  className={`dk-card dk-${size} dk-k-${def.kind}${lifted === w.key ? ' lifted' : ''}${def.kind === 'heist' && heistGlow(student.id, heist.p, heist.cfg) ? ' hh-glow' : ''}`}
                  onClick={() => openWidget(def)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openWidget(def); } }}
                  onPointerDown={(e) => onCardDown(w, e)} onPointerMove={onCardMove} onPointerUp={onCardUp} onPointerCancel={onCardUp}>
                  {winter && <span className="dk-cap" aria-hidden="true" />}
                  <div className="dk-card-in">{body(def, size)}</div>
                  {edit && (
                    <>
                      <button type="button" data-dk-ctl className="dk-x" aria-label={`Take ${def.name} off`} onClick={(e) => { e.stopPropagation(); remove(w.key); }}>x</button>
                      {def.kind !== 'heist' && (
                        <button type="button" data-dk-ctl className="dk-dot" aria-label={`Change the size of ${def.name}, now ${SIZE_NAME[w.size]}`}
                          onPointerDown={(e) => onDotDown(w, e)} onPointerMove={(e) => onDotMove(w, e)} onPointerUp={() => onDotUp(w)} onPointerCancel={() => { rz.current = null; }} />
                      )}
                      <span className="dk-size-tag">{SIZE_NAME[size]}</span>
                    </>
                  )}
                </div>
              );
            })}
            {!layout.widgets.length && <p className="dk-empty">Tap Edit, then add widgets from the shelf.</p>}
          </div>
          {!edit && <DeskPets pets={deskPets} grid={wrap} still={still} />}
          {!edit && <><HiddenFind id="elephant" /><HiddenFind id="sheep" /></>}
        </div>
      </div>

      {edit && (
        <aside className="dk-shelf" aria-label="Add a widget">
          <h2>Add a widget</h2>
          <div className="dk-sizes" role="radiogroup" aria-label="Size for new widgets">
            {(['auto', ...SIZES] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={addSize === s} className={addSize === s ? 'on' : ''} onClick={() => setAddSize(s)}>{s === 'auto' ? 'Best fit' : SIZE_NAME[s]}</button>
            ))}
          </div>
          {groups.map((g) => {
            const list = WIDGETS.filter((w) => w.group === g && !have.has(w.key) && (w.kind !== 'heist' || heistShown));
            if (!list.length) return null;
            return (
              <section key={g}>
                <h3>{g}</h3>
                {list.map((w) => (
                  <div key={w.key} className="dk-shelf-row">
                    <span className="dk-shelf-name"><b>{w.name}</b><small>{w.note}</small></span>
                    <button type="button" className="dk-add" onClick={() => add(w)} aria-label={`Add ${w.name}`}>Add</button>
                  </div>
                ))}
              </section>
            );
          })}
          <section>
            <h3>Desk pets</h3>
            {myPets.length ? myPets.map((p) => {
              const on = layout.pets.includes(p.id);
              return (
                <div key={p.id} className="dk-shelf-row">
                  <span className="dk-shelf-name"><b>{p.customName}</b><small>Climbs on my widgets</small></span>
                  <button type="button" className={`dk-add${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setLayout((l) => ({ ...l, pets: on ? l.pets.filter((x) => x !== p.id) : [...l.pets, p.id] }))}>{on ? 'On' : 'Add'}</button>
                </div>
              );
            }) : <small className="dk-soft">Adopt a pet in Pet Finder and it can live here.</small>}
          </section>
          <section>
            <h3>Decorate</h3>
            <div className="dk-walls">
              {WALLPAPERS.map((w) => <button key={w.id} type="button" className={layout.wallpaper === w.id ? 'on' : ''} style={{ background: w.bg }} aria-pressed={layout.wallpaper === w.id} onClick={() => setLayout((l) => ({ ...l, wallpaper: w.id }))}><span>{w.name}</span></button>)}
            </div>
            <div className="dk-sizes" role="radiogroup" aria-label="Winter theme">
              {(['auto', 'on', 'off'] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={layout.winter === v} className={layout.winter === v ? 'on' : ''} onClick={() => setLayout((l) => ({ ...l, winter: v }))}>
                  {v === 'auto' ? 'Winter: in December' : v === 'on' ? 'Winter: on' : 'Winter: off'}
                </button>
              ))}
            </div>
            {layout.widgets.some((w) => w.key === 'dogs') && <button type="button" className="dk-add wide" onClick={() => setOpen('dogs')}>Choose my dogs</button>}
          </section>
        </aside>
      )}

      {open === 'clock' && <ClockApp tts={student.ttsSettings} onClose={() => setOpen('')} />}
      {open === 'day' && <DayPlanner sid={student.id} date={date} items={dayItems} setItems={setDayItems} tts={student.ttsSettings} onClose={() => setOpen('')} />}
      {open === 'dogs' && <DogChooser ids={layout.dogs} still={still} onChange={(v) => setLayout((l) => ({ ...l, dogs: v }))} onClose={() => setOpen('')} />}
    </div>
  );
}
