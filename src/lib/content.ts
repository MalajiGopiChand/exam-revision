import catalogJson from '../data/generated/catalog.json';
import type { LessonSummary, PublicLesson, ScheduleEntry } from '../../shared/types';

type Catalog = { schedule: ScheduleEntry[]; lessons: LessonSummary[] };
export const catalog = catalogJson as unknown as Catalog;

const lessonModules = import.meta.glob<PublicLesson>('../data/generated/lessons/*.json', { import: 'default' });

export async function loadLesson(id: string): Promise<PublicLesson | null> {
  const loader = lessonModules[`../data/generated/lessons/${id}.json`];
  return loader ? await loader() : null;
}

export function lessonIndex(id: string): number {
  return catalog.lessons.findIndex((l) => l.id === id);
}

export function nextLesson(id: string): LessonSummary | undefined {
  const i = lessonIndex(id);
  return i >= 0 ? catalog.lessons[i + 1] : undefined;
}

export function lessonSummary(id: string): LessonSummary | undefined {
  return catalog.lessons.find((l) => l.id === id);
}
