// Build Queue 858d: My day, an adaptive one-day hourly planner (like the iPad Calendar's day view) with ABA supports:
// picture-free big rows, Now and Next at the top, one tap presets so there is little typing, a check to mark an item
// done, and "Add to my iPad calendar" so the iPad itself sends the reminder.
import { useEffect, useRef, useState } from 'react';
import { hourText, icsFor, saveDay, type DayItem } from '../../lib/desktop';
import { speak } from '../ReadAloud';
import { sfx } from '../../lib/miniSfx';
import type { TTSSettings } from '../../types';

const PRESETS = ['Class', 'Lunch', 'Recess', 'Break', 'Therapy', 'Bus', 'Home', 'Play'];
const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 7 AM to 8 PM

export function nowNext(items: DayItem[], hour = new Date().getHours()) {
  const sorted = [...items].sort((a, b) => a.hour - b.hour);
  return { now: sorted.filter((i) => i.hour === hour && !i.done), next: sorted.find((i) => i.hour > hour && !i.done) };
}

export default function DayPlanner({ sid, date, items, setItems, tts, onClose }: {
  sid: string; date: string; items: DayItem[]; setItems: (v: DayItem[]) => void; tts?: TTSSettings; onClose: () => void;
}) {
  const [adding, setAdding] = useState<number | null>(null);
  const [text, setText] = useState('');
  const hourNow = new Date().getHours();
  const nowRow = useRef<HTMLDivElement | null>(null);
  useEffect(() => { nowRow.current?.scrollIntoView({ block: 'center' }); }, []);
  const put = (v: DayItem[]) => { setItems(v); saveDay(sid, date, v); };
  const add = (hour: number, t: string) => {
    const clean = t.trim(); if (!clean) return;
    put([...items, { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, hour, text: clean }]);
    sfx.pop(); setAdding(null); setText('');
  };
  const toIpad = (it: DayItem) => {
    const blob = new Blob([icsFor(it, date)], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${it.text.replace(/[^\w ]+/g, '').slice(0, 30) || 'event'}.ics`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const { now, next } = nowNext(items, hourNow);
  const say = () => speak(`My day. ${now.length ? `Now: ${now.map((i) => i.text).join(' and ')}.` : 'Nothing is planned right now.'} ${next ? `Next, at ${hourText(next.hour)}: ${next.text}.` : ''}`, tts);
  const day = new Date(date + 'T12:00:00');
  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="dk-app dk-day-app" role="dialog" aria-label="My day" onClick={(e) => e.stopPropagation()}>
        <div className="dk-app-head">
          <h2>My day: {day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
          <button type="button" className="dk-round" onClick={say} aria-label="Listen">🔊</button>
          <button type="button" className="dk-done" onClick={onClose}>Done</button>
        </div>
        <div className="dk-nownext">
          <div className="dk-nn now"><small>Now</small><b>{now.length ? now.map((i) => i.text).join(', ') : 'Free time'}</b></div>
          <div className="dk-nn next"><small>Next</small><b>{next ? `${hourText(next.hour)}: ${next.text}` : 'Nothing yet'}</b></div>
        </div>
        <div className="dk-hours">
          {HOURS.map((h) => {
            const here = items.filter((i) => i.hour === h);
            return (
              <div key={h} ref={h === hourNow ? nowRow : undefined} className={`dk-hour${h === hourNow ? ' now' : ''}${h < hourNow ? ' past' : ''}`}>
                <span className="dk-hour-label">{hourText(h)}</span>
                <div className="dk-hour-items">
                  {here.map((it) => (
                    <div key={it.id} className={`dk-item${it.done ? ' done' : ''}`}>
                      <button type="button" className="dk-check" aria-pressed={!!it.done} aria-label={it.done ? `${it.text}, done` : `Mark ${it.text} done`}
                        onClick={() => { put(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x))); if (!it.done) sfx.chime(); }}>{it.done ? '✓' : ''}</button>
                      <span className="dk-item-text">{it.text}</span>
                      <button type="button" className="dk-mini" onClick={() => toIpad(it)}>Add to my iPad calendar</button>
                      <button type="button" className="dk-mini x" aria-label={`Take off ${it.text}`} onClick={() => put(items.filter((x) => x.id !== it.id))}>x</button>
                    </div>
                  ))}
                  {adding === h ? (
                    <div className="dk-add-row">
                      <div className="dk-presets">{PRESETS.map((p) => <button key={p} type="button" className="dk-chip" onClick={() => add(h, p)}>{p}</button>)}</div>
                      <form onSubmit={(e) => { e.preventDefault(); add(h, text); }} className="dk-add-form">
                        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Or type it" aria-label={`What is at ${hourText(h)}`} autoFocus />
                        <button type="submit" className="dk-primary sm">Add</button>
                        <button type="button" className="dk-chip" onClick={() => setAdding(null)}>Cancel</button>
                      </form>
                    </div>
                  ) : (
                    <button type="button" className="dk-plus" onClick={() => { setAdding(h); setText(''); }} aria-label={`Add something at ${hourText(h)}`}>+ Add</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
