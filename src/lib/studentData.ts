import { api } from './api';
import { useSession } from './session';
export type { LessonProgress } from './session';

export function useLessonProgress() {
  const { progress, ready } = useSession();
  return { progress, loading: !ready };
}

export function useScorecards() {
  const { scorecards, ready } = useSession();
  return { cards: scorecards, loading: !ready };
}

export function useScorecard(attemptId: string | undefined) {
  const { scorecards, ready } = useSession();
  const card = scorecards.find((c) => c.attemptId === attemptId) ?? null;
  return { card, state: (!ready ? 'loading' : card ? 'ready' : 'missing') as 'loading' | 'ready' | 'missing' };
}

export async function markLessonRead(lessonId: string, completed: boolean) {
  await api('progress', { lessonId, readingCompleted: completed });
}

export type ActivityPayload = { type: string; mistakes?: number; words?: number; score?: number; total?: number; answers?: string[] };
export async function saveActivityResult(lessonId: string, activityId: string, data: ActivityPayload) {
  await api('activity', { lessonId, activityId, ...data });
}
