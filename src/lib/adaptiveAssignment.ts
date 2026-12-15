import { makeId } from './id';
import { DEFAULT_TASK_REWARD_CENTS } from './money';
import { TASK_TYPE_ICONS, type Task } from '../types';

// Build Queue 871 and 874: the plan card for an adaptive Math Curriculum assignment (the quick add in the plan and the
// Adaptive Math Curriculum box both make it here).
export function makeAdaptiveTask(count: number, from: 'assessment' | 'current' = 'assessment', topics: string[] = [], titles: string[] = [], name = '', start?: NonNullable<Task['adaptive']>['start']): Task {
  const n = Math.max(1, Math.min(100, Math.round(count) || 20));
  const title = name.trim() || `Adaptive math: ${n} questions${topics.length ? ` (${titles.slice(0, 2).join(', ')}${titles.length > 2 ? ` and ${titles.length - 2} more` : ''})` : ''}`;
  return {
    id: makeId(), title, studentTitle: 'Math practice', studentDescription: `Play any game and answer ${n} math questions to finish.`,
    icon: TASK_TYPE_ICONS.quiz, type: 'quiz', adaptive: { count: n, from, ...(topics.length ? { topics } : {}), ...(start ? { start } : {}) }, rewardCents: DEFAULT_TASK_REWARD_CENTS,
  };
}
