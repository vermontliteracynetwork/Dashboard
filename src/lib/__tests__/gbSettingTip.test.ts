import { describe, expect, test } from 'vitest';
import { guideAnswer, settingTip } from '../gameBuilder/azalea';
import { newProject } from '../gameBuilder/model';
import { suggestedSetting } from '../../routes/student/GameBuilderSettings';

// Build Queue 862: Azalea suggests the setting and the number instead of changing it, and does it when asked.
describe('Azalea suggests settings', () => {
  test('a feel problem gets a tip, not a change', () => {
    const p = newProject('platformer', 'Test');
    const a = guideAnswer(p, "I can't jump high enough to get over the wall", []);
    expect(a.ops).toHaveLength(0);
    expect(a.reply).toMatch(/Try changing the gravity to 3 to make this work/);
    const q = { ...p, chat: [{ id: '1', from: 'azalea' as const, text: a.reply, at: '' }] };
    expect(suggestedSetting(q)).toEqual({ key: 'gravity', value: 3 });
    const b = guideAnswer(q, 'Do it for me', [{ from: 'azalea', text: a.reply }]);
    expect(b.ops[0]).toMatchObject({ op: 'setting', key: 'gravity', value: 3 });
  });
  test('other feelings', () => {
    const p = newProject('platformer', 'Test');
    expect(settingTip(p, 'the enemies are too fast')?.key).toBe('enemySpeed');
    expect(settingTip(p, 'it is too hard, i keep dying')?.key).toBe('lives');
    expect(settingTip(p, 'my player is too small')?.key).toBe('heroSize');
    const sb = newProject('sandbox', 'Box');
    expect(settingTip(sb, "i can't jump over it")?.key).toBe('sideView');
  });
});
