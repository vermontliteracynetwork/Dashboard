import type { Task, StepDef, TaskType } from '../types';

const DEFAULT_STEPS: Record<TaskType, Omit<StepDef, 'id'>[]> = {
  quiz: [
    { icon: '👀', text: 'Read the question' },
    { icon: '👉', text: 'Pick your answer' },
    { icon: '✅', text: 'Tap to check' },
    { icon: '🔁', text: "If it's tricky, try again!" },
  ],
  link: [
    { icon: '🚀', text: 'Tap Open Activity' },
    { icon: '🎮', text: 'Do the activity' },
    { icon: '🔙', text: 'Come back to this tab' },
    { icon: '✅', text: 'Tap "I did it!"' },
  ],
  placement: [
    { icon: '🔊', text: 'Listen to each question' },
    { icon: '✏️', text: 'Answer, or tap I don\'t know yet' },
    { icon: '✅', text: 'Keep going until All done!' },
  ],
  diary: [
    { icon: '📔', text: 'Tap Open my Diary' },
    { icon: '✏️', text: 'Make a page about your day' },
    { icon: '✅', text: 'Check the list, then tap I did it!' },
  ],
  offscreen: [
    { icon: '👀', text: 'Read what to do' },
    { icon: '✏️', text: 'Do it away from the screen' },
    { icon: '✅', text: 'Tap "I did it!"' },
  ],
  video: [
    { icon: '▶️', text: 'Tap play' },
    { icon: '👀', text: 'Watch the whole video' },
    { icon: '✅', text: 'Tap "I watched it!"' },
  ],
  passage: [
    { icon: '📖', text: 'Read the passage' },
    { icon: '🤔', text: 'Think about what it means' },
    { icon: '✅', text: 'Answer the questions' },
  ],
  drill: [
    { icon: '👀', text: 'Look at the card' },
    { icon: '💭', text: 'Think of your answer' },
    { icon: '🔄', text: 'Flip to check' },
    { icon: '➡️', text: 'Tap next' },
  ],
  wordchain: [
    { icon: '🔤', text: 'Look at the word' },
    { icon: '🧩', text: 'Change it to match the clue' },
    { icon: '✅', text: 'Check your answer' },
    { icon: '➡️', text: 'Keep going down the chain' },
  ],
  sentenceEdit: [
    { icon: '👀', text: 'Read the sentence' },
    { icon: '🔍', text: 'Find the mistake' },
    { icon: '✏️', text: 'Fix it' },
    { icon: '✅', text: 'Check your work' },
  ],
  article: [
    { icon: '📖', text: 'Read the article' },
    { icon: '🖍️', text: 'Highlight and take notes if you want' },
    { icon: '✅', text: 'Tap "I\'m done reading"' },
  ],
  sentenceBuilder: [
    { icon: '👀', text: 'Look at each colored box' },
    { icon: '✏️', text: 'Fill in every box' },
    { icon: '📝', text: 'Read your whole sentence' },
    { icon: '✅', text: 'Tap "I\'m done!"' },
  ],
  linkChoice: [
    { icon: '👀', text: 'Look at all the options' },
    { icon: '👉', text: 'Pick just ONE, not all of them!' },
    { icon: '▶️', text: 'Watch or do that one' },
    { icon: '✅', text: 'Tap "I\'m done!"' },
  ],
  platformer: [
    { icon: '🏃', text: 'Run and jump through the level' },
    { icon: '💥', text: 'A question pops up if you get hit, or every minute' },
    { icon: '✅', text: 'Answer it to keep going' },
    { icon: '🏁', text: "You're done once you've answered every question!" },
  ],
};

export function getTaskSteps(task: Task): StepDef[] {
  if (task.customSteps && task.customSteps.length > 0) return task.customSteps;
  return DEFAULT_STEPS[task.type].map((s, i) => ({ ...s, id: `${task.type}-default-${i}` }));
}
