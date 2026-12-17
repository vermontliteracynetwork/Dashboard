// V2 Phase 2 (Build Queue 986): every time rule (Learn mode hours, the school day) reads the server's clock, not the
// iPad's, and the school's own time zone, so changing the iPad's date, time or time zone changes nothing.
// The offset is fetched once at start and again every 10 minutes; until the first answer the iPad's clock is used.
export const SCHOOL_TIME_ZONE = 'America/New_York';
let offset = 0;
let synced = false;
async function sync() {
  try {
    const t0 = Date.now();
    const r = await fetch('/api/time', { cache: 'no-store' });
    const t1 = Date.now();
    let server = NaN;
    if (r.ok && (r.headers.get('content-type') ?? '').includes('json')) server = Number((await r.json() as { now?: number }).now);
    if (!Number.isFinite(server)) server = Date.parse(r.headers.get('date') ?? '');
    if (Number.isFinite(server)) { offset = server - (t0 + t1) / 2; synced = true; }
  } catch { /* offline: keep the last offset */ }
}
if (typeof window !== 'undefined') { void sync(); window.setInterval(() => void sync(), 10 * 60 * 1000); }

export const serverNow = () => new Date(Date.now() + offset);
export const clockSynced = () => synced;

/** Weekday (0 Sunday) and hour in the school's time zone for an instant. */
export function schoolClock(d: Date = serverNow()): { day: number; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return { day, hour: Number(get('hour')) % 24, minute: Number(get('minute')) };
}

/** The school day's date (YYYY-MM-DD) in the school's time zone. */
export function schoolDayISO(d: Date = serverNow()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SCHOOL_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
