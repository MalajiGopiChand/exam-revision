import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import catalog from '../src/data/generated/catalog.json';
import bank from '../api/_lib/generated/exam-bank';
import { CATEGORY_BLUEPRINT, type PublicLesson } from '../shared/types';
import { gradeAttempt } from '../shared/grading';

const dir = join(__dirname, '..', 'src', 'data', 'generated', 'lessons');
const lessons: PublicLesson[] = existsSync(dir)
  ? readdirSync(dir).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
  : [];
type BankEntry = { questions: PublicLesson['questions']; matchOptions: PublicLesson['matchOptions']; key: Record<string, { answer: unknown; display: string }> };
const serverBank = bank as unknown as Record<string, BankEntry>;

describe('generated content', () => {
  it('catalog lists every lesson file', () => {
    expect(catalog.lessons.length).toBe(lessons.length);
  });

  it.each(lessons.map((l) => [l.id, l] as const))('%s follows the 25-question blueprint', (_id, l) => {
    expect(l.questions).toHaveLength(25);
    for (const [cat, n] of Object.entries(CATEGORY_BLUEPRINT)) {
      expect(l.questions.filter((q) => q.category === cat)).toHaveLength(n);
    }
    expect(l.sections.length).toBeGreaterThan(0);
  });

  it.each(lessons.map((l) => [l.id, l] as const))('%s never ships answers to the browser', (_id, l) => {
    const json = JSON.stringify(l);
    expect(json).not.toMatch(/"answer"|"explanation"|"display"/);
  });

  it.each(lessons.map((l) => [l.id] as const))('%s answer key scores 25/25', (id) => {
    const b = serverBank[id];
    const answers = Object.fromEntries(
      Object.entries(b.key).map(([qid, k]) => [qid, Array.isArray(k.answer) ? k.answer[0] : k.answer]),
    ) as Record<string, string | number | boolean>;
    const r = gradeAttempt(b.questions, b.matchOptions, b.key as never, answers, 15);
    expect(r.obtained).toBe(25);
  });
});
