import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import type { VercelRequest } from '@vercel/node';
import { adminDb, handler, HttpError, newSessionId, signSession, verifyStudent, type StudentSession } from '../_lib/admin.js';
import { getBankLesson } from '../_lib/bank.js';
import { gradeAttempt } from '../../shared/grading.js';
import { namesMatch } from '../../shared/names.js';
import { BOOKS, bookForClass, DEFAULT_PASS_PERCENT, passMarksFor, type BookId } from '../../shared/books.js';
import { type PublicQuestion, type Scorecard, type SubmittedAnswers } from '../../shared/types.js';

const STUDENTS = 'bibleAcademyStudents';
const AMS_STUDENTS = 'students'; // The Bethel AMS student register (read-only here)
const DEFAULT_ALLOWED_CLASSES = ['Secondary', 'Primary'];
const DEFAULT_DURATIONS: Record<BookId, number> = { senior: 30, junior: 20 };

type Body = Record<string, unknown>;
const body = (req: VercelRequest): Body => (req.body && typeof req.body === 'object' ? (req.body as Body) : {});
const str = (v: unknown, max = 100) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function settings() {
  const s = await adminDb().collection('bibleAcademySettings').doc('exam').get();
  const allowed = s.get('allowedClasses');
  const durations = (s.get('durations') ?? {}) as Partial<Record<BookId, number>>;
  return {
    durations: {
      senior: Number(durations.senior ?? s.get('durationMinutes')) || DEFAULT_DURATIONS.senior,
      junior: Number(durations.junior) || DEFAULT_DURATIONS.junior,
    } as Record<BookId, number>,
    passPercent: Number(s.get('passPercent')) || DEFAULT_PASS_PERCENT,
    allowedClasses: Array.isArray(allowed) && allowed.length ? allowed.map(String) : DEFAULT_ALLOWED_CLASSES,
  };
}

function sanitise(questions: PublicQuestion[], raw: unknown): SubmittedAnswers {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: SubmittedAnswers = {};
  for (const q of questions) {
    const v = input[q.id];
    if (v === undefined || v === null) continue;
    if ((q.category === 'mcq' || q.category === 'bible') && Number.isInteger(v)) out[q.id] = v as number;
    else if (q.category === 'tf' && typeof v === 'boolean') out[q.id] = v;
    else if ((q.category === 'fill' || q.category === 'match') && typeof v === 'string') out[q.id] = v.slice(0, 100);
  }
  return out;
}

const iso = (v: unknown) => (v instanceof Timestamp ? v.toDate().toISOString() : typeof v === 'string' ? v : undefined);

/* ---------------- actions ---------------- */

async function login(req: VercelRequest) {
  const b = body(req);
  const typedName = str(b.studentName, 80);
  const typedId = str(b.studentId, 30);
  if (typedName.length < 2) throw new HttpError(400, 'Please enter your full name.');
  if (!typedId) throw new HttpError(400, 'Please enter your Student ID.');

  const db = adminDb();
  const cfg = await settings();
  const variants = [...new Set([typedId, typedId.toUpperCase(), typedId.toLowerCase()])];
  const found = await db.collection(AMS_STUDENTS).where('studentId', 'in', variants).limit(5).get();
  if (found.empty) throw new HttpError(404, 'This Student ID was not found. Please check it with your teacher.');

  const allowed = new Set(cfg.allowedClasses.map((c) => c.toLowerCase()));
  const inClass = found.docs.filter((d) => allowed.has(String(d.get('classType') ?? '').trim().toLowerCase()) && bookForClass(d.get('classType')));
  if (!inClass.length) {
    throw new HttpError(403, `This website is only for ${cfg.allowedClasses.join(' and ')} class students.`);
  }
  const match = inClass.find((d) => namesMatch(typedName, String(d.get('name') ?? '')));
  if (!match) throw new HttpError(403, 'Your name does not match the Student ID. Type your name as it is registered in Sunday School.');

  // A new private practice profile per sign-in: name + ID never reopens someone else's records.
  const sid = newSessionId();
  const book = bookForClass(match.get('classType')) as BookId;
  const profile = {
    studentName: String(match.get('name') ?? typedName),
    rollNumber: String(match.get('studentId') ?? typedId),
    className: String(match.get('classType') ?? ''),
    book,
    amsStudentDocId: match.id,
    rosterMatched: true,
    identityVerified: false,
    createdAt: FieldValue.serverTimestamp(),
    lastActiveAt: FieldValue.serverTimestamp(),
  };
  await db.collection(STUDENTS).doc(sid).set(profile);
  return {
    token: signSession({ sid, studentId: profile.rollNumber }),
    student: { sid, studentName: profile.studentName, rollNumber: profile.rollNumber, className: profile.className, book, identityVerified: false },
  };
}

/** The book of the signed-in student (older profiles without one fall back to their class). */
async function studentBook(s: StudentSession): Promise<BookId> {
  const p = await adminDb().collection(STUDENTS).doc(s.sid).get();
  if (!p.exists) throw new HttpError(401, 'Your profile was removed. Please start again.');
  const book = (p.get('book') as BookId | undefined) ?? bookForClass(p.get('className'));
  if (!book || !BOOKS[book]) throw new HttpError(403, 'Your class does not have a workbook on this website.');
  return book;
}

/** A lesson is only available to students of its own book. */
async function lessonFor(s: StudentSession, lessonId: string) {
  const lesson = getBankLesson(lessonId);
  if (!lesson) throw new HttpError(404, 'This lesson does not exist.');
  const book = await studentBook(s);
  if (lesson.book !== book) throw new HttpError(403, 'This lesson belongs to another class workbook.');
  return { lesson, book };
}

async function me(s: StudentSession) {
  const ref = adminDb().collection(STUDENTS).doc(s.sid);
  const [profile, progress, cards, cfg, acts] = await Promise.all([
    ref.get(),
    ref.collection('lessonProgress').get(),
    ref.collection('scorecards').orderBy('submittedAt', 'desc').get(),
    settings(),
    ref.collection('activityResults').get(),
  ]);
  if (!profile.exists) throw new HttpError(401, 'Your profile was removed. Please start again.');
  ref.update({ lastActiveAt: FieldValue.serverTimestamp() }).catch(() => undefined);
  const p = profile.data()!;
  const book = (p.book as BookId | undefined) ?? bookForClass(p.className) ?? 'senior';
  return {
    student: { sid: s.sid, studentName: p.studentName, rollNumber: p.rollNumber, className: p.className, book, identityVerified: p.identityVerified === true },
    progress: Object.fromEntries(progress.docs.map((d) => {
      const x = d.data();
      return [d.id, { lessonId: d.id, readingCompleted: x.readingCompleted === true, attempts: x.attempts, bestScore: x.bestScore, lastScore: x.lastScore, passed: x.passed === true, readAt: iso(x.readAt) }];
    })),
    scorecards: cards.docs.map((d) => d.data() as Scorecard),
    activities: Object.fromEntries(acts.docs.map((d) => [d.id, { completedAt: iso(d.get('completedAt')), score: d.get('score'), total: d.get('total') }])),
    settings: { durationMinutes: cfg.durations[book], passPercent: cfg.passPercent },
  };
}

async function progress(req: VercelRequest, s: StudentSession) {
  const b = body(req);
  const lessonId = str(b.lessonId, 60);
  await lessonFor(s, lessonId);
  await adminDb().collection(STUDENTS).doc(s.sid).collection('lessonProgress').doc(lessonId).set(
    { lessonId, lastOpenedAt: FieldValue.serverTimestamp(), ...(b.readingCompleted === true ? { readingCompleted: true, readAt: FieldValue.serverTimestamp() } : {}) },
    { merge: true },
  );
  return { ok: true };
}

async function activity(req: VercelRequest, s: StudentSession) {
  const b = body(req);
  const activityId = str(b.activityId, 80);
  const lessonId = str(b.lessonId, 60);
  if (!/^[\w-]+$/.test(activityId)) throw new HttpError(400, 'Invalid activity.');
  await lessonFor(s, lessonId);
  const answers = Array.isArray(b.answers) ? b.answers.slice(0, 30).map((a) => str(a, 800)) : undefined;
  await adminDb().collection(STUDENTS).doc(s.sid).collection('activityResults').doc(activityId).set({
    activityId, lessonId, type: str(b.type, 30),
    mistakes: Number(b.mistakes) || 0, words: Number(b.words) || 0,
    score: Number(b.score) || 0, total: Number(b.total) || 0,
    ...(answers ? { answers } : {}),
    completedAt: FieldValue.serverTimestamp(),
  });
  return { ok: true };
}

async function examStart(req: VercelRequest, s: StudentSession) {
  const lessonId = str(body(req).lessonId, 60);
  const { lesson, book } = await lessonFor(s, lessonId);
  const cfg = await settings();
  const ref = adminDb().collection(STUDENTS).doc(s.sid).collection('mockTests').doc();
  await ref.set({ lessonId, status: 'in_progress', answers: {}, flagged: [], startedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  return { attemptId: ref.id, startedAtMs: Date.now(), durationMinutes: cfg.durations[book], passMarks: passMarksFor(lesson.questions.length, cfg.passPercent) };
}

async function examSave(req: VercelRequest, s: StudentSession) {
  const b = body(req);
  const attemptId = str(b.attemptId, 40);
  if (!/^[A-Za-z0-9]{8,40}$/.test(attemptId)) throw new HttpError(400, 'Invalid attempt.');
  const ref = adminDb().collection(STUDENTS).doc(s.sid).collection('mockTests').doc(attemptId);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpError(404, 'Attempt not found.');
  if (snap.get('status') !== 'in_progress') return { ok: true, locked: true };
  const { lesson } = await lessonFor(s, String(snap.get('lessonId')));
  const ids = new Set(lesson.questions.map((q) => q.id));
  const flagged = Array.isArray(b.flagged) ? b.flagged.filter((f): f is string => typeof f === 'string' && ids.has(f)) : [];
  await ref.update({ answers: sanitise(lesson.questions, b.answers), flagged, updatedAt: FieldValue.serverTimestamp() });
  return { ok: true };
}

async function examSubmit(req: VercelRequest, s: StudentSession) {
  const { attemptId, lessonId, answers, clientElapsedSeconds } = body(req);
  if (typeof attemptId !== 'string' || !/^[A-Za-z0-9]{8,40}$/.test(attemptId)) throw new HttpError(400, 'Invalid attempt.');
  if (typeof lessonId !== 'string') throw new HttpError(400, 'Invalid lesson.');
  const { lesson, book } = await lessonFor(s, lessonId);

  const db = adminDb();
  const cfg = await settings();
  const passMarks = passMarksFor(lesson.questions.length, cfg.passPercent);
  const durationMinutes = cfg.durations[book];
  const studentRef = db.collection(STUDENTS).doc(s.sid);
  const attemptRef = studentRef.collection('mockTests').doc(attemptId);
  const progRef = studentRef.collection('lessonProgress').doc(lessonId);
  const cardRef = studentRef.collection('scorecards').doc(attemptId);

  return db.runTransaction(async (tx) => {
    const [profileSnap, attemptSnap, priorSnap, progSnap, cardSnap] = await Promise.all([
      tx.get(studentRef),
      tx.get(attemptRef),
      tx.get(studentRef.collection('mockTests').where('lessonId', '==', lessonId).where('status', '==', 'submitted')),
      tx.get(progRef),
      tx.get(cardRef),
    ]);
    if (!profileSnap.exists) throw new HttpError(401, 'Student profile not found. Please start again from the home page.');
    if (!attemptSnap.exists) throw new HttpError(404, 'This attempt was not found.');
    const attempt = attemptSnap.data()!;
    if (attempt.lessonId !== lessonId) throw new HttpError(400, 'Attempt does not match this lesson.');
    if (attempt.status === 'submitted') {
      if (cardSnap.exists) return cardSnap.data() as Scorecard; // idempotent resubmit
      throw new HttpError(409, 'This attempt was already submitted.');
    }

    const profile = profileSnap.data()!;
    const clean = sanitise(lesson.questions, answers ?? attempt.answers);
    const graded = gradeAttempt(lesson.questions, lesson.matchOptions, lesson.key, clean, passMarks);
    const startedAt = attempt.startedAt instanceof Timestamp ? attempt.startedAt.toMillis() : Date.now();
    const serverElapsed = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    const clientElapsed = typeof clientElapsedSeconds === 'number' && clientElapsedSeconds > 0 ? clientElapsedSeconds : serverElapsed;
    const timeTakenSeconds = Math.min(serverElapsed, clientElapsed, durationMinutes * 60 + 60) || serverElapsed;
    const submittedAt = new Date().toISOString();
    const attemptNumber = priorSnap.size + 1;

    const card: Scorecard = {
      ...graded,
      attemptId, attemptNumber, lessonId,
      lessonNumber: lesson.number, lessonTitle: lesson.title, ...(lesson.titleTe ? { lessonTitleTe: lesson.titleTe } : {}), book,
      studentName: String(profile.studentName ?? ''), rollNumber: String(profile.rollNumber ?? ''), className: String(profile.className ?? ''),
      passMarks, timeTakenSeconds, submittedAt, identityVerified: profile.identityVerified === true,
    };
    const prev = progSnap.data() ?? {};
    const stats = (profile.stats ?? {}) as { attempts?: number; totalPercentage?: number; best?: number };

    tx.update(attemptRef, { status: 'submitted', answers: clean, submittedAt: FieldValue.serverTimestamp(), attemptNumber, obtained: graded.obtained, percentage: graded.percentage, passed: graded.passed, timeTakenSeconds });
    tx.set(cardRef, card);
    tx.set(progRef, {
      lessonId, attempts: attemptNumber, lastScore: graded.obtained,
      bestScore: Math.max(Number(prev.bestScore ?? 0), graded.obtained),
      passed: prev.passed === true || graded.passed, lastAttemptAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    tx.update(studentRef, {
      lastActiveAt: FieldValue.serverTimestamp(),
      'stats.attempts': (stats.attempts ?? 0) + 1,
      'stats.totalPercentage': (stats.totalPercentage ?? 0) + graded.percentage,
      'stats.best': Math.max(stats.best ?? 0, graded.obtained),
      'stats.lastAttemptAt': submittedAt,
      ...(graded.passed ? { passedLessons: FieldValue.arrayUnion(lessonId) } : {}),
    });
    return card;
  });
}

export default handler(async (req) => {
  const action = String(req.query.action ?? '');
  if (action === 'login') return login(req);
  const s = verifyStudent(req);
  switch (action) {
    case 'me': return me(s);
    case 'progress': return progress(req, s);
    case 'activity': return activity(req, s);
    case 'exam-start': return examStart(req, s);
    case 'exam-save': return examSave(req, s);
    case 'exam-submit': return examSubmit(req, s);
    default: throw new HttpError(404, 'Unknown action.');
  }
});
