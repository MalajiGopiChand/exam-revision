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

export const CATEGORY_LABELS_TE: Record<QuestionCategory, string> = {
  mcq: 'బహుళైచ్ఛిక ప్రశ్నలు',
  fill: 'ఖాళీలు పూరించండి',
  match: 'జతపరచండి',
  bible: 'బైబిల్ రిఫరెన్స్',
  tf: 'ఒప్పు / తప్పు',
};

export const CATEGORY_ORDER: QuestionCategory[] = ['mcq', 'fill', 'match', 'bible', 'tf'];

/** Senior blueprint (25 questions). Per-lesson blueprints live in shared/books.ts. */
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

/** Telugu version of a question (same option order as English, so answers line up). */
export type QuestionTe = { prompt: string; options?: string[] };

export type PublicQuestion =
  | { id: string; category: 'mcq' | 'bible'; prompt: string; options: string[]; te?: QuestionTe }
  | { id: string; category: 'tf'; prompt: string; te?: QuestionTe }
  | { id: string; category: 'fill'; prompt: string; te?: QuestionTe }
  | { id: string; category: 'match'; prompt: string; te?: QuestionTe };

/** The match questions share one set of right-hand options. */
export type MatchOption = { id: string; text: string; te?: string };

export type LessonSection = { heading?: string; paragraphs: string[] };

/** Workbook tasks (activities) — practised on the site, saved per student. */
export type LessonTask =
  | { id: string; type: 'wordsearch'; title: string; titleTe?: string; words: string[]; size: number }
  | { id: string; type: 'practice'; title: string; titleTe?: string; items: { q: string; a: string; qTe?: string; aTe?: string }[] };

export type PublicLesson = {
  id: string;
  book: 'senior' | 'junior';
  code?: string;
  number: number;
  title: string;
  titleTe?: string;
  theme?: string;
  date?: string;
  kind: 'story' | 'missionary' | 'teaching';
  bibleReadings: string[];
  memoryVerse?: { text: string; reference: string; te?: string; referenceTe?: string };
  workbookPages: number[];
  summary: string;
  summaryTe?: string;
  sections: LessonSection[];
  /** Telugu study notes for the lesson (story / teaching in simple Telugu). */
  notesTe?: string[];
  keyTruths: string[];
  keyTruthsTe?: string[];
  dailyReadings?: string[];
  tasks: LessonTask[];
  questions: PublicQuestion[];
  matchOptions: MatchOption[];
};

export type ScheduleEntry = {
  week: number;
  date?: string;
  title: string;
  titleTe?: string;
  type: 'lesson' | 'programme' | 'review' | 'holiday';
  lessonId?: string;
  note?: string;
};

export type LessonSummary = Pick<
  PublicLesson,
  'id' | 'book' | 'number' | 'title' | 'titleTe' | 'theme' | 'date' | 'kind' | 'bibleReadings' | 'summary' | 'summaryTe' | 'workbookPages'
> & { questionCount: number; taskCount: number };

export type AnswerKeyEntry = {
  /** mcq/bible: option index; tf: boolean; fill: accepted strings; match: matchOption id */
  answer: number | boolean | string[] | string;
  display: string;
  displayTe?: string;
  explanation: string;
  explanationTe?: string;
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
  promptTe?: string;
  given: string | null;
  givenTe?: string;
  correctAnswer: string;
  correctAnswerTe?: string;
  status: 'correct' | 'incorrect' | 'unanswered';
  explanation: string;
  explanationTe?: string;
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
  lessonTitleTe?: string;
  book?: 'senior' | 'junior';
  studentName: string;
  rollNumber: string;
  className: string;
  passMarks: number;
  timeTakenSeconds: number;
  submittedAt: string; // ISO
  identityVerified: boolean;
};
