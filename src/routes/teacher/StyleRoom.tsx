import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { PERSONALITIES } from '../../lib/npcPersonality';
import { useNavigate } from 'react-router-dom';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import TeacherNav from '../../components/TeacherNav';
import { useStore } from '../../store/store';
import { StyleCharacter, type StyleCharacterHandle } from '../../style/StyleCharacter';
import { SKIN_TONES, SKIN_TONE_LIST, SPECIES, asSpecies, canWearHair, defaultLook, speciesById } from '../../style/species';
import { SLOT_LABEL, SLOT_ORDER, type WardrobeItem } from '../../style/wardrobe';
import { useStyleCatalog, useStyleSettings } from '../../style/catalog';
import { PATTERNS, patternSwatch } from '../../style/patterns';
import ColorWheel from '../../style/ColorWheel';
import { styleSound } from '../../style/styleSounds';
import BawkGuide from '../../components/BawkGuide';
import { NPC_ROSTER, useNpcProfiles, useNpcRoster, type NpcProfile } from '../../style/npcs';
import { ROSTER_OWNER, rosterOf } from '../../style/npcRoster';
import { SPECIES_PRICE, PATTERN_PRICE, FREE_PATTERNS, asInventory, inventoryOwner, itemLock, money, patternLocked, speciesLocked, type Lock } from '../../style/shop';
import type { Paint, PatternId, SpeciesId, StyleLook, StyleMove, StyleOneShot, WardrobeSlot } from '../../style/types';

// Style (docs/STYLE.md). Teacher-only for now (direct teacher instruction:
// students don't get Style until she says it's ready; when she does, it
// opens from their pie menu). Two modes:
//  - Dress up: pick an animal, color every part of it, wear one outfit.
//  - Item workshop: every clothing item on its own (not on a character),
//    rename it and change its default colors and patterns, and preview it
//    on each animal (or all of them at once) while editing.

type Tab = 'body' | WardrobeSlot;
type Mode = 'dress' | 'workshop' | 'neighbors';
type Preview = 'item' | SpeciesId | 'all';

function isLook(x: unknown): x is StyleLook {
  const l = x as StyleLook;
  return !!l && typeof l === 'object' && !!l.species && !!l.body && !!l.outfit && SPECIES.some((s) => s.id === l.species);
}

function loadInitial(rowLook: unknown, owner: string): StyleLook {
  if (isLook(rowLook)) return rowLook;
  try {
    const raw = localStorage.getItem(`style-look:${owner}`);
    const parsed = raw ? JSON.parse(raw) : null;
    if (isLook(parsed)) return parsed;
  } catch { /* ignore */ }
  return defaultLook('dog');
}

const rand = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
function toHex(css: string): string {
  const c = document.createElement('canvas').getContext('2d');
  if (!c) return '#888888';
  c.fillStyle = css;
  return c.fillStyle as string;
}
const randHex = () => toHex(`hsl(${Math.floor(Math.random() * 360)} 70% 55%)`);
const randomPaint = (allowed?: PatternId[]): Paint => ({ pattern: Math.random() < 0.55 ? 'solid' : rand(allowed ?? PATTERNS.map((p) => p.id)), colors: [randHex(), randHex()] });

// Bawk's guided walkthrough (required the first time a student opens the
// Seamstress). Each step unlocks only the controls that step needs.
type WtStep = { id: string; text: string; allow: string[]; next?: boolean; finish?: boolean; tab?: Tab };
// Every clothing category gets its own step (teacher direction 2026-10-04),
// and None is always allowed. Each category step opens its own tab.
const cat = (tab: WardrobeSlot, text: string): WtStep => ({ id: `cat-${tab}`, text, allow: [`tab:${tab}`, 'items', 'zones'], next: true, tab });
const WT_STEPS: WtStep[] = [
  { id: 'hello', text: "Well, howdy! I'm Bawk. Welcome to the Seamstress, where you make your very own character! Tap Next to get started.", allow: [], next: true },
  { id: 'animal', text: 'First, pick your animal. Tap each one to see it. Your first animal is free! When you have the one you want, tap Next.', allow: ['species'], next: true, tab: 'body' },
  { id: 'fur', text: 'Make it yours! Tap a color button, then drag on the color wheel. You can color the fur, tummy, ears and paws. Tap Next when you like it.', allow: ['fur', 'belly'], next: true, tab: 'body' },
  cat('hat', 'Hats! Tap a hat to try it on, or tap None for no hat. Tap Next when you are ready.'),
  cat('face', 'Glasses! Try some on, or tap None. Tap Next when you are ready.'),
  cat('gear', 'Comfort gear, like ear defenders for loud places. Try them, or tap None. Tap Next.'),
  cat('top', 'Tops! Tap a shirt to put it on. Then pick a pattern for it. Solid, Stripes and Polka Dots are free. Tap Next when you are done.'),
  cat('bottom', 'Bottoms! Tap pants, shorts or a skirt, or tap None. Tap Next.'),
  cat('shoes', 'Shoes! Tap a pair to try them on, or tap None. Tap Next.'),
  cat('back', 'Back things, like a backpack or a cape. Try one, or tap None. Tap Next.'),
  cat('costume', 'Costumes turn you into someone brand new! The Space Alien is earned by playing Space Bowling. Tap Next.'),
  { id: 'locks', text: "See the gray locks? You can try those things on to see how they look, but you need to buy them with your Class Cash before you can save them. Tap Next.", allow: [], next: true },
  { id: 'wave', text: "Let's see your character move! Tap Wave.", allow: ['wave'] },
  { id: 'save', text: 'Lookin\' great! Tap Save my look to keep it. If something is locked, take it off first.', allow: ['save'] },
  { id: 'done', text: 'Bawk! You did it, partner! Your character is ready. Come back to the Seamstress any time to change your look. Tap Finish.', allow: [], finish: true },
];

export default function StyleRoom() {
  return <StyleRoomView owner="teacher" />;
}

// Shared by the teacher's Style (owner 'teacher', with the Item workshop and
// the release switch) and the students' Style (owner = their student id,
// Dress up only), so both always look and work the same.
export function StyleRoomView({ owner, studentMode = false, backTo = '/student/home' }: { owner: string; studentMode?: boolean; backTo?: string }) {
  const navigate = useNavigate();
  const settings = useStyleSettings();
  const setStyleReleased = useStore((s) => s.setStyleReleased);
  const [confirmRelease, setConfirmRelease] = useState(false);
  const row = useStore((s) => s.styleLooks.find((r) => r.ownerId === owner));
  const saveStyleLook = useStore((s) => s.saveStyleLook);
  const saveStyleCatalog = useStore((s) => s.saveStyleCatalog);
  const { items: catalog, overrides } = useStyleCatalog();
  const itemFor = (id: string) => catalog.find((i) => i.id === id);

  const [mode, setMode] = useState<Mode>('dress');
  // Teacher's Neighbors tab: which Neighbor is shown, and (when dressing
  // one) whose look the Dress up screen is editing.
  const npcProfiles = useNpcProfiles();
  const saveNpcProfile = useStore((s) => s.saveNpcProfile);
  const setNpcTitleOverride = useStore((s) => s.setNpcTitleOverride);
  const npcRoster = useNpcRoster();
  const styleRows = useStore((s) => s.styleLooks);
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  // Build Queue 205: a brand new Neighbor from scratch (starts as a dog in a plain outfit; she picks the rest).
  const addNeighbor = () => {
    const r = rosterOf(styleRows);
    const id = `custom-${Date.now().toString(36)}`;
    mergeStyleRow(ROSTER_OWNER, { ...r, added: [...(r.added ?? []), { id, name: 'New neighbor', title: 'Neighbor' }] });
    setNpcSel(id);
    setNpcAnimal(null);
    styleSound.save();
    flash('New neighbor added! Give them a name.');
    window.setTimeout(() => { const el = document.getElementById(`npc-name-${id}`) as HTMLInputElement | null; el?.focus(); el?.select(); }, 120);
  };
  // Build Queue 204: delete any Neighbor (built-in or one she made). Built-in ones can come back from "Bring back".
  const deleteNeighbor = (id: string) => {
    const r = rosterOf(styleRows);
    const name = npcProfiles[id]?.name ?? 'Neighbor';
    const isCustom = (r.added ?? []).some((a) => a.id === id);
    mergeStyleRow(ROSTER_OWNER, isCustom
      ? { ...r, added: (r.added ?? []).filter((a) => a.id !== id) }
      : { ...r, removed: [...new Set([...(r.removed ?? []), id])] });
    setNpcSel(npcRoster.find((e) => e.id !== id)?.id ?? '');
    setNpcAnimal(null);
    styleSound.tap();
    flash(`${name} left town.`);
  };
  const restoreNeighbor = (id: string) => {
    const r = rosterOf(styleRows);
    mergeStyleRow(ROSTER_OWNER, { ...r, removed: (r.removed ?? []).filter((x) => x !== id) });
    setNpcSel(id);
    styleSound.save();
    flash(`${npcProfiles[id]?.name ?? 'Neighbor'} is back in town!`);
  };
  const [npcSel, setNpcSel] = useState<string>(NPC_ROSTER[0]?.id ?? 'scout');
  const [dressNpc, setDressNpc] = useState<string | null>(null);
  const [npcAnimal, setNpcAnimal] = useState<SpeciesId | null>(null);
  const withAnimal = (l: StyleLook, sp: SpeciesId | null): StyleLook => (!sp || sp === l.species ? l : asSpecies(l, sp));
  const [saved, setSaved] = useState<StyleLook>(() => loadInitial(row?.look, owner));
  const [look, setLook] = useState<StyleLook>(saved);
  const [tab, setTab] = useState<Tab>('body');
  const [move, setMove] = useState<StyleMove>('idle');
  const [talking, setTalking] = useState(false);
  const [spin, setSpin] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const charRefs = useRef<(StyleCharacterHandle | null)[]>([]);
  const dirty = useMemo(() => JSON.stringify(look) !== JSON.stringify(saved), [look, saved]);

  // Item workshop state: the item being edited and its working copy.
  const [wsSlot, setWsSlot] = useState<WardrobeSlot>('hat');
  const [wsItemId, setWsItemId] = useState<string>('cheesehat');
  const wsItem = itemFor(wsItemId);
  const [wsName, setWsName] = useState('');
  const [wsZones, setWsZones] = useState<Paint[]>([]);
  const [preview, setPreview] = useState<Preview>('all');
  useEffect(() => {
    if (!wsItem) return;
    setWsName(wsItem.name);
    setWsZones(wsItem.zones.map((z) => structuredClone(z.paint)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wsItemId, overrides]);
  const wsDirty = !!wsItem && (wsName !== wsItem.name || JSON.stringify(wsZones) !== JSON.stringify(wsItem.zones.map((z) => z.paint)));

  useEffect(() => {
    if (!dressNpc && row && isLook(row.look) && !dirty) { setSaved(row.look); setLook(row.look); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row?.updatedAt]);

  const flash = (msg: string) => { setToast(msg); window.setTimeout(() => setToast(null), 2000); };

  const play = (m: StyleOneShot) => {
    charRefs.current.forEach((c) => c?.play(m));
    if (m === 'wave' && wtStep?.id === 'wave') wtNext();
    if (m === 'jump') styleSound.boing();
    else if (m === 'cheer') styleSound.cheer();
    else styleSound.tap();
  };

  // --- Students at the Seamstress: what they own and what's locked
  // (src/style/shop.ts). The teacher always has everything.
  const student = useStore((s) => s.students.find((st) => st.id === owner));
  const invRow = useStore((s) => s.styleLooks.find((r) => r.ownerId === inventoryOwner(owner)));
  const inv = useMemo(() => asInventory(invRow?.look), [invRow]);
  const buyStyle = useStore((s) => s.buyStyle);
  const updateInv = useStore((s) => s.updateStyleInventory);
  const unlockedIds = student?.unlockedCharacterIds ?? [];
  const lockOf = (item: WardrobeItem) => (studentMode ? itemLock(item, inv, unlockedIds) : null);
  const patLocked = (p: PatternId) => studentMode && patternLocked(p, inv);
  const spLocked = (sp: SpeciesId) => studentMode && speciesLocked(sp, inv);
  type Buy = { kind: 'species' | 'item' | 'pattern'; id: string; label: string; emoji: string; price: number; after?: () => void };
  const [buying, setBuying] = useState<Buy | null>(null);
  const confirmBuy = () => {
    if (!buying || !student) return;
    if (!buyStyle(owner, buying.kind, buying.id, buying.price, buying.label)) return;
    styleSound.buy();
    buying.after?.();
    flash(`You bought ${buying.label}!`);
    setBuying(null);
  };
  // Locked things the student is trying on right now (preview only).
  type LockedThing = { key: string; label: string; emoji: string; buy?: Buy; earn?: string };
  const lockedInLook: LockedThing[] = [];
  if (studentMode) {
    if (spLocked(look.species)) {
      const sp = speciesById(look.species);
      lockedInLook.push({ key: `sp-${sp.id}`, label: sp.name, emoji: sp.emoji, buy: { kind: 'species', id: sp.id, label: `the ${sp.name}`, emoji: sp.emoji, price: SPECIES_PRICE } });
    }
    for (const eq of Object.values(look.outfit)) {
      const item = eq ? itemFor(eq.itemId) : undefined;
      const lock = item ? lockOf(item) : null;
      if (!item || !lock) continue;
      lockedInLook.push(lock.kind === 'buy'
        ? { key: item.id, label: item.name, emoji: item.emoji, buy: { kind: 'item', id: item.id, label: `the ${item.name}`, emoji: item.emoji, price: lock.price } }
        : { key: item.id, label: item.name, emoji: item.emoji, earn: lock.label });
    }
  }
  const canSave = lockedInLook.length === 0;
  const takeOffLocked = () => {
    setLook((l) => {
      const outfit = { ...l.outfit };
      for (const [slot, eq] of Object.entries(outfit)) {
        const item = eq ? itemFor(eq.itemId) : undefined;
        if (item && lockOf(item)) delete outfit[slot as WardrobeSlot];
      }
      const species = spLocked(l.species) ? (inv.species[0] ?? saved.species) : l.species;
      return { ...l, species, body: species === l.species ? l.body : structuredClone(speciesById(species).defaultBody), outfit };
    });
    styleSound.swish();
  };
  const buyPattern = (p: PatternId, apply: () => void) => {
    const label = PATTERNS.find((x) => x.id === p)?.label ?? p;
    setBuying({ kind: 'pattern', id: p, label: `the ${label} pattern`, emoji: '🎨', price: PATTERN_PRICE, after: apply });
  };

  // --- Bawk's walkthrough
  const wtActive = studentMode && !inv.walkthroughDone;
  const [wtIndex, setWtIndex] = useState(0);
  const wtStep = wtActive ? WT_STEPS[Math.min(wtIndex, WT_STEPS.length - 1)] : null;
  const allow = (key: string) => !wtStep || wtStep.allow.includes(key);
  const lk = (key: string) => (allow(key) ? '' : ' wt-locked');
  // Bring the control this step needs into view (on an iPad in portrait it
  // may be below the fold, under Bawk's chat bar).
  useEffect(() => {
    const key = wtStep?.allow[0];
    if (!key) return;
    const t = window.setTimeout(() => document.querySelector(`[data-wt="${key}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    return () => window.clearTimeout(t);
  }, [wtStep?.id]);
  const wtNext = () => setWtIndex((i) => Math.min(i + 1, WT_STEPS.length - 1));
  const [freePick, setFreePick] = useState<SpeciesId | null>(null);
  useEffect(() => {
    if (wtStep?.tab) setTab(wtStep.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wtStep?.id]);
  // Next: on the animal step, confirm the free animal first (the pop-up only
  // shows when moving on, never while trying animals out).
  const wtNextPressed = () => {
    if (wtStep?.id === 'animal') { setFreePick(look.species); styleSound.tap(); return; }
    wtNext();
  };
  const finishWalkthrough = () => {
    updateInv(owner, { walkthroughDone: true });
    styleSound.save();
    navigate(backTo);
  };

  const equip = (slot: WardrobeSlot, itemId: string | null) => {
    setLook((l) => {
      const outfit = { ...l.outfit };
      // A costume replaces everything else (the clothes stay saved under it
      // and come back when it comes off); picking clothes takes it off.
      if (slot !== 'costume' && itemId) delete outfit.costume;
      if (!itemId) delete outfit[slot];
      else {
        const item = itemFor(itemId)!;
        outfit[slot] = { itemId, zones: item.zones.map((z) => structuredClone(z.paint)) };
      }
      return { ...l, outfit };
    });
    if (itemId) styleSound.pop(); else styleSound.swish();
  };

  const setZone = (slot: WardrobeSlot, i: number, paint: Paint) => {
    setLook((l) => {
      const eq = l.outfit[slot];
      if (!eq) return l;
      const zones = eq.zones.slice();
      zones[i] = paint;
      return { ...l, outfit: { ...l.outfit, [slot]: { ...eq, zones } } };
    });
  };

  const startDressNpc = (id: string) => {
    const p = npcProfiles[id];
    if (!p) return;
    const l = withAnimal(p.look, npcAnimal);
    setDressNpc(id);
    setSaved(l);
    setLook(l);
    setTab('body');
    setMode('dress');
    styleSound.pop();
  };
  const stopDressNpc = (toMode: Mode) => {
    const mine = loadInitial(row?.look, owner);
    setDressNpc(null);
    setSaved(mine);
    setLook(mine);
    setMode(toMode);
  };
  const save = () => {
    if (!canSave) { flash('Buy or take off the locked items first'); return; }
    if (dressNpc) {
      saveNpcProfile(dressNpc, { look });
      setSaved(look);
      styleSound.save();
      play('cheer');
      flash(`${npcProfiles[dressNpc]?.name ?? 'Neighbor'}'s look saved!`);
      return;
    }
    saveStyleLook(owner, look);
    if (wtStep?.id === 'save') wtNext();
    setSaved(look);
    styleSound.save();
    play('cheer');
    flash('Look saved!');
  };

  const saveItem = () => {
    if (!wsItem) return;
    const next = { ...overrides, [wsItem.id]: { name: wsName.trim() || wsItem.name, zones: wsZones } };
    saveStyleCatalog(next);
    styleSound.save();
    play('cheer');
    flash(`${wsName.trim() || wsItem.name} saved!`);
  };
  const resetItem = () => {
    if (!wsItem) return;
    const next = { ...overrides };
    delete next[wsItem.id];
    saveStyleCatalog(next);
    styleSound.swish();
    flash('Back to the original');
  };

  const surprise = () => {
    const species = studentMode && inv.species.length ? rand(inv.species) : rand(SPECIES).id;
    const outfit: StyleLook['outfit'] = {};
    for (const slot of SLOT_ORDER) {
      if (slot === 'costume' || (slot === 'hair' && !canWearHair(species))) continue;
      const options = catalog.filter((i) => i.slot === slot && !lockOf(i));
      const chance = slot === 'hair' ? 1 : slot === 'top' || slot === 'bottom' || slot === 'shoes' ? 0.9 : 0.4;
      if (options.length && Math.random() < chance) {
        const item = rand(options);
        outfit[slot] = { itemId: item.id, zones: item.zones.map(() => randomPaint(studentMode ? [...FREE_PATTERNS, ...inv.patterns] : undefined)) };
      }
    }
    const body = structuredClone(speciesById(species).defaultBody);
    if (species === 'person') { const skin: Paint = { pattern: 'solid', colors: [rand(SKIN_TONES), '#ffffff'] }; body.fur = skin; body.belly = skin; body.accent = skin; }
    else if (Math.random() < 0.5) body.fur = randomPaint(studentMode ? [...FREE_PATTERNS, ...inv.patterns] : undefined);
    setLook({ species, body, outfit });
    styleSound.pop();
    play('dance');
  };

  // What the stage shows.
  const stageLooks: { look: StyleLook; x: number; bodyless?: boolean }[] = useMemo(() => {
    if (mode === 'dress') return [{ look, x: 0 }];
    if (mode === 'neighbors') return npcProfiles[npcSel] ? [{ look: withAnimal(npcProfiles[npcSel].look, npcAnimal), x: 0 }] : [];
    if (!wsItem) return [];
    const outfitOnly: StyleLook['outfit'] = { [wsItem.slot]: { itemId: wsItem.id, zones: wsZones } };
    const on = (sp: SpeciesId): StyleLook => ({ species: sp, body: structuredClone(speciesById(sp).defaultBody), outfit: outfitOnly });
    if (preview === 'item') return [{ look: on('dog'), x: 0, bodyless: true }];
    if (preview === 'all') return SPECIES.map((sp, i) => ({ look: on(sp.id), x: (i - (SPECIES.length - 1) / 2) * 0.95 }));
    return [{ look: on(preview), x: 0 }];
  }, [mode, look, wsItem, wsZones, preview, npcProfiles, npcSel, npcAnimal]);
  const wide = stageLooks.length > 1;
  // "Item only" frames the item itself up close (a hat floats up where a
  // head would be, shoes sit on the floor).
  const itemOnly = mode === 'workshop' && preview === 'item';
  const focusY = !itemOnly || !wsItem ? 0.9 : ({ hair: 1.45, hat: 1.45, face: 1.25, gear: 1.25, top: 0.82, bottom: 0.4, shoes: 0.08, back: 0.8, costume: 0.8 } as Record<WardrobeSlot, number>)[wsItem.slot];
  const cam: [number, number, number] = wide ? [0, 1.6, 2.2 + stageLooks.length * 0.8] : itemOnly ? [0.9, focusY + 0.45, 1.9] : [0, 1.2, 3.3];

  // The Hair tab only exists for the Person (Build Queue 213); switching to another character leaves it.
  useEffect(() => { if (tab === 'hair' && !canWearHair(look.species)) setTab('body'); }, [tab, look.species]);
  // Build Queue 229 (her words 2026-10-15: "streamline the general view for teachers, emojis are not needed, buttons
  // can be organzied better for adults"): the teacher's Style shows plain words; students keep their emojis.
  const em = (e: string) => (studentMode ? e : '');
  const tabs: { id: Tab; label: string; emoji: string }[] = [
    { id: 'body', label: 'Body', emoji: '🐾' },
    ...SLOT_ORDER.filter((s) => s !== 'hair' || canWearHair(look.species)).map((s) => ({ id: s as Tab, label: SLOT_LABEL[s], emoji: catalog.find((i) => i.slot === s)?.emoji ?? '✨' })),
  ];

  return (
    <div className={studentMode ? 'style-student-shell' : 'app-shell'}>
      {!studentMode && <TeacherNav />}
      <div className={`style-room${wtActive ? ' wt-on' : ''}${studentMode ? '' : ' teacher'}`}>
        <header className="style-head">
          <div>
            {studentMode && (
              <button type="button" className="style-btn" style={{ marginBottom: 8 }} onClick={() => { if (!wtActive && dirty && canSave) save(); navigate(backTo); }}>
                ← {wtActive ? 'Finish later' : dirty && canSave ? 'Save and go back' : 'Back to my computer'}
              </button>
            )}
            <h1>{studentMode ? '🧵 The Seamstress' : 'Style'}</h1>
            {studentMode && student && <p className="style-note">💵 You have {money(student.coins)}</p>}
            {!studentMode && (
              <p className="style-note">
                Your character and the Neighbors.{' '}
                <button type="button" className={`style-release${settings.released ? ' on' : ''}`} onClick={() => setConfirmRelease(true)} aria-label={settings.released ? 'Student access is on. Change it.' : 'Student access is off. Change it.'}>
                  Student access: {settings.released ? 'On' : 'Off'}
                </button>
              </p>
            )}
          </div>
          {!studentMode && <div className="style-mode" role="tablist" aria-label="Style mode">
            {/* Build Queue 229 (her words 2026-10-15: "change style to only be my teacher character and the neightbors"):
                the Item workshop tab is gone from the teacher's Style. */}
            <button type="button" role="tab" aria-selected={mode === 'dress' && !dressNpc} className={`style-mode-btn${mode === 'dress' && !dressNpc ? ' on' : ''}`} onClick={() => { if (dressNpc) stopDressNpc('dress'); else setMode('dress'); styleSound.tap(); }}>My character</button>
            <button type="button" role="tab" aria-selected={mode === 'neighbors' || !!dressNpc} className={`style-mode-btn${mode === 'neighbors' || dressNpc ? ' on' : ''}`} onClick={() => { if (dressNpc) stopDressNpc('neighbors'); else setMode('neighbors'); styleSound.tap(); }}>Neighbors</button>
          </div>}
          {mode === 'neighbors' ? (
            <div className="style-head-actions"><span className="style-note">Pick a Neighbor, then change their animal, name, title, facts and clothes.</span></div>
          ) : mode === 'dress' ? (
            <div className="style-head-actions">
              {dressNpc && (
                <span className="style-dressing">
                  {em('🎨 ')}Dressing {npcProfiles[dressNpc]?.name}
                  <button type="button" className="style-btn" onClick={() => { stopDressNpc('neighbors'); styleSound.swish(); }}>← Back to Neighbors</button>
                </span>
              )}
              <span className="style-secondary">
                <button type="button" className={`style-btn${lk('surprise')}`} onClick={surprise}>{studentMode ? '🎲 Surprise me' : 'Random'}</button>
                <button type="button" className={`style-btn${lk('reset')}`} onClick={() => { setLook(defaultLook(look.species)); styleSound.swish(); }}>{studentMode ? '↺ Start over' : 'Reset'}</button>
                <button type="button" className={`style-btn${lk('undo')}`} disabled={!dirty} onClick={() => { setLook(saved); styleSound.swish(); }}>Undo changes</button>
              </span>
              <button type="button" data-wt="save" className={`style-btn primary${lk('save')}`} disabled={!canSave} onClick={save}>{!canSave ? `${em('🔒 ')}Locked items on` : dirty || wtStep?.id === 'save' ? (dressNpc ? `${em('💾 ')}Save ${npcProfiles[dressNpc]?.name}'s look` : `${em('💾 ')}Save my look`) : 'Saved'}</button>
            </div>
          ) : (
            <div className="style-head-actions">
              <button type="button" className="style-btn" disabled={!overrides[wsItemId]} onClick={resetItem}>↺ Back to original</button>
              <button type="button" className="style-btn" disabled={!wsDirty} onClick={() => { if (wsItem) { setWsName(wsItem.name); setWsZones(wsItem.zones.map((z) => structuredClone(z.paint))); styleSound.swish(); } }}>Undo changes</button>
              <button type="button" className="style-btn primary" disabled={!wsDirty} onClick={saveItem}>{wsDirty ? '💾 Save item' : '✓ Saved'}</button>
            </div>
          )}
        </header>

        <div className="style-main">
          <section className="style-stage">
            {mode === 'workshop' && (
              <div className="style-preview-row" aria-label="Preview on">
                <span>Preview:</span>
                {([['item', '🧵 Item only'], ...SPECIES.map((s) => [s.id, `${s.emoji} ${s.name}`]), ['all', '👥 All characters']] as [Preview, string][]).map(([id, label]) => (
                  <button key={id} type="button" className={`style-chip${preview === id ? ' on' : ''}`} onClick={() => { setPreview(id); styleSound.tap(); }}>{label}</button>
                ))}
              </div>
            )}
            <div className="style-canvas">
              <Canvas camera={{ position: cam, fov: 40 }} shadows dpr={[1, 2]} key={`${wide}-${itemOnly}-${focusY}`}>
                <color attach="background" args={['#fde8ff']} />
                <ambientLight intensity={0.8} />
                <hemisphereLight args={['#ffffff', '#f3d6ff', 0.5]} />
                <directionalLight position={[2.5, 4, 3]} intensity={1.25} castShadow />
                <directionalLight position={[-3, 2, -2]} intensity={0.45} color="#b8d8ff" />
                <Suspense fallback={null}>
                  {stageLooks.map((s, i) => (
                    <group key={`${s.look.species}-${i}`} position={[s.x, 0, 0]} rotation={[0, spin, 0]}>
                      <StyleCharacter ref={(h) => { charRefs.current[i] = h; }} look={s.look} move={move} talking={talking} bodyless={s.bodyless} />
                    </group>
                  ))}
                </Suspense>
                <ContactShadows position={[0, 0.001, 0]} opacity={0.3} scale={wide ? 9 : 4} blur={2.4} far={2} />
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
                  <circleGeometry args={[wide ? 3.8 : 1.3, 48]} />
                  <meshStandardMaterial color="#ffffff" />
                </mesh>
                <OrbitControls target={[0, focusY, 0]} enablePan={false} minDistance={0.8} maxDistance={9} maxPolarAngle={Math.PI / 1.9} />
              </Canvas>
              {toast && <div className="style-toast">{em('✨ ')}{toast}</div>}
              {lockedInLook.length > 0 && (
                <div className="style-locked-note" role="status">
                  <strong>🔒 You are wearing locked items. Want to purchase?</strong>
                  <div className="style-locked-list">
                    {lockedInLook.map((t) => t.buy ? (
                      <button key={t.key} type="button" className="style-btn primary" onClick={() => setBuying(t.buy!)}>{t.emoji} Buy {t.label} {money(t.buy.price)}</button>
                    ) : (
                      <span key={t.key} className="style-earn">{t.emoji} {t.label}: {t.earn}</span>
                    ))}
                    <button type="button" className="style-btn" onClick={takeOffLocked}>Take them off</button>
                  </div>
                </div>
              )}
            </div>
            <div className="style-anim">
              <div className={`style-anim-group${lk('move')}`}>
                <span className="style-anim-label">Move</span>
                {(['idle', 'walk', 'run', 'swim', 'tread'] as StyleMove[]).map((m) => (
                  <button key={m} type="button" className={`style-chip${move === m ? ' on' : ''}`} onClick={() => { setMove(m); styleSound.tap(); }}>
                    {m === 'idle' ? `${em('🧍 ')}Stand` : m === 'walk' ? `${em('🚶 ')}Walk` : m === 'run' ? `${em('🏃 ')}Run` : m === 'swim' ? `${em('🏊 ')}Swim` : `${em('🌊 ')}Tread water`}
                  </button>
                ))}
                <button type="button" className="style-chip" onClick={() => play('jump')}>{em('🦘 ')}Jump</button>
                <button type="button" className="style-chip" onClick={() => setSpin((s) => s + Math.PI / 4)} aria-label="Turn left">⟲ Turn</button>
                <button type="button" className="style-chip" onClick={() => setSpin((s) => s - Math.PI / 4)} aria-label="Turn right">Turn ⟳</button>
              </div>
              <div className="style-anim-group">
                <span className="style-anim-label">Emotes</span>
                <button type="button" data-wt="wave" className={`style-chip${lk('wave')}`} onClick={() => play('wave')}>{em('👋 ')}Wave</button>
                <button type="button" className={`style-chip${talking ? ' on' : ''}${lk('emote')}`} onClick={() => { setTalking((v) => !v); styleSound.tap(); }}>{em('💬 ')}{talking ? 'Stop talking' : 'Talk'}</button>
                <button type="button" className={`style-chip${lk('emote')}`} onClick={() => play('cheer')}>{em('🙌 ')}Cheer</button>
                <button type="button" className={`style-chip${lk('emote')}`} onClick={() => play('dance')}>{em('💃 ')}Dance</button>
              </div>
            </div>
          </section>

          <section className="style-panel">
            {mode === 'neighbors' ? (
              <NeighborsPanel
                profiles={npcRoster.map((e) => npcProfiles[e.id]).filter(Boolean)}
                removed={NPC_ROSTER.filter((e) => !npcRoster.some((r) => r.id === e.id)).map((e) => npcProfiles[e.id]).filter(Boolean)}
                onAdd={addNeighbor}
                onDelete={deleteNeighbor}
                onRestore={restoreNeighbor}
                onRename={(id, name) => { saveNpcProfile(id, { name: name.trim() }); styleSound.save(); flash(`Renamed to ${name.trim()}!`); }}
                selected={npcSel}
                animal={npcAnimal}
                onAnimal={(sp) => { setNpcAnimal(sp === npcProfiles[npcSel]?.look.species ? null : sp); styleSound.pop(); window.setTimeout(() => charRefs.current[0]?.play('wave'), 150); }}
                onSelect={(id) => { setNpcSel(id); setNpcAnimal(null); styleSound.tap(); }}
                onDress={(id) => { if (npcAnimal) saveNpcProfile(id, { look: withAnimal(npcProfiles[id].look, npcAnimal) }); setNpcAnimal(null); startDressNpc(id); }}
                onSaveDetails={(id, name, title, facts, personality) => {
                  // Name, title, facts and personality save together in one write (Build Queue 227, 228).
                  saveNpcProfile(id, { name: name.trim(), title: title.trim(), facts, personality, ...(npcAnimal ? { look: withAnimal(npcProfiles[id].look, npcAnimal) } : {}) });
                  setNpcAnimal(null);
                  setNpcTitleOverride(id, title.trim() === npcRoster.find((e) => e.id === id)?.defaultTitle ? null : title);
                  styleSound.save();
                  flash(`${name.trim() || 'Neighbor'} saved!`);
                }}
              />
            ) : mode === 'dress' ? (
              <>
                <nav className="style-tabs" aria-label="Style categories">
                  {tabs.map((t) => (
                    <button key={t.id} type="button" data-wt={`tab:${t.id}`} className={`style-tab${tab === t.id ? ' on' : ''}${lk(`tab:${t.id}`)}`} onClick={() => { setTab(t.id); styleSound.tap(); }}>
                      {studentMode && <span aria-hidden="true">{t.emoji}</span>}{t.label}
                    </button>
                  ))}
                </nav>
                {tab === 'body' ? (
                  <div className="style-section">
                    <h2>Pick your character</h2>
                    <div data-wt="species" className={`style-grid${lk('species')}`}>
                      {SPECIES.map((sp) => (
                        <button key={sp.id} type="button" className={`style-tile${look.species === sp.id ? ' on' : ''}${spLocked(sp.id) ? ' locked' : ''}`}
                          onClick={() => {
                            setLook((l) => asSpecies(l, sp.id)); styleSound.pop(); play('wave');
                          }}>
                          {studentMode && <span className="style-tile-emoji">{sp.emoji}</span>}{sp.name}
                          {spLocked(sp.id) ? <span className="style-tile-lock" aria-label="Locked">🔒 {money(SPECIES_PRICE)}</span> : null}
                        </button>
                      ))}
                    </div>
                    {studentMode && !wtActive && inv.species.length > 0 && <p className="style-note">Your first animal was free. Each new animal costs {money(SPECIES_PRICE)}.</p>}
                    {look.species === 'person' ? (
                      <div className="style-paint">
                        <h3>Skin tone</h3>
                        <div className="style-skin-tones" role="radiogroup" aria-label="Skin tone">
                          {SKIN_TONE_LIST.map((t) => {
                            const on = look.body.fur.colors[0].toLowerCase() === t.hex;
                            return (
                              <button key={t.hex} type="button" role="radio" aria-checked={on} aria-label={t.name} title={t.name} className={`style-skin${on ? ' on' : ''}`} style={{ background: t.hex }}
                                onClick={() => { const p: Paint = { pattern: 'solid', colors: [t.hex, '#ffffff'] }; setLook((l) => ({ ...l, body: { ...l.body, fur: p, belly: p, accent: p } })); styleSound.pop(); }} />
                            );
                          })}
                        </div>
                      </div>
                    ) : <>
                    <div data-wt="fur" className={lk('fur')}>
                      <PaintEditor label="Fur" paint={look.body.fur} onChange={(p) => setLook((l) => ({ ...l, body: { ...l.body, fur: p } }))} isLocked={patLocked} onLocked={(pt) => buyPattern(pt, () => setLook((l) => ({ ...l, body: { ...l.body, fur: { ...l.body.fur, pattern: pt } } })))} />
                    </div>
                    </>}
                    <div className={lk('belly')}>
                    {look.species !== 'person' && <>
                      <PaintEditor label={look.species === 'frog' ? 'Tummy & chin' : look.species === 'chicken' ? 'Tummy & cheeks' : look.species === 'fox' ? 'Tummy, cheeks & tail tip' : 'Tummy & muzzle'} paint={look.body.belly} onChange={(p) => setLook((l) => ({ ...l, body: { ...l.body, belly: p } }))} isLocked={patLocked} onLocked={(pt) => buyPattern(pt, () => setLook((l) => ({ ...l, body: { ...l.body, belly: { ...l.body.belly, pattern: pt } } })))} />
                      <PaintEditor label={look.species === 'frog' ? 'Spots & feet' : look.species === 'capybara' ? 'Nose tip, ears & feet' : look.species === 'chicken' ? 'Beak & feet' : look.species === 'fox' ? 'Paws & feet' : 'Ears, paws & feet'} paint={look.body.accent} onChange={(p) => setLook((l) => ({ ...l, body: { ...l.body, accent: p } }))} isLocked={patLocked} onLocked={(pt) => buyPattern(pt, () => setLook((l) => ({ ...l, body: { ...l.body, accent: { ...l.body.accent, pattern: pt } } })))} />
                    </>}
                      <ColorOnlyEditor label="Eyes" color={look.body.eyes} onChange={(c) => setLook((l) => ({ ...l, body: { ...l.body, eyes: c } }))} />
                      <ColorOnlyEditor label={look.species === 'chicken' ? 'Comb & wattle' : look.species === 'person' ? 'Eyebrows' : 'Nose'} color={look.body.nose} onChange={(c) => setLook((l) => ({ ...l, body: { ...l.body, nose: c } }))} />
                    </div>
                  </div>
                ) : (
                  <div className="style-section">
                    <h2>{SLOT_LABEL[tab]}</h2>
                    {tab === 'costume' && <p className="style-note">A costume turns your character into someone new, from head to toe. Your clothes are kept and come back when you take it off.</p>}
                    {tab !== 'costume' && look.outfit.costume && <p className="style-note">You are wearing a costume. Picking something here takes the costume off.</p>}
                    <div data-wt="items" className={lk('items')}>
                      <ItemGrid items={catalog.filter((i) => i.slot === tab)} selected={look.outfit[tab]?.itemId ?? null} onPick={(id) => equip(tab, id)} allowNone locked={studentMode ? lockOf : undefined} plain={!studentMode} />
                    </div>
                    <div data-wt="zones" className={lk('zones')}>
                      {(() => {
                        const eq = look.outfit[tab];
                        const item = eq ? itemFor(eq.itemId) : undefined;
                        if (!eq || !item) return null;
                        const lock = lockOf(item);
                        if (lock) return <p className="style-note">🔒 This is a preview in its own colors. {lock.kind === 'buy' ? `Buy it for ${money(lock.price)} to change its colors and save it.` : lock.label + ' to earn it.'}</p>;
                        return item.zones.map((z, i) => (
                          <PaintEditor key={`${item.id}-${i}`} label={`${item.name}: ${z.label}`} paint={eq.zones[i] ?? z.paint} onChange={(p) => setZone(tab, i, p)}
                            isLocked={patLocked} onLocked={(pt) => buyPattern(pt, () => setZone(tab, i, { ...(eq.zones[i] ?? z.paint), pattern: pt }))} />
                        ));
                      })()}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <nav className="style-tabs" aria-label="Item categories">
                  {SLOT_ORDER.map((s) => (
                    <button key={s} type="button" className={`style-tab${wsSlot === s ? ' on' : ''}`} onClick={() => { setWsSlot(s); styleSound.tap(); }}>
                      <span aria-hidden="true">{catalog.find((i) => i.slot === s)?.emoji ?? '✨'}</span>{SLOT_LABEL[s]}
                    </button>
                  ))}
                </nav>
                <div className="style-section">
                  <h2>All {SLOT_LABEL[wsSlot]}</h2>
                  <ItemGrid items={catalog.filter((i) => i.slot === wsSlot)} selected={wsItemId} onPick={(id) => { if (id) { setWsItemId(id); styleSound.pop(); } }} edited={overrides} />
                  {wsItem && (
                    <>
                      <div className="style-paint">
                        <h3>Item name</h3>
                        <input className="style-name-input" value={wsName} maxLength={40} onChange={(e) => setWsName(e.target.value.replace(/—/g, '-'))} aria-label="Item name" />
                      </div>
                      {wsItem.zones.map((z, i) => (
                        <PaintEditor key={`${wsItem.id}-${i}`} label={`Default ${z.label.toLowerCase()}`} paint={wsZones[i] ?? z.paint} onChange={(p) => setWsZones((zs) => { const next = zs.slice(); next[i] = p; return next; })} />
                      ))}
                      <p className="style-note">Saved changes become this item's new look for everyone, including students who already own it.</p>
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
      {buying && student && (
        <div className="style-confirm-backdrop" onClick={() => setBuying(null)}>
          <div className="style-confirm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h2>{buying.emoji} Buy {buying.label}?</h2>
            <p>It costs <strong>{money(buying.price)}</strong>. You have {money(student.coins)}.</p>
            {student.coins < buying.price && <p>You need {money(buying.price - student.coins)} more. Keep working to earn more Class Cash!</p>}
            <div className="style-head-actions">
              <button type="button" className="style-btn" onClick={() => setBuying(null)}>Not now</button>
              {student.coins >= buying.price && <button type="button" className="style-btn primary" onClick={confirmBuy}>Buy it for {money(buying.price)}</button>}
            </div>
          </div>
        </div>
      )}
      {freePick && (
        <div className="style-confirm-backdrop" onClick={() => setFreePick(null)}>
          <div className="style-confirm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h2>{speciesById(freePick).emoji} Pick the {speciesById(freePick).name}?</h2>
            <p>Your first animal is free, and it is yours to keep. More animals cost {money(SPECIES_PRICE)} each later.</p>
            <div className="style-head-actions">
              <button type="button" className="style-btn" onClick={() => setFreePick(null)}>Look at the others</button>
              <button type="button" className="style-btn primary" onClick={() => { updateInv(owner, { species: [freePick] }); setFreePick(null); styleSound.cheer(); play('cheer'); wtNext(); }}>
                Yes, the {speciesById(freePick).name}!
              </button>
            </div>
          </div>
        </div>
      )}
      {wtStep && (
        <BawkGuide message={wtStep.text} talkKey={wtStep.id} step={`Step ${Math.min(wtIndex, WT_STEPS.length - 1) + 1} of ${WT_STEPS.length}`}>
          {wtStep.next && <button type="button" className="style-btn primary" onClick={wtNextPressed}>Next ➜</button>}
          {wtStep.finish && <button type="button" className="style-btn primary" onClick={finishWalkthrough}>Finish 🎉</button>}
        </BawkGuide>
      )}
      {confirmRelease && (
        <div className="style-confirm-backdrop" onClick={() => setConfirmRelease(false)}>
          <div className="style-confirm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            {settings.released ? (
              <>
                <h2>Turn Style off for students?</h2>
                <p>Students go back to their old characters and the Style button leaves their pie menu. Their saved looks are kept.</p>
              </>
            ) : (
              <>
                <h2>Turn Style on for students?</h2>
                <p>Students get a Style button in their pie menu, and the character they walk around Town Square with becomes their Style animal. You can turn it off again any time.</p>
              </>
            )}
            <div className="style-head-actions">
              <button type="button" className="style-btn" onClick={() => setConfirmRelease(false)}>Cancel</button>
              <button type="button" className="style-btn primary" onClick={() => { setStyleReleased(!settings.released); setConfirmRelease(false); styleSound.save(); }}>
                {settings.released ? 'Turn off' : 'Turn on'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// The teacher's Neighbors screen (Build Queue 193, her words 2026-10-15: "redo this design so its easier to
// navigate"). Two steps: tap a Neighbor in the picker grid, then edit that one in a roomy card below: animal,
// name, title, one box per fact, and Save / Dress buttons that always stay inside the card. Build Queue 204 to
// 206 (same day): Neighbors and Townspeople are one "Neighbors" list, any of them can be deleted (built-in ones
// can be brought back), "➕ Add a neighbor" makes one from scratch, and the name saves itself when she renames.
function NeighborsPanel({ profiles, removed, selected, animal, onAnimal, onSelect, onDress, onSaveDetails, onAdd, onDelete, onRestore, onRename }: {
  profiles: NpcProfile[];
  removed: NpcProfile[];
  selected: string;
  animal: SpeciesId | null;
  onAnimal: (sp: SpeciesId) => void;
  onSelect: (id: string) => void;
  onDress: (id: string) => void;
  onSaveDetails: (id: string, name: string, title: string, facts: string[], personality: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onRestore: (id: string) => void;
  onRename: (id: string, name: string) => void;
}) {
  const p = profiles.find((x) => x.id === selected) ?? profiles[0];
  return (
    <div className="style-section npc-panel">
      <h2 className="npc-group">Neighbors <small>({profiles.length})</small></h2>
      <div className="npc-picker" role="listbox" aria-label="Neighbors">
        {profiles.map((x) => (
          <button key={x.id} type="button" role="option" aria-selected={x.id === p?.id} className={`npc-pick${x.id === p?.id ? ' on' : ''}`} onClick={() => onSelect(x.id)}>
            <b>{x.name}</b>
            <small>{speciesById(x.id === p?.id && animal ? animal : x.look.species).name}</small>
            <small>{x.title}</small>
          </button>
        ))}
        <button type="button" className="npc-pick npc-pick-add" onClick={onAdd}>
          <b>+ Add a neighbor</b>
          <small>Start from scratch</small>
        </button>
      </div>
      {removed.length > 0 && (
        <div className="npc-restore">
          <span className="npc-label">Deleted (tap to bring back):</span>
          {removed.map((x) => (
            <button key={x.id} type="button" className="style-chip" onClick={() => onRestore(x.id)}>{x.name}</button>
          ))}
        </div>
      )}
      {p ? (
        <NeighborEditor key={`${p.id}-${p.title}-${p.facts.join('|')}-${p.look.species}-${p.personality ?? ''}`} p={p} animal={animal} onAnimal={onAnimal} onDress={onDress} onSave={onSaveDetails} onDelete={onDelete} onRename={onRename} />
      ) : (
        <p className="style-note">No neighbors in town yet. Tap Add a neighbor.</p>
      )}
    </div>
  );
}

function NeighborEditor({ p, animal, onAnimal, onDress, onSave, onDelete, onRename }: {
  p: NpcProfile; animal: SpeciesId | null; onAnimal: (sp: SpeciesId) => void; onDress: (id: string) => void;
  onSave: (id: string, name: string, title: string, facts: string[], personality: string) => void;
  onDelete: (id: string) => void; onRename: (id: string, name: string) => void;
}) {
  const [name, setName] = useState(p.name);
  const [askDelete, setAskDelete] = useState(false);
  const [personality, setPersonality] = useState(p.personality ?? 'friendly');
  const commitName = () => { if (name.trim() && name.trim() !== p.name) onRename(p.id, name); };
  const [title, setTitle] = useState(p.title);
  const [facts, setFacts] = useState<string[]>(p.facts.length ? p.facts : ['']);
  const clean = (t: string) => t.replace(/—/g, '-');
  const factList = facts.map((f) => f.trim()).filter(Boolean);
  const species = animal ?? p.look.species;
  const changed = name !== p.name || title !== p.title || factList.join('|') !== p.facts.join('|') || species !== p.look.species || personality !== (p.personality ?? 'friendly');
  const setFact = (i: number, v: string) => setFacts((fs) => fs.map((f, j) => (j === i ? clean(v) : f)));
  return (
    <div className="npc-editor">
      <div className="npc-editor-head">
        <div>
          <h2>{name.trim() || p.defaultName}</h2>
          <small>Neighbor{changed ? ' · not saved yet' : ''}</small>
        </div>
        <button type="button" className="style-chip npc-rename" onClick={() => { const el = document.getElementById(`npc-name-${p.id}`) as HTMLInputElement | null; el?.focus(); el?.select(); }}>Rename</button>
      </div>

      <div className="npc-field">
        <h3>Animal</h3>
        <div className="npc-animals" role="radiogroup" aria-label={`${p.name}'s animal`}>
          {SPECIES.map((sp) => (
            <button key={sp.id} type="button" role="radio" aria-checked={species === sp.id} className={`npc-animal${species === sp.id ? ' on' : ''}`} onClick={() => onAnimal(sp.id)}>
              {sp.name}
            </button>
          ))}
        </div>
        {species !== p.look.species && <p className="style-note">Their clothes stay on. Use Dress to change their colors.</p>}
      </div>

      <div className="npc-two">
        <label className="npc-field">
          <span className="npc-label">Name</span>
          <input id={`npc-name-${p.id}`} className="style-name-input" value={name} maxLength={30} onChange={(e) => setName(clean(e.target.value))} onBlur={commitName} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
        </label>
        <label className="npc-field">
          <span className="npc-label">Title or job</span>
          <input id={`npc-title-${p.id}`} className="style-name-input" value={title} maxLength={40} placeholder="the Mayor" onChange={(e) => setTitle(clean(e.target.value))} />
        </label>
      </div>

      <div className="npc-field">
        <h3>Personality <small>(how they talk to students in Town Square)</small></h3>
        <div className="npc-personalities" role="radiogroup" aria-label={`${p.name}'s personality`}>
          {PERSONALITIES.map((pp) => (
            <button key={pp.id} type="button" role="radio" aria-checked={personality === pp.id} className={`npc-personality${personality === pp.id ? ' on' : ''}`} onClick={() => setPersonality(pp.id)}>
              <b>{pp.label}</b><small>{pp.short}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="npc-field">
        <h3>Facts <small>(students see these when they tap "About" in Town Square)</small></h3>
        <div className="npc-facts-list">
          {facts.map((f, i) => (
            <div key={i} className="npc-fact">
              <input id={`npc-fact-${p.id}-${i}`} className="style-name-input" value={f} maxLength={80} placeholder={i === 0 ? 'Loves pancakes' : 'Another fact'} aria-label={`Fact ${i + 1}`} onChange={(e) => setFact(i, e.target.value)} />
              <button type="button" className="npc-fact-x" aria-label={`Remove fact ${i + 1}`} onClick={() => setFacts((fs) => (fs.length > 1 ? fs.filter((_, j) => j !== i) : ['']))}>✕</button>
            </div>
          ))}
          <button type="button" className="style-btn npc-fact-add" onClick={() => setFacts((fs) => [...fs, ''])}>+ Add a fact</button>
        </div>
      </div>

      <div className="npc-editor-actions">
        <button type="button" className="style-btn" onClick={() => onDress(p.id)}>Dress {name.trim() || p.name}</button>
        <button type="button" className="style-btn primary" disabled={!changed || !name.trim()} onClick={() => onSave(p.id, name, title, factList, personality)}>{changed ? 'Save changes' : 'Saved'}</button>
      </div>
      {askDelete ? (
        <div className="npc-delete-ask" role="alertdialog" aria-label={`Delete ${p.name}?`}>
          <p>Delete <b>{p.name}</b>? Students will not see them in Town Square anymore.</p>
          <div className="npc-editor-actions">
            <button type="button" className="style-btn" onClick={() => setAskDelete(false)}>Keep {p.name}</button>
            <button type="button" className="style-btn npc-delete-yes" onClick={() => onDelete(p.id)}>Yes, delete</button>
          </div>
        </div>
      ) : (
        <button type="button" className="style-btn npc-delete" onClick={() => setAskDelete(true)}>Delete {p.name}</button>
      )}
    </div>
  );
}

function ItemGrid({ items, selected, onPick, allowNone, edited, locked, plain }: { items: WardrobeItem[]; selected: string | null; onPick: (id: string | null) => void; allowNone?: boolean; edited?: Record<string, unknown>; locked?: (item: WardrobeItem) => Lock | null; plain?: boolean }) {
  return (
    <div className="style-grid">
      {allowNone && (
        <button type="button" className={`style-tile${!selected ? ' on' : ''}`} onClick={() => onPick(null)}>
          {!plain && <span className="style-tile-emoji">🚫</span>}None
        </button>
      )}
      {items.map((item) => {
        const lock = locked?.(item) ?? null;
        return (
          <button key={item.id} type="button" className={`style-tile${selected === item.id ? ' on' : ''}${lock ? ' locked' : ''}`} onClick={() => onPick(item.id)}>
            {!plain && <span className="style-tile-emoji">{item.emoji}</span>}{item.name}
            {edited?.[item.id] ? <span className="style-tile-badge">edited</span> : null}
            {lock ? <span className="style-tile-lock" aria-label="Locked">🔒 {lock.kind === 'buy' ? money(lock.price) : 'Earn it'}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

// One color zone: pattern chips plus its two colors on the color wheel.
function PaintEditor({ label, paint, onChange, isLocked, onLocked }: { label: string; paint: Paint; onChange: (p: Paint) => void; isLocked?: (p: PatternId) => boolean; onLocked?: (p: PatternId) => void }) {
  const [which, setWhich] = useState<0 | 1 | null>(null);
  return (
    <div className="style-paint">
      <h3>{label}</h3>
      <div className="style-patterns">
        {PATTERNS.map((pt) => {
          const locked = isLocked?.(pt.id) ?? false;
          return (
            <button key={pt.id} type="button" className={`style-pattern${paint.pattern === pt.id ? ' on' : ''}${locked ? ' locked' : ''}`}
              aria-label={locked ? `${pt.label}, locked, $5` : pt.label}
              onClick={() => { if (locked) { onLocked?.(pt.id); styleSound.tap(); return; } onChange({ ...paint, pattern: pt.id }); styleSound.pop(); }}>
              <img src={patternSwatch({ pattern: pt.id, colors: paint.colors })} alt="" />
              {locked && <span className="style-pattern-lock" aria-hidden="true">🔒</span>}
              <span>{pt.label}</span>
            </button>
          );
        })}
      </div>
      <div className="style-color-row">
        <button type="button" className={`style-color-btn${which === 0 ? ' on' : ''}`} onClick={() => setWhich(which === 0 ? null : 0)}>
          <span style={{ background: paint.colors[0] }} />{paint.pattern === 'solid' ? 'Color' : 'Main color'}
        </button>
        {paint.pattern !== 'solid' && (
          <button type="button" className={`style-color-btn${which === 1 ? ' on' : ''}`} onClick={() => setWhich(which === 1 ? null : 1)}>
            <span style={{ background: paint.colors[1] }} />Pattern color
          </button>
        )}
      </div>
      {which !== null && (
        <ColorWheel value={paint.colors[which]} onChange={(hex) => {
          const colors: [string, string] = [...paint.colors];
          colors[which] = hex;
          onChange({ ...paint, colors });
          styleSound.chirp();
        }} />
      )}
    </div>
  );
}

function ColorOnlyEditor({ label, color, onChange }: { label: string; color: string; onChange: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="style-paint">
      <h3>{label}</h3>
      <div className="style-color-row">
        <button type="button" className={`style-color-btn${open ? ' on' : ''}`} onClick={() => setOpen((v) => !v)}>
          <span style={{ background: color }} />Pick a color
        </button>
      </div>
      {open && <ColorWheel value={color} onChange={(c) => { onChange(c); styleSound.chirp(); }} />}
    </div>
  );
}
