import type { Category } from './content';

export type FindPhase = 'answering' | 'correct' | 'complete';

export type FindQuestion = {
  answerId: string;
  optionIds: string[];
};

export type FindSession = {
  id: string;
  categoryId: string;
  optionCount: 3 | 4;
  questions: FindQuestion[];
  index: number;
  firstTryCorrect: number;
  wrongCount: number;
  phase: FindPhase;
};

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function sessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createFindSession(category: Category, completedRounds: number): FindSession {
  const optionCount: 3 | 4 = completedRounds > 0 ? 4 : 3;
  const questions: FindQuestion[] = shuffle(category.items).map((item) => {
    const distractors = shuffle(category.items.filter((other) => other.id !== item.id)).slice(
      0,
      optionCount - 1,
    );
    return {
      answerId: item.id,
      optionIds: shuffle([item.id, ...distractors.map((other) => other.id)]),
    };
  });
  return {
    id: sessionId(),
    categoryId: category.id,
    optionCount,
    questions,
    index: 0,
    firstTryCorrect: 0,
    wrongCount: 0,
    phase: 'answering',
  };
}
