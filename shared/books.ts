// Each workbook is a separate data set. A student's AMS class decides which one they see.
import type { QuestionCategory } from './types.js';

export type BookId = 'senior' | 'junior';
export type BlueprintId = 'senior' | 'junior' | 'story';

export const BLUEPRINTS: Record<BlueprintId, Record<QuestionCategory, number>> = {
  senior: { mcq: 10, fill: 5, match: 5, bible: 3, tf: 2 }, // 25
  junior: { mcq: 6, fill: 3, match: 3, bible: 1, tf: 2 }, // 15
  story: { mcq: 5, fill: 2, match: 0, bible: 1, tf: 2 }, // 10 — missionary stories
};

export type BookInfo = {
  id: BookId;
  title: string;
  titleTe: string;
  grades: string;
  gradesTe: string;
  /** AMS `students.classType` values that may open this book. */
  classes: string[];
};

export const BOOKS: Record<BookId, BookInfo> = {
  senior: {
    id: 'senior',
    title: 'Seniors Workbook 2026',
    titleTe: 'సీనియర్స్ వర్క్‌బుక్ 2026',
    grades: 'Classes 7th–10th',
    gradesTe: '7వ – 10వ తరగతులు',
    classes: ['Secondary'],
  },
  junior: {
    id: 'junior',
    title: 'Juniors Workbook 2026',
    titleTe: 'జూనియర్స్ వర్క్‌బుక్ 2026',
    grades: 'Classes 3rd–6th',
    gradesTe: '3వ – 6వ తరగతులు',
    classes: ['Primary'],
  },
};

export function bookForClass(classType: unknown): BookId | null {
  const c = String(classType ?? '').trim().toLowerCase();
  for (const b of Object.values(BOOKS)) if (b.classes.some((x) => x.toLowerCase() === c)) return b.id;
  return null;
}

/** Pass mark as a share of the paper (15 of 25 = 60%). */
export const DEFAULT_PASS_PERCENT = 60;
export const passMarksFor = (total: number, percent = DEFAULT_PASS_PERCENT) => Math.ceil((total * percent) / 100);
