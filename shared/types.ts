// Shared between the browser bundle and the Vercel API.
// Public types never include answers; answer keys only exist server-side.

export type QuestionCategory = 'mcq' | 'fill' | 'match' | 'bible' | 'tf';

export const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  mcq: 'Multiple Choice',
  fill: 'Fill in the Blanks',
  match: 'Match the Following',
  bible: 'Bible Reference',
  tf: 'True or False',
};

/** Required number of questions per category in every mock test (total 25). */
export const CATEGORY_BLUEPRINT: Record<QuestionCategory, number> = {
  mcq: 10,
  fill: 5,
  match: 5,
  bible: 3,
  tf: 2,
};

export const TOTAL_MARKS = 25;
export const DEFAULT_PASS_MARKS = 15;
export const DEFAULT_DURATION_MINUTES = 30;

export type PublicQuestion =
  | { id: string; category: 'mcq' | 'bible'; prompt: string; options: string[] }
  | { id: string; category: 'tf'; prompt: string }
  | { id: string; category: 'fill'; prompt: string }
  | { id: string; category: 'match'; prompt: string };

/** The five match questions share one set of right-hand options. */
export type MatchOption = { id: string; text: string };

export type LessonSection = { heading?: string; paragraphs: string[] };

export type PublicLesson = {
  id: string;
  number: number;
  title: string;
  theme?: string;
  date?: string;
  kind: 'story' | 'missionary' | 'teaching';
  bibleReadings: string[];
  memoryVerse?: { text: string; reference: string };
  workbookPages: number[];
  summary: string;
  sections: LessonSection[];
  keyTruths: string[];
  questions: PublicQuestion[];
  matchOptions: MatchOption[];
};

export type ScheduleEntry = {
  week: number;
  date?: string;
  title: string;
  type: 'lesson' | 'programme' | 'review' | 'holiday';
  lessonId?: string;
  note?: string;
};

export type LessonSummary = Pick<
  PublicLesson,
  'id' | 'number' | 'title' | 'theme' | 'date' | 'kind' | 'bibleReadings' | 'summary' | 'workbookPages'
>;

export type AnswerKeyEntry = {
  /** mcq/bible: option index; tf: boolean; fill: accepted strings; match: matchOption id */
  answer: number | boolean | string[] | string;
  display: string;
  explanation: string;
  reference?: string;
  page?: number;
};

export type LessonAnswerKey = Record<string, AnswerKeyEntry>;

/** What a student submits: mcq/bible index, tf boolean, fill text, match option id. */
export type SubmittedAnswer = number | boolean | string | null | undefined;
export type SubmittedAnswers = Record<string, SubmittedAnswer>;

export type QuestionResult = {
  questionId: string;
  category: QuestionCategory;
  prompt: string;
  given: string | null;
  correctAnswer: string;
  status: 'correct' | 'incorrect' | 'unanswered';
  explanation: string;
  reference?: string;
  page?: number;
};

export type CategoryScore = { category: QuestionCategory; obtained: number; max: number };

export type GradeResult = {
  maxMarks: number;
  obtained: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  percentage: number;
  grade: string;
  passed: boolean;
  categories: CategoryScore[];
  results: QuestionResult[];
};

export type Scorecard = GradeResult & {
  attemptId: string;
  attemptNumber: number;
  lessonId: string;
  lessonNumber: number;
  lessonTitle: string;
  studentName: string;
  rollNumber: string;
  className: string;
  passMarks: number;
  timeTakenSeconds: number;
  submittedAt: string; // ISO
  identityVerified: boolean;
};
