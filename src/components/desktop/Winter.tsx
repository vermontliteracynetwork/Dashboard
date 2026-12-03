// Build Queue 866: the Christmas takeover of the Computer. Snow falls over the screen (never catching taps), every
// widget gets a snow cap with icicles (CSS, .dk-winter), and three winter widgets: the countdown, Next snow and
// My dogs, where every chosen dog stands side by side in one row inside its widget, never on top of anything.
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_PLACE, DOGS, DOG_ART_CREDIT, firstSnow, type SnowDay } from '../../lib/desktop';
import { sfx } from '../../lib/miniSfx';

export function Snowfall({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const g = c.getContext('2d'); if (!g) return;
    let w = 0, h = 0, raf = 0;
    const size = () => { w = c.width = window.innerWidth; h = c.height = window.innerHeight; };
    size(); window.addEventListener('resize', size);
    const flakes = Array.from({ length: still ? 40 : 90 }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1.2 + Math.random() * 2.8, s: 0.4 + Math.random() * 1.1, d: Math.random() * Math.PI * 2 }));
    const draw = () => {
      g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.9)';
      for (const f of flakes) { g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill(); }
    };
    const step = () => {
      for (const f of flakes) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.4;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      }
      draw(); raf = requestAnimationFrame(step);
    };
    if (still) draw(); else raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
  }, [still]);
  return <canvas ref={ref} className="dk-snowfall" aria-hidden="true" />;
}

export function DogRow({ ids, still }: { ids: string[]; still: boolean }) {
  const dogs = ids.map((id) => DOGS.find((d) => d.id === id)).filter(Boolean) as typeof DOGS;
  return (
    <div className="dk-dogs">
      {dogs.length ? dogs.map((d) => <img key={d.id} src={still ? d.still : d.src} alt={d.name} />) : <span className="dk-soft">Tap to choose your dogs</span>}
      <small className="dk-credit">{DOG_ART_CREDIT}</small>
    </div>
  );
}

export function DogChooser({ ids, onChange, onClose, still }: { ids: string[]; onChange: (v: string[]) => void; onClose: () => void; still: boolean }) {
  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="dk-app dk-dog-app" role="dialog" aria-label="Choose your dogs" onClick={(e) => e.stopPropagation()}>
        <div className="dk-app-head">
          <h2>Choose your dogs</h2>
          <button type="button" className="dk-done" onClick={onClose}>Done</button>
        </div>
        <p className="dk-soft">Tap as many as you want. They line up together in your My dogs widget.</p>
        <div className="dk-dog-grid">
          {DOGS.map((d) => {
            const on = ids.includes(d.id);
            return (
              <button key={d.id} type="button" className={`dk-dog-pick${on ? ' on' : ''}`} aria-pressed={on}
                onClick={() => { onChange(on ? ids.filter((x) => x !== d.id) : [...ids, d.id]); sfx.pop(); }}>
                <img src={still ? d.still : d.src} alt="" />
                <b>{d.name}</b>
                <span className="dk-tag">{on ? 'Chosen' : 'Tap to add'}</span>
              </button>
            );
          })}
        </div>
        <small className="dk-credit">{DOG_ART_CREDIT}</small>
      </div>
    </div>
  );
}

type Place = { lat: number; lon: number; name: string };
const PLACE_KEY = 'desk-snow-place';
const loadPlace = (): Place => { try { return JSON.parse(localStorage.getItem(PLACE_KEY) || '') as Place; } catch { return DEFAULT_PLACE; } };

export function SnowWidget() {
  const [place, setPlace] = useState<Place>(loadPlace);
  const [state, setState] = useState<{ snow: SnowDay | null; loaded: boolean; err?: boolean }>({ snow: null, loaded: false });
  useEffect(() => {
    let alive = true;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&daily=snowfall_sum&timezone=auto&forecast_days=14`;
    fetch(url).then((r) => r.json()).then((j: { daily?: { time: string[]; snowfall_sum: number[] } }) => {
      if (!alive) return;
      setState({ snow: j.daily ? firstSnow(j.daily.time, j.daily.snowfall_sum) : null, loaded: true, err: !j.daily });
    }).catch(() => alive && setState({ snow: null, loaded: true, err: true }));
    return () => { alive = false; };
  }, [place]);
  const mine = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.geolocation?.getCurrentPosition((p) => {
      // Rounded to about 1 km: enough for the weather, not an exact spot.
      const next = { lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100, name: 'My area' };
      try { localStorage.setItem(PLACE_KEY, JSON.stringify(next)); } catch { /* fine */ }
      setPlace(next);
    });
  };
  const s = state.snow;
  const when = s ? new Date(s.date + 'T12:00:00') : null;
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const days = when ? Math.round((when.getTime() - today.getTime()) / 86400000) : 0;
  return (
    <div className="dk-snow">
      <span className="dk-w-title">Next snow</span>
      {!state.loaded ? <span className="dk-soft">Checking the sky...</span>
        : state.err ? <span className="dk-soft">The weather is not reachable right now.</span>
        : s && when ? <><b className="dk-big">{days === 0 ? 'Today' : days === 1 ? 'In 1 day' : `In ${days} days`}</b><span>{when.toLocaleDateString([], { weekday: 'long' })}, about {s.inches} inch{s.inches === 1 ? '' : 'es'}</span></>
        : <span>No snow in the next 2 weeks</span>}
      <span className="dk-place">{place.name}{place.name !== 'My area' && navigator.geolocation ? <button type="button" className="dk-mini" onClick={mine}>Use my area</button> : null}</span>
    </div>
  );
}
