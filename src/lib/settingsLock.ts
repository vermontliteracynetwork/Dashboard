import { useEffect, useState } from 'react';
import { useStore } from '../store/store';

// Build Queue 849 (her words: "if its things that will change alot like the settings, i want them locked behind a
// settings subpage that only i can access"; her picks: her own PIN, "Just to stop accidents"). The PIN is kept as a
// SHA-256 hash in one shared row, so it is the same on every laptop and iPad, and it is never written in the page
// code. Once she types it, Settings stays open on that device until she taps Lock, taps Exit, or 30 minutes pass with
// no use. This is a guard against accidents by aides and specialists, not a security wall (the database does not
// check it, her answer to the report's question 2).
export const SETTINGS_PIN_OWNER = 'settings-pin';
const OPEN_KEY = 'teacher-settings-open-until';
const IDLE_MS = 30 * 60 * 1000;

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`iwd-settings:${pin.trim()}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function pinHash(): string | null {
  const row = useStore.getState().styleLooks.find((r) => r.ownerId === SETTINGS_PIN_OWNER);
  const h = (row?.look as { hash?: string } | undefined)?.hash;
  return typeof h === 'string' && h ? h : null;
}

export function usePinIsSet(): boolean {
  return useStore((s) => {
    const h = (s.styleLooks.find((r) => r.ownerId === SETTINGS_PIN_OWNER)?.look as { hash?: string } | undefined)?.hash;
    return !!h;
  });
}

export async function setPin(pin: string) {
  const hash = await hashPin(pin);
  useStore.getState().mergeStyleRow(SETTINGS_PIN_OWNER, { hash, at: new Date().toISOString() });
}

export async function checkPin(pin: string): Promise<boolean> {
  const h = pinHash();
  return !!h && (await hashPin(pin)) === h;
}

const listeners = new Set<() => void>();
const ping = () => listeners.forEach((f) => f());

export function settingsOpen(): boolean {
  try {
    const until = Number(localStorage.getItem(OPEN_KEY) || 0);
    return until > Date.now();
  } catch { return false; }
}

export function openSettings() {
  try { localStorage.setItem(OPEN_KEY, String(Date.now() + IDLE_MS)); } catch { /* fine */ }
  ping();
}

export function lockSettings() {
  try { localStorage.removeItem(OPEN_KEY); } catch { /* fine */ }
  ping();
}

// Any use of a teacher page while Settings is open keeps it open for another 30 minutes.
export function touchSettings() {
  if (settingsOpen()) { try { localStorage.setItem(OPEN_KEY, String(Date.now() + IDLE_MS)); } catch { /* fine */ } }
}

export function useSettingsOpen(): boolean {
  const [open, setOpen] = useState(settingsOpen);
  useEffect(() => {
    const f = () => setOpen(settingsOpen());
    listeners.add(f);
    const t = window.setInterval(f, 30_000);
    return () => { listeners.delete(f); window.clearInterval(t); };
  }, []);
  return open;
}
