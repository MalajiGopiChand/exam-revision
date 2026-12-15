import { describe, expect, it } from 'vitest';
import { gradeAttempt, gradeFor, normaliseText } from '../shared/grading';
import type { LessonAnswerKey, MatchOption, PublicQuestion } from '../shared/types';

const questions: PublicQuestion[] = [
  { id: 'q1', category: 'mcq', prompt: 'Who built the ark?', options: ['Moses', 'Noah', 'David'] },
  { id: 'q2', category: 'fill', prompt: 'Jesus was baptised in the river ____.' },
  { id: 'q3', category: 'match', prompt: 'Goliath' },
  { id: 'q4', category: 'bible', prompt: 'Where is the Lord’s Prayer?', options: ['Matthew 6', 'John 3', 'Genesis 1'] },
  { id: 'q5', category: 'tf', prompt: 'Daniel was thrown into a lions’ den.' },
];
const matchOptions: MatchOption[] = [{ id: 'm1', text: 'Giant of Gath' }, { id: 'm2', text: 'King of Israel' }];
const key: LessonAnswerKey = {
  q1: { answer: 1, display: 'Noah', explanation: 'Genesis 6' },
  q2: { answer: ['Jordan', 'Jordan River'], display: 'Jordan', explanation: 'Matthew 3:13' },
  q3: { answer: 'm1', display: 'Giant of Gath', explanation: '1 Samuel 17:4' },
  q4: { answer: 0, display: 'Matthew 6', explanation: 'Matthew 6:9-13', reference: 'Matthew 6:9-13', page: 12 },
  q5: { answer: true, display: 'True', explanation: 'Daniel 6' },
};

describe('normaliseText', () => {
  it('ignores case, punctuation and articles', () => {
    expect(normaliseText('  The JORDAN. ')).toBe('jordan');
    expect(normaliseText('jordan river!')).toBe('jordan river');
  });
});

describe('gradeAttempt', () => {
  it('scores a perfect paper', () => {
    const r = gradeAttempt(questions, matchOptions, key, { q1: 1, q2: 'the jordan', q3: 'm1', q4: 0, q5: true }, 3);
    expect(r.obtained).toBe(5);
    expect(r.percentage).toBe(100);
    expect(r.grade).toBe('A+');
    expect(r.passed).toBe(true);
    expect(r.results[3].page).toBe(12);
  });

  it('separates incorrect and unanswered and describes given answers', () => {
    const r = gradeAttempt(questions, matchOptions, key, { q1: 0, q2: '', q3: 'm2', q5: false }, 3);
    expect(r.correct).toBe(0);
    expect(r.unanswered).toBe(2);
    expect(r.incorrect).toBe(3);
    expect(r.passed).toBe(false);
    expect(r.results[0].given).toBe('Moses');
    expect(r.results[2].given).toBe('King of Israel');
    expect(r.results[4].given).toBe('False');
  });

  it('rejects wrong types (string index, numeric boolean)', () => {
    const r = gradeAttempt(questions, matchOptions, key, { q1: '1' as unknown as number, q5: 1 as unknown as boolean }, 3);
    expect(r.correct).toBe(0);
  });

  it('reports category totals', () => {
    const r = gradeAttempt(questions, matchOptions, key, { q1: 1, q5: true }, 3);
    expect(r.categories.find((c) => c.category === 'mcq')).toEqual({ category: 'mcq', obtained: 1, max: 1 });
    expect(r.categories.reduce((s, c) => s + c.max, 0)).toBe(5);
  });

  it('throws when a key is missing', () => {
    expect(() => gradeAttempt(questions, matchOptions, { ...key, q1: undefined as never }, {}, 3)).toThrow();
  });
});

describe('gradeFor', () => {
  it.each([[95, 'A+'], [85, 'A'], [72, 'B+'], [60, 'B'], [52, 'C'], [40, 'D']])('%i%% → %s', (p, g) => expect(gradeFor(p)).toBe(g));
});

describe('Telugu answers', () => {
  it('keeps Telugu letters and vowel signs', () => {
    expect(normaliseText('యెరూషలేము.')).toBe('యెరూషలేము');
    expect(normaliseText(' దావీదు ')).toBe(normaliseText('దావీదు'));
  });
});
