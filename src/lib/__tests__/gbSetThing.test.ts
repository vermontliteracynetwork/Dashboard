import { describe, it, expect } from 'vitest';
import { actionText, newProject, setSandboxThings } from '../gameBuilder/model';
import { Rules } from '../../games/gameBuilder/runtime';

// Build Queue 867: "set [thing]'s own [setting] to n" changes one thing during play only.
describe('set a thing setting block', () => {
  it('reads as a sentence and reaches the game', () => {
    const p = newProject('sandbox', 'T');
    p.design.scene = [{ id: 'rock', name: 'rock', emoji: '🪨', x: 0.5, y: 0.5, move: 'still', speed: 4, count: 1, size: 2 }];
    setSandboxThings(p.design.scene);
    expect(actionText('sandbox', { do: 'setThing', arg: 'rock|gravity', num: 0 })).toBe("set the rock's own gravity to 0");
    p.rules = [{ id: 'r', when: 'start', whenArg: '', whenNum: 0, actions: [{ do: 'setThing', arg: 'rock|gravity', num: 0 }] }];
    const R = new Rules(p, {} as never);
    const got: [string, string, number][] = [];
    R.run(p.rules[0], { setThing: (id, key, n) => got.push([id, key, n]) });
    expect(got).toEqual([['rock', 'gravity', 0]]);
  });
});
