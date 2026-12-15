import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import senior from '../src/data/generated/senior/catalog.json';
import junior from '../src/data/generated/junior/catalog.json';
import { openBank } from '../api/_lib/bank';
import type { PublicLesson } from '../shared/types';
import { BLUEPRINTS } from '../shared/books';
import { gradeAttempt } from '../shared/grading';

const catalogs = { senior, junior } as const;
const load = (book: string): PublicLesson[] => {
  const dir = join(__dirname, '..', 'src', 'data', 'generated', book, 'lessons');
  return existsSync(dir) ? readdirSync(dir).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))) : [];
};
const all = (['senior', 'junior'] as const).flatMap((b) => load(b).map((l) => [l.id, l] as const));

type BankEntry = { book: string; questions: PublicLesson['questions']; matchOptions: PublicLesson['matchOptions']; key: Record<string, { answer: unknown }> };
const envSecret = existsSync(join(__dirname, '..', '.env'))
  ? readFileSync(join(__dirname, '..', '.env'), 'utf8').match(/^ACADEMY_SESSION_SECRET=(.+)$/m)?.[1]?.trim()
  : undefined;
const secret = process.env.ACADEMY_SESSION_SECRET ?? envSecret;
const bank = (secret ? openBank(secret) : {}) as unknown as Record<string, BankEntry>;

describe('generated content', () => {
  it.each(['senior', 'junior'] as const)('%s catalog matches its lesson files and schedule', (book) => {
    const lessons = load(book);
    const cat = catalogs[book];
    expect(cat.lessons.length).toBe(lessons.length);
    const ids = new Set(lessons.map((l) => l.id));
    for (const s of cat.schedule as { lessonId?: string }[]) if (s.lessonId) expect(ids.has(s.lessonId)).toBe(true);
    for (const l of lessons) expect(l.book).toBe(book);
  });

  it('senior workbook has 34 lessons over 52 weeks', () => {
    expect(load('senior')).toHaveLength(34);
    expect(senior.schedule).toHaveLength(52);
  });

  it('lesson ids never collide across books', () => {
    const ids = all.map(([id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('server bank decrypts and matches the public lessons', () => {
    if (!secret) return;
    expect(Object.keys(bank).sort()).toEqual(all.map(([id]) => id).sort());
    for (const [id, l] of all) expect(bank[id].book).toBe(l.book);
  });

  it.each(all)('%s follows its blueprint and is bilingual', (_id, l) => {
    const bp = BLUEPRINTS[(l as PublicLesson & { blueprint: keyof typeof BLUEPRINTS }).blueprint];
    const total = Object.values(bp).reduce((a, b) => a + b, 0);
    expect(l.questions).toHaveLength(total);
    for (const [cat, n] of Object.entries(bp)) expect(l.questions.filter((q) => q.category === cat)).toHaveLength(n);
    expect(l.sections.length).toBeGreaterThan(0);
    expect(l.titleTe).toBeTruthy();
    for (const q of l.questions) expect(q.te?.prompt).toBeTruthy();
  });

  it.each(all)('%s never ships answers to the browser', (_id, l) => {
    expect(JSON.stringify(l)).not.toMatch(/"answer"|"explanation"|"display"|"answerTe"/);
  });

  it.runIf(!!secret).each(all.map(([id]) => [id] as const))('%s answer key scores full marks', (id) => {
    const b = bank[id];
    const answers = Object.fromEntries(
      Object.entries(b.key).map(([qid, k]) => [qid, Array.isArray(k.answer) ? k.answer[0] : k.answer]),
    ) as Record<string, string | number | boolean>;
    const r = gradeAttempt(b.questions, b.matchOptions, b.key as never, answers, 15);
    expect(r.obtained).toBe(b.questions.length);
  });
});
