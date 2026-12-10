// Holiday Heist: where the quest meets the store. Progress is the `heist:<studentId>` row in style_looks and the
// teacher's setup is the `heist:config` row (no new SQL). heistEvent() is the one door every dashboard app reports
// through (questions, active time, songs, videos, finished games, hidden finds, apps added); it runs the auto-check.
// The teacher's preview keeps its progress on this computer only, so it never touches a real student.
import { useCallback, useState } from 'react';
import { useStore } from '../../store/store';
import { applyEvent, isPlayer, normalize, normalizeConfig } from './state';
import type { HeistConfig, HeistEvent, HeistProgress } from './types';

export const CONFIG_OWNER = 'heist:config';
export const progressOwner = (sid: string) => `heist:${sid}`;
export const PREVIEW_KEY = 'heist-preview-progress';

type Looks = ReturnType<typeof useStore.getState>['styleLooks'];
const lookOf = (looks: Looks, owner: string) => looks.find((r) => r.ownerId === owner)?.look as Record<string, unknown> | undefined;

export const configFrom = (looks: Looks): HeistConfig => normalizeConfig(lookOf(looks, CONFIG_OWNER));
export const progressFrom = (looks: Looks, sid: string): HeistProgress | null => {
  const raw = lookOf(looks, progressOwner(sid))?.p;
  return raw ? normalize(raw) : null;
};
export const readConfig = () => configFrom(useStore.getState().styleLooks);
export const readProgress = (sid: string) => progressFrom(useStore.getState().styleLooks, sid);
export const saveProgress = (sid: string, p: HeistProgress) => useStore.getState().mergeStyleRow(progressOwner(sid), { p });
export const saveConfig = (patch: Partial<HeistConfig>) => useStore.getState().mergeStyleRow(CONFIG_OWNER, { ...readConfig(), ...patch });
export const resetProgress = (sid: string) => useStore.getState().mergeStyleRow(progressOwner(sid), { p: null });

export function useHeistConfig(): HeistConfig {
  const row = useStore((s) => s.styleLooks.find((r) => r.ownerId === CONFIG_OWNER));
  return normalizeConfig(row?.look);
}
export function useHeistProgress(sid: string | null | undefined): HeistProgress | null {
  const row = useStore((s) => (sid ? s.styleLooks.find((r) => r.ownerId === progressOwner(sid)) : undefined));
  const raw = (row?.look as { p?: unknown } | undefined)?.p;
  return raw ? normalize(raw) : null;
}

// The signed-in student, if the quest is theirs right now.
export function heistStudent(): string | null {
  const st = useStore.getState();
  if (st.role !== 'student' || !st.currentStudentId) return null;
  return isPlayer(readConfig(), st.currentStudentId) ? st.currentStudentId : null;
}

// Every dashboard event goes through here. Nothing happens unless the quest is launched for this student.
export function heistEvent(ev: HeistEvent) {
  const sid = heistStudent();
  if (!sid) return;
  const p = readProgress(sid);
  if (!p?.started) return;
  const r = applyEvent(p, readConfig(), ev);
  if (r.p !== p) saveProgress(sid, r.p);
}

// The quest screens read and write through a session: the real student's row, or the teacher's local preview.
export interface HeistSession { sid: string; preview: boolean; cfg: HeistConfig; p: HeistProgress | null; save: (p: HeistProgress) => void; reset: () => void }
const readPreview = (): HeistProgress | null => { try { const r = localStorage.getItem(PREVIEW_KEY); return r ? normalize(JSON.parse(r)) : null; } catch { return null; } };
export function useHeistSession(preview: boolean): HeistSession {
  const sid = useStore((s) => s.currentStudentId) ?? '';
  const realCfg = useHeistConfig();
  const real = useHeistProgress(preview ? null : sid);
  const [local, setLocal] = useState<HeistProgress | null>(() => (preview ? readPreview() : null));
  const save = useCallback((p: HeistProgress) => {
    if (preview) { setLocal(p); try { localStorage.setItem(PREVIEW_KEY, JSON.stringify(p)); } catch { /* full */ } }
    else if (sid) saveProgress(sid, p);
  }, [preview, sid]);
  const reset = useCallback(() => {
    if (preview) { setLocal(null); try { localStorage.removeItem(PREVIEW_KEY); } catch { /* fine */ } }
  }, [preview]);
  // The preview always plays as if the quest were launched today, whatever the real setup says.
  const cfg = preview ? { ...realCfg, launched: true, initiatedAt: realCfg.initiatedAt ?? new Date().toISOString(), launchedAt: realCfg.launchedAt ?? new Date().toISOString(), endsAt: realCfg.endsAt } : realCfg;
  return { sid: preview ? 'preview' : sid, preview, cfg, p: preview ? local : real, save, reset };
}
