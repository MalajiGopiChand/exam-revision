import {
  CATEGORY_BLUEPRINT,
  type CategoryScore,
  type GradeResult,
  type LessonAnswerKey,
  type MatchOption,
  type PublicQuestion,
  type QuestionCategory,
  type QuestionResult,
  type SubmittedAnswers,
} from './types.js';

/** Lower-case, strip punctuation/extra spaces and leading articles so "The Jordan." == "jordan". */
export function normaliseText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    // keep letters, combining marks (Telugu vowel signs) and digits from any script
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\b(the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function gradeFor(percentage: number): string {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  return 'D';
}

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

function describeGivenTe(q: PublicQuestion, given: unknown, matchOptions: MatchOption[]): string | undefined {
  if (isBlank(given)) return undefined;
  if ((q.category === 'mcq' || q.category === 'bible') && typeof given === 'number') return q.te?.options?.[given];
  if (q.category === 'tf') return given === true ? 'ఒప్పు' : given === false ? 'తప్పు' : undefined;
  if (q.category === 'match') return matchOptions.find((o) => o.id === given)?.te;
  return undefined;
}

function describeGiven(q: PublicQuestion, given: unknown, matchOptions: MatchOption[]): string | null {
  if (isBlank(given)) return null;
  switch (q.category) {
    case 'mcq':
    case 'bible':
      return typeof given === 'number' && q.options[given] !== undefined ? q.options[given] : String(given);
    case 'tf':
      return given === true ? 'True' : given === false ? 'False' : String(given);
    case 'match':
      return matchOptions.find((o) => o.id === given)?.text ?? String(given);
    case 'fill':
      return String(given);
  }
}

function isCorrect(q: PublicQuestion, given: unknown, key: LessonAnswerKey[string]): boolean {
  switch (q.category) {
    case 'mcq':
    case 'bible':
      return typeof given === 'number' && given === key.answer;
    case 'tf':
      return typeof given === 'boolean' && given === key.answer;
    case 'match':
      return typeof given === 'string' && given === key.answer;
    case 'fill': {
      if (typeof given !== 'string') return false;
      const accepted = Array.isArray(key.answer) ? key.answer : [String(key.answer)];
      const g = normaliseText(given);
      return accepted.some((a) => normaliseText(a) === g);
    }
  }
}

/** Grades one attempt. One mark per question. Pure: used by the API and by unit tests. */
export function gradeAttempt(
  questions: PublicQuestion[],
  matchOptions: MatchOption[],
  key: LessonAnswerKey,
  answers: SubmittedAnswers,
  passMarks: number,
): GradeResult {
  const perCategory = new Map<QuestionCategory, CategoryScore>();
  (Object.keys(CATEGORY_BLUEPRINT) as QuestionCategory[]).forEach((c) =>
    perCategory.set(c, { category: c, obtained: 0, max: 0 }),
  );

  const results: QuestionResult[] = questions.map((q) => {
    const k = key[q.id];
    if (!k) throw new Error(`Missing answer key for ${q.id}`);
    const given = answers[q.id];
    const status: QuestionResult['status'] = isBlank(given)
      ? 'unanswered'
      : isCorrect(q, given, k)
        ? 'correct'
        : 'incorrect';
    const cat = perCategory.get(q.category)!;
    cat.max += 1;
    if (status === 'correct') cat.obtained += 1;
    return {
      questionId: q.id,
      category: q.category,
      prompt: q.prompt,
      ...(q.te?.prompt ? { promptTe: q.te.prompt } : {}),
      given: describeGiven(q, given, matchOptions),
      ...(describeGivenTe(q, given, matchOptions) ? { givenTe: describeGivenTe(q, given, matchOptions) } : {}),
      correctAnswer: k.display,
      ...(k.displayTe ? { correctAnswerTe: k.displayTe } : {}),
      status,
      explanation: k.explanation,
      ...(k.explanationTe ? { explanationTe: k.explanationTe } : {}),
      ...(k.reference ? { reference: k.reference } : {}),
      ...(k.page !== undefined ? { page: k.page } : {}),
    };
  });

  const correct = results.filter((r) => r.status === 'correct').length;
  const unanswered = results.filter((r) => r.status === 'unanswered').length;
  const maxMarks = questions.length;
  const percentage = maxMarks === 0 ? 0 : Math.round((correct / maxMarks) * 1000) / 10;

  return {
    maxMarks,
    obtained: correct,
    correct,
    incorrect: maxMarks - correct - unanswered,
    unanswered,
    percentage,
    grade: gradeFor(percentage),
    passed: correct >= passMarks,
    categories: [...perCategory.values()].filter((c) => c.max > 0),
    results,
  };
}
