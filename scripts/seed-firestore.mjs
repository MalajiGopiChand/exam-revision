#!/usr/bin/env node
// Optional: mirrors the compiled lessons into Firestore so they are visible in the Firebase Console
//   bibleAcademyLessons/{lessonId}
//   bibleAcademyQuestionBanks/{lessonId}/questions/{questionId}     (no answers)
//   bibleAcademyPrivateAnswerKeys/{lessonId}/answers/{questionId}   (rules deny all client access)
// The website itself grades from the server bundle, so this step is not required for it to work.
//
// Usage:  FIREBASE_SERVICE_ACCOUNT_JSON="$(cat service-account.json)" npm run seed:firestore
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!raw) {
  console.error('Set FIREBASE_SERVICE_ACCOUNT_JSON to the service-account JSON first.');
  process.exit(1);
}
const sa = JSON.parse(raw);
initializeApp({ credential: cert(sa), projectId: sa.project_id });
const db = getFirestore();

const lessonsDir = join(root, 'content', 'lessons');
let count = 0;
for (const file of readdirSync(lessonsDir).filter((f) => f.endsWith('.json'))) {
  const L = JSON.parse(readFileSync(join(lessonsDir, file), 'utf8'));
  const { questions, ...lesson } = L;
  let batch = db.batch();
  batch.set(db.collection('bibleAcademyLessons').doc(L.id), { ...lesson, questionCount: questions.length });
  questions.forEach((q, i) => {
    const qid = q.id ?? `${L.id}-q${String(i + 1).padStart(2, '0')}`;
    const { answer, explanation, reference, page, ...publicQ } = q;
    batch.set(db.collection('bibleAcademyQuestionBanks').doc(L.id).collection('questions').doc(qid), { ...publicQ, order: i });
    batch.set(db.collection('bibleAcademyPrivateAnswerKeys').doc(L.id).collection('answers').doc(qid), {
      answer, explanation, ...(reference ? { reference } : {}), ...(page !== undefined ? { page } : {}),
    });
  });
  await batch.commit();
  count++;
  console.log(`✔ ${L.id} (${questions.length} questions)`);
}
console.log(`Done: ${count} lessons seeded.`);
