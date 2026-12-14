// Run with:  npm run test:rules   (starts the Firestore emulator; needs Java)
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const admin = () => env.authenticatedContext('admin1', { email: 'gop1@gmail.com' }).firestore();
const teacher = () => env.authenticatedContext('t1', { email: 't@x.com' }).firestore();
const parent = () => env.authenticatedContext('p1', { email: 'p@x.com' }).firestore();
const nobody = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-bethel', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'teachers/t1'), { approvalState: 'approved', role: 'TEACHER' });
    await setDoc(doc(db, 'bibleAcademyStudents/s1'), { studentName: 'Grace', rollNumber: 'SEC01', identityVerified: false });
    await setDoc(doc(db, 'bibleAcademyStudents/s1/scorecards/a1'), { obtained: 20 });
    await setDoc(doc(db, 'bibleAcademyPrivateAnswerKeys/l1/answers/q1'), { answer: 1 });
  });
});

describe('Bible Academy data (students never use the client SDK)', () => {
  it('signed-out visitors and parents cannot read anything', async () => {
    await assertFails(getDoc(doc(nobody(), 'bibleAcademyStudents/s1')));
    await assertFails(getDoc(doc(parent(), 'bibleAcademyStudents/s1')));
    await assertFails(getDoc(doc(parent(), 'bibleAcademyStudents/s1/scorecards/a1')));
  });
  it('teachers and admins can read records and verify', async () => {
    await assertSucceeds(getDoc(doc(teacher(), 'bibleAcademyStudents/s1/scorecards/a1')));
    await assertSucceeds(updateDoc(doc(teacher(), 'bibleAcademyStudents/s1'), { identityVerified: true, verifiedBy: 't1' }));
  });
  it('nobody can change marks or names from the browser', async () => {
    await assertFails(updateDoc(doc(admin(), 'bibleAcademyStudents/s1'), { studentName: 'X' }));
    await assertFails(setDoc(doc(admin(), 'bibleAcademyStudents/s1/scorecards/a2'), { obtained: 25 }));
    await assertFails(setDoc(doc(teacher(), 'bibleAcademyStudents/s2'), { studentName: 'Fake' }));
  });
  it('answer keys are server-only', async () => {
    await assertFails(getDoc(doc(admin(), 'bibleAcademyPrivateAnswerKeys/l1/answers/q1')));
  });
  it('only admins change settings', async () => {
    await assertFails(setDoc(doc(teacher(), 'bibleAcademySettings/exam'), { passMarks: 1 }));
    await assertSucceeds(setDoc(doc(admin(), 'bibleAcademySettings/exam'), { passMarks: 15, durationMinutes: 30, allowedClasses: ['Secondary'] }));
  });
});
