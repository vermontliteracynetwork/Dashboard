// Build Queue 858 + 866 (2026-12-03): the student Computer is a widget dashboard now, like an iPad home screen.
// This file is the catalog of widgets a student can put on it, their sizes, and the saved layout per student.
import { NATIVE_GAME_CARDS } from './nativeGames';

export type WSize = 's' | 'm' | 'l'; // s = 1 tile, m = 2 tiles wide, l = 2 by 2
export const SIZES: WSize[] = ['s', 'm', 'l'];
export const SIZE_NAME: Record<WSize, string> = { s: 'Small', m: 'Wide', l: 'Big' };

export type WKind = 'clock' | 'day' | 'diary' | 'bank' | 'arcade' | 'app' | 'game' | 'countdown' | 'snow' | 'dogs' | 'heist';

export interface WidgetDef {
  key: string;
  kind: WKind;
  name: string;
  note: string;
  group: 'Apps' | 'Arcade games' | 'Winter';
  route?: string;
  action?: 'music' | 'whatsnew' | 'spin';
  icon?: string; // emoji picture for an app icon
  img?: string; // or a picture file
  pixel?: boolean;
  cover?: string; // Arcade game cover art
  size: WSize; // starting size
}

const app = (key: string, name: string, note: string, extra: Partial<WidgetDef>): WidgetDef => ({ key, kind: 'app', name, note, group: 'Apps', size: 's', ...extra });

// Her list (858): keep Clock and Calendar; remove Math, Literacy, Mail, Chat and Badges; Arcade games are not their own
// apps by default but can be added one by one.
export const WIDGETS: WidgetDef[] = [
  { key: 'clock', kind: 'clock', name: 'Clock', note: 'Tap to move the hands', group: 'Apps', size: 'm' },
  { key: 'day', kind: 'day', name: 'My day', note: 'My calendar and day plan', group: 'Apps', size: 'l' },
  { key: 'diary', kind: 'diary', name: 'My diary', note: 'With what is on my day plan', group: 'Apps', route: '/student/diary', size: 'm' },
  app('town', 'Town Square', 'Go to the town', { route: '/world/town', icon: '🌳' }),
  app('market', 'Marketplace', 'Shop with my coins', { route: '/student/marketplace', icon: '🛍️' }),
  { key: 'bank', kind: 'bank', name: 'Piggy Bank', note: 'My money and its chart', group: 'Apps', route: '/student/piggy-bank', size: 'm' },
  { key: 'arcade', kind: 'arcade', name: 'Arcade', note: 'All my games', group: 'Apps', route: '/student/games', size: 'm' },
  app('builder', 'Game Builder', 'Make my own games', { route: '/student/game-builder', icon: '🕹️' }),
  app('ecards', 'E-Cards', 'Make cards for family and friends', { route: '/student/ecards', icon: '💌' }),
  app('gus', 'Grammar Gus', 'The grammar machine', { route: '/student/grammar-gus', icon: '🧪' }),
  app('library', 'Library', 'Read and respond', { route: '/student/library', icon: '📚' }),
  app('lm', 'Literacy Manipulatives', 'Build sentences', { route: '/student/grammar', img: '/literacy/symbols/noun.png' }),
  app('assess', 'Assessments', 'My assessments', { route: '/student/assessments', icon: '🧭' }),
  app('petfinder', 'Pet Finder', 'Adopt a pet', { route: '/student/pet-finder', icon: '🐾' }),
  app('gym', "Buff Doge's Gym", 'Train my pets', { route: '/student/gym', img: '/pets/gym/doge.png' }),
  app('worldbox', 'World Box', 'Watch the Burrowbacks', { route: '/student/world-box', icon: '📏' }),
  app('feelings', 'Feelings', 'Check in', { route: '/student/feelings', icon: '🎡' }),
  app('supernature', 'Supernature', 'Explore', { route: '/student/supernature', img: '/games/supernature/theme/kitty-curiousIdleBreaker.gif' }),
  app('science', 'Science Lab', 'Experiments', { route: '/student/science-lab', icon: '🔬' }),
  app('cinema', 'Cinema', 'Watch videos', { route: '/student/cinema', icon: '🎬' }),
  // Build Queue 913: LearnGamify's Join page, opened inside the dashboard, added for every student.
  app('join', 'Join', 'Join a class game', { route: '/student/join', icon: '🎯' }),
  app('music', 'Music', 'Play songs', { action: 'music', icon: '🎵' }),
  app('spin', 'Daily Spin', 'Spin the wheel', { action: 'spin', icon: '🎡' }),
  app('whatsnew', "What's New", 'New things to try', { action: 'whatsnew', icon: '📖' }),
  ...NATIVE_GAME_CARDS.map((g): WidgetDef => ({ key: 'game:' + g.id, kind: 'game', name: g.title, note: 'From the Arcade', group: 'Arcade games', route: g.route, cover: g.cover, size: 'm' })),
  { key: 'countdown', kind: 'countdown', name: 'Christmas countdown', note: 'Days until Christmas', group: 'Winter', size: 's' },
  { key: 'snow', kind: 'snow', name: 'Next snow', note: 'When snow is coming', group: 'Winter', size: 's' },
  { key: 'dogs', kind: 'dogs', name: 'My dogs', note: 'Christmas dogs in a row', group: 'Winter', size: 'm' },
  // Build Queue 897: only on the shelf while the teacher has launched the Holiday Heist for this student.
  { key: 'heist', kind: 'heist', name: 'Holiday Heist', note: 'The Christmas mystery', group: 'Winter', size: 'l' },
];
export const widgetDef = (key: string) => WIDGETS.find((w) => w.key === key);

// Her six Christmas dogs (866), backgrounds cut out. Art by Stefanie Shank.
export const DOGS = [
  { id: 'd1', name: 'Santa hat' },
  { id: 'd2', name: 'Dancing Santas' },
  { id: 'd3', name: 'Cozy sweater' },
  { id: 'd4', name: 'Christmas tree' },
  { id: 'd5', name: 'Red bow' },
  { id: 'd6', name: 'Elf' },
].map((d, i) => ({ ...d, src: `/desktop/dogs/dog${i + 1}.webp`, still: `/desktop/dogs/dog${i + 1}_still.webp` }));
export const DOG_ART_CREDIT = 'Dog art: Stefanie Shank';

export const WALLPAPERS = [
  { id: 'sky', name: 'Sky', bg: 'linear-gradient(180deg, #8ec5ff 0%, #d7ecff 100%)' },
  { id: 'meadow', name: 'Meadow', bg: 'linear-gradient(180deg, #b7f0c0 0%, #f3ffe6 100%)' },
  { id: 'sunset', name: 'Sunset', bg: 'linear-gradient(180deg, #ffb48a 0%, #ffe3c2 100%)' },
  { id: 'grape', name: 'Grape', bg: 'linear-gradient(180deg, #b9a7ff 0%, #ece6ff 100%)' },
  { id: 'night', name: 'Night', bg: 'linear-gradient(180deg, #14205a 0%, #2c3f8f 100%)' },
];

export interface DeskWidget { key: string; size: WSize }
export interface DeskLayout {
  v: 1;
  widgets: DeskWidget[];
  dogs: string[]; // DOGS ids shown in the My dogs widget, in order
  pets: string[]; // StudentPet ids that climb around the dashboard
  wallpaper: string;
  winter: 'auto' | 'on' | 'off';
}

// The Christmas takeover runs by itself in December (her words: "Christmas theme takeover of the computer screen").
export const isChristmasSeason = (d = new Date()) => d.getMonth() === 11;
export const winterOn = (l: DeskLayout, d = new Date()) => (l.winter === 'auto' ? isChristmasSeason(d) : l.winter === 'on');

const BASE: DeskWidget[] = ['clock', 'day', 'town', 'market', 'bank', 'arcade', 'diary', 'builder', 'join'].map((key) => ({ key, size: widgetDef(key)!.size }));
const WINTER: DeskWidget[] = [{ key: 'countdown', size: 's' }, { key: 'snow', size: 's' }, { key: 'dogs', size: 'm' }];

export function defaultLayout(d = new Date()): DeskLayout {
  return { v: 1, widgets: isChristmasSeason(d) ? [...BASE.slice(0, 2), ...WINTER, ...BASE.slice(2)] : BASE, dogs: ['d1', 'd3', 'd4'], pets: [], wallpaper: 'sky', winter: 'auto' };
}

const key = (sid: string) => `desk-layout-${sid}`;
export function loadLayout(sid: string): DeskLayout {
  try {
    const raw = localStorage.getItem(key(sid));
    if (raw) {
      const l = JSON.parse(raw) as DeskLayout;
      if (l && l.v === 1 && Array.isArray(l.widgets)) return { ...defaultLayout(), ...l, widgets: l.widgets.filter((w) => widgetDef(w.key)) };
    }
  } catch { /* fall through */ }
  return defaultLayout();
}
export function saveLayout(sid: string, l: DeskLayout) {
  try { localStorage.setItem(key(sid), JSON.stringify(l)); } catch { /* storage full: keep going */ }
}

export const nextSize = (s: WSize, dir: 1 | -1): WSize => SIZES[Math.max(0, Math.min(2, SIZES.indexOf(s) + dir))];

// Days until Christmas Day (0 on the day itself). After Christmas it counts to next year's.
export function daysToChristmas(d = new Date()): number {
  const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  let xmas = new Date(d.getFullYear(), 11, 25);
  if (today > xmas) xmas = new Date(d.getFullYear() + 1, 11, 25);
  return Math.round((xmas.getTime() - today.getTime()) / 86400000);
}

// Clock app: how far a set time is from now, in words, using past and future (her grammar rule).
export function elapsedWords(setMin: number, nowMin: number): string {
  const diff = Math.round(setMin - nowMin);
  if (diff === 0) return 'That is the time now.';
  const a = Math.abs(diff), h = Math.floor(a / 60), m = a % 60;
  const parts = [h ? `${h} hour${h === 1 ? '' : 's'}` : '', m ? `${m} minute${m === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
  return diff > 0 ? `That is ${parts} in the future.` : `That is ${parts} in the past.`;
}

export function clockText(totalMin: number): string {
  const t = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60), m = t % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// My day planner: hourly items for today, saved per student and date.
export interface DayItem { id: string; hour: number; text: string; done?: boolean }
const dayKey = (sid: string, date: string) => `desk-day-${sid}-${date}`;
export function loadDay(sid: string, date: string): DayItem[] {
  try { return JSON.parse(localStorage.getItem(dayKey(sid, date)) || '[]') as DayItem[]; } catch { return []; }
}
export function saveDay(sid: string, date: string, items: DayItem[]) {
  try { localStorage.setItem(dayKey(sid, date), JSON.stringify(items)); } catch { /* fine */ }
}
export const hourText = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;

// "Add to my iPad calendar": a one-event .ics file that the iPad opens in its own Calendar app, with a reminder
// 10 minutes before, so the student gets the iPad's own notification.
export function icsFor(item: DayItem, date: string): string {
  const d = date.replace(/-/g, '');
  const hh = String(item.hour).padStart(2, '0'), end = String(Math.min(item.hour + 1, 23)).padStart(2, '0');
  const esc = item.text.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, ' ');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dashboard//My day//EN', 'BEGIN:VEVENT',
    `UID:${item.id}@dashboard`, `DTSTAMP:${d}T000000`, `DTSTART:${d}T${hh}0000`, `DTEND:${d}T${end}0000`, `SUMMARY:${esc}`,
    'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', `DESCRIPTION:${esc}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

// Next snow: Open-Meteo's free forecast (no key). Starts at Burlington, Vermont; a student can use their own location.
export const DEFAULT_PLACE = { lat: 44.48, lon: -73.21, name: 'Burlington area' };
export interface SnowDay { date: string; inches: number }
export function firstSnow(dates: string[], cm: number[]): SnowDay | null {
  for (let i = 0; i < dates.length; i++) if ((cm[i] ?? 0) >= 0.2) return { date: dates[i], inches: Math.round((cm[i] / 2.54) * 10) / 10 };
  return null;
}
