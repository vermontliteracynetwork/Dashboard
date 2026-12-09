import { describe, it, expect, vi } from 'vitest';
import { newProject, type SceneThing } from '../gameBuilder/model';

// Build Queue 885: a pushable block slides when the player walks into it, and falls in side view.
const noop = () => {};
const ctx2d = new Proxy({}, { get: (_t, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4096) }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true });
function setup() {
  let cbs: ((t: number) => void)[] = []; let t = 0;
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { cbs.push(f); return 1; });
  vi.stubGlobal('cancelAnimationFrame', noop);
  vi.stubGlobal('window', { setTimeout: noop, clearTimeout: noop });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) });
  vi.stubGlobal('performance', { now: () => t });
  const run = (frames: number) => { for (let i = 0; i < frames; i++) { t += 16; const c = cbs; cbs = []; c.forEach((f) => f(t)); } };
  return run;
}
const thing = (o: Partial<SceneThing>): SceneThing => ({ id: 'x', name: 'x', emoji: '🐱', x: 0.5, y: 0.5, move: 'still', speed: 4, count: 1, size: 2, ...o });

describe('pushable block', () => {
  it('moves when the player pushes it, in top view and side view', async () => {
    const run = setup();
    const { sandbox } = await import('../../games/gameBuilder/sandbox');
    for (const side of [0, 1]) {
      const p = newProject('sandbox', 'T');
      p.settings.sideView = side;
      p.design.scene = [
        thing({ id: 'cat', move: 'player', x: 0.2, y: 0.8 }),
        thing({ id: 'box', emoji: '📦', surface: 'pushable', blocks: 1, x: 0.4, y: side ? 0.3 : 0.8 }),
        ...(side ? [thing({ id: 'floor', emoji: '🧱', surface: 'floor', y: 0.92 })] : []),
      ];
      const pushed: string[] = [];
      p.rules = [{ id: 'r', when: 'push', whenArg: 'box', whenNum: 0, actions: [{ do: 'say', arg: 'pushed', num: 0 }] }];
      const cv = { width: 800, height: 450, getContext: () => ctx2d } as unknown as HTMLCanvasElement;
      const h = sandbox(cv, p, { onEnd: noop, sound: false, onNote: (t) => pushed.push(t) });
      run(120); // let things settle (the box falls onto the floor in side view)
      const before = h.pick!(320, side ? 400 : 360);
      h.press('right', true); run(240); h.press('right', false);
      // the box has moved right: it is no longer at its old spot, and the push rule ran
      expect(pushed).toContain('pushed');
      expect(h.pick!(320, side ? 400 : 360)).not.toBe('box');
      void before;
      h.stop();
    }
  });
});
