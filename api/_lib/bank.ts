import bankJson from './generated/exam-bank.js';
import type { LessonAnswerKey, MatchOption, PublicQuestion } from '../../shared/types.js';

export type BankLesson = { number: number; title: string; questions: PublicQuestion[]; matchOptions: MatchOption[]; key: LessonAnswerKey };
const bank = bankJson as unknown as Record<string, BankLesson>;

export function getBankLesson(lessonId: string): BankLesson | undefined {
  return Object.prototype.hasOwnProperty.call(bank, lessonId) ? bank[lessonId] : undefined;
}
