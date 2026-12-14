import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import catalog from '../src/data/generated/catalog.json';
import { openBank } from '../api/_lib/bank';
import { CATEGORY_BLUEPRINT, type PublicLesson } from '../shared/types';
import { gradeAttempt } from '../shared/grading';

const dir = join(__dirname, '..', 'src', 'data', 'generated', 'lessons');
const lessons: PublicLesson[] = existsSync(dir)
  ? readdirSync(dir).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
  : [];
type BankEntry = { questions: PublicLesson['questions']; matchOptions: PublicLesson['matchOptions']; key: Record<string, { answer: unknown; display: string }> };
const envSecret = existsSync(join(__dirname, '..', '.env'))
  ? readFileSync(join(__dirname, '..', '.env'), 'utf8').match(/^ACADEMY_SESSION_SECRET=(.+)$/m)?.[1]?.trim()
  : undefined;
const secret = process.env.ACADEMY_SESSION_SECRET ?? envSecret;
const serverBank = (secret ? openBank(secret) : {}) as unknown as Record<string, BankEntry>;

describe('generated content', () => {
  it('has all 38 workbook lessons and 52 schedule weeks', () => {
    expect(lessons).toHaveLength(38);
    expect(catalog.schedule).toHaveLength(52);
    const ids = new Set(lessons.map((l) => l.id));
    for (const s of catalog.schedule) if (s.lessonId) expect(ids.has(s.lessonId)).toBe(true);
  });

  it('server bank decrypts and matches the public lessons', () => {
    if (!secret) return;
    expect(Object.keys(serverBank).sort()).toEqual(lessons.map((l) => l.id).sort());
  });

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

  it.runIf(!!secret).each(lessons.map((l) => [l.id] as const))('%s answer key scores 25/25', (id) => {
    const b = serverBank[id];
    const answers = Object.fromEntries(
      Object.entries(b.key).map(([qid, k]) => [qid, Array.isArray(k.answer) ? k.answer[0] : k.answer]),
    ) as Record<string, string | number | boolean>;
    const r = gradeAttempt(b.questions, b.matchOptions, b.key as never, answers, 15);
    expect(r.obtained).toBe(25);
  });
});
