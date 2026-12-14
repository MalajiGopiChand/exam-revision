import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { adminDb, handler, HttpError, verifyUser } from '../_lib/admin.js';
import { getBankLesson } from '../_lib/bank.js';
import { gradeAttempt } from '../../shared/grading.js';
import { DEFAULT_DURATION_MINUTES, DEFAULT_PASS_MARKS, type PublicQuestion, type Scorecard, type SubmittedAnswers } from '../../shared/types.js';

const STUDENTS = 'bibleAcademyStudents';

/** Keep only answers for real questions, with the right type for each question. */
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

export default handler(async (req) => {
  const user = await verifyUser(req);
  const { attemptId, lessonId, answers, clientElapsedSeconds } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof attemptId !== 'string' || !/^[A-Za-z0-9]{8,40}$/.test(attemptId)) throw new HttpError(400, 'Invalid attempt.');
  if (typeof lessonId !== 'string') throw new HttpError(400, 'Invalid lesson.');
  const lesson = getBankLesson(lessonId);
  if (!lesson) throw new HttpError(404, 'This lesson test does not exist.');

  const db = adminDb();
  const studentRef = db.collection(STUDENTS).doc(user.uid);
  const attemptRef = studentRef.collection('mockTests').doc(attemptId);
  const settingsSnap = await db.collection('bibleAcademySettings').doc('exam').get();
  const passMarks = Number(settingsSnap.get('passMarks')) || DEFAULT_PASS_MARKS;
  const durationMinutes = Number(settingsSnap.get('durationMinutes')) || DEFAULT_DURATION_MINUTES;

  return db.runTransaction(async (tx) => {
    const progRef = studentRef.collection('lessonProgress').doc(lessonId);
    const [profileSnap, attemptSnap, priorSnap, progSnap] = await Promise.all([
      tx.get(studentRef),
      tx.get(attemptRef),
      tx.get(studentRef.collection('mockTests').where('lessonId', '==', lessonId).where('status', '==', 'submitted')),
      tx.get(progRef),
    ]);
    if (!profileSnap.exists) throw new HttpError(403, 'Student profile not found. Please start again from the home page.');
    if (!attemptSnap.exists) throw new HttpError(404, 'This attempt was not found.');
    const attempt = attemptSnap.data()!;
    if (attempt.lessonId !== lessonId) throw new HttpError(400, 'Attempt does not match this lesson.');

    // Idempotent: a second submit of the same attempt returns the saved scorecard.
    if (attempt.status === 'submitted') {
      const existing = await studentRef.collection('scorecards').doc(attemptId).get();
      if (existing.exists) return existing.data() as Scorecard;
      throw new HttpError(409, 'This attempt was already submitted.');
    }

    const profile = profileSnap.data()!;
    const clean = sanitise(lesson.questions, answers ?? attempt.answers);
    const graded = gradeAttempt(lesson.questions, lesson.matchOptions, lesson.key, clean, passMarks);

    const startedAt = attempt.startedAt instanceof Timestamp ? attempt.startedAt.toMillis() : Date.now();
    const serverElapsed = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    const clientElapsed = typeof clientElapsedSeconds === 'number' ? clientElapsedSeconds : serverElapsed;
    const timeTakenSeconds = Math.min(serverElapsed, Math.max(clientElapsed, 0), durationMinutes * 60 + 60) || serverElapsed;

    const submittedAt = new Date().toISOString();
    const attemptNumber = priorSnap.size + 1;
    const card: Scorecard = {
      ...graded,
      attemptId,
      attemptNumber,
      lessonId,
      lessonNumber: lesson.number,
      lessonTitle: lesson.title,
      studentName: String(profile.studentName ?? ''),
      rollNumber: String(profile.rollNumber ?? ''),
      className: String(profile.className ?? 'Seniors'),
      passMarks,
      timeTakenSeconds,
      submittedAt,
      identityVerified: profile.identityVerified === true,
    };

    tx.update(attemptRef, {
      status: 'submitted',
      answers: clean,
      submittedAt: FieldValue.serverTimestamp(),
      attemptNumber,
      obtained: graded.obtained,
      percentage: graded.percentage,
      passed: graded.passed,
      timeTakenSeconds,
    });
    tx.set(studentRef.collection('scorecards').doc(attemptId), card);
    const prev = progSnap.data() ?? {};
    tx.set(
      progRef,
      {
        lessonId,
        attempts: attemptNumber,
        lastScore: graded.obtained,
        bestScore: Math.max(Number(prev.bestScore ?? 0), graded.obtained),
        passed: prev.passed === true || graded.passed,
        lastAttemptAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    // Summary stats on the profile let the teacher dashboard load a whole class in one query.
    const stats = (profile.stats ?? {}) as { attempts?: number; totalPercentage?: number; best?: number };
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
});
