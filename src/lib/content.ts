import seniorCatalog from '../data/generated/senior/catalog.json';
import juniorCatalog from '../data/generated/junior/catalog.json';
import type { LessonSummary, PublicLesson, ScheduleEntry } from '../../shared/types';
import type { BookId } from '../../shared/books';

export type Catalog = { book: BookId; schedule: ScheduleEntry[]; lessons: LessonSummary[] };
export const CATALOGS: Record<BookId, Catalog> = {
  senior: seniorCatalog as unknown as Catalog,
  junior: juniorCatalog as unknown as Catalog,
};

const lessonModules = import.meta.glob<PublicLesson>('../data/generated/*/lessons/*.json', { import: 'default' });

export async function loadLesson(book: BookId, id: string): Promise<PublicLesson | null> {
  const loader = lessonModules[`../data/generated/${book}/lessons/${id}.json`];
  return loader ? await loader() : null;
}

export function nextLesson(book: BookId, id: string): LessonSummary | undefined {
  const list = CATALOGS[book].lessons;
  const i = list.findIndex((l) => l.id === id);
  return i >= 0 ? list[i + 1] : undefined;
}
