import { createDecipheriv, createHash } from 'node:crypto';
import sealed from './generated/exam-bank.js';
import { HttpError } from './admin.js';
import type { LessonAnswerKey, MatchOption, PublicQuestion } from '../../shared/types.js';

export type BankLesson = { book: 'senior' | 'junior'; number: number; title: string; titleTe?: string; questions: PublicQuestion[]; matchOptions: MatchOption[]; key: LessonAnswerKey };
type Sealed = { v: number; iv: string; tag: string; data: string };

let cache: Record<string, BankLesson> | undefined;

/** Decrypts the answer bank with the session secret (the same one that signs student sessions). */
export function openBank(secret: string, box: Sealed = sealed as Sealed): Record<string, BankLesson> {
  const key = createHash('sha256').update(`bba-answer-keys:${secret}`).digest();
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(box.tag, 'base64'));
  const json = Buffer.concat([decipher.update(Buffer.from(box.data, 'base64')), decipher.final()]).toString('utf8');
  return JSON.parse(json);
}

function bank(): Record<string, BankLesson> {
  if (cache) return cache;
  const secret = process.env.ACADEMY_SESSION_SECRET;
  if (!secret) throw new HttpError(500, 'Server is not configured: ACADEMY_SESSION_SECRET is missing in Vercel.');
  try {
    return (cache = openBank(secret));
  } catch {
    throw new HttpError(500, 'Server is not configured: ACADEMY_SESSION_SECRET does not match the one used to build the answer keys.');
  }
}

export function getBankLesson(lessonId: string): BankLesson | undefined {
  const b = bank();
  return Object.prototype.hasOwnProperty.call(b, lessonId) ? b[lessonId] : undefined;
}
