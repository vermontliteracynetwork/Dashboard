import { describe, it, expect } from 'vitest';
import { newProject } from '../gameBuilder/model';
import { powerTalk, applyAnswer } from '../gameBuilder/azalea';

// Build Queue 868: Azalea makes a power up by asking how it works, how it is collected and where it is found.
describe('Azalea power up talk', () => {
  it('asks the three questions and builds the power up', () => {
    let p = newProject('sandbox', 'Test');
    const h: { from: string; text: string }[] = [];
    const say = (t: string) => { const a = powerTalk(p, t, h)!; expect(a).toBeTruthy(); h.push({ from: 'student', text: t }, { from: 'azalea', text: a.reply }); p = applyAnswer(p, { ...a, next_step: '' }); return a; };
    expect(say('can we make a power up').reply).toContain('How should it work?');
    expect(say('it makes you fly for 12 seconds').reply).toContain('How is it collected?');
    expect(p.design.powers?.[0]).toMatchObject({ effect: 'fly', secs: 12 });
    expect(say('you tap it').reply).toContain('Where should it be found?');
    say('it pops up randomly');
    expect(p.design.powers?.[0]).toMatchObject({ collect: 'tap', where: 'random' });
  });
  it('stays out of other talk and other kinds of games', () => {
    expect(powerTalk(newProject('sandbox', 'T'), 'make the cat faster', [])).toBeNull();
    expect(powerTalk(newProject('platformer', 'T'), 'make a power up', [])).toBeNull();
  });
});
