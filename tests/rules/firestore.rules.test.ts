// Run with:  npm run test:rules   (starts the Firestore emulator; needs Java)
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const anon = (uid: string) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const admin = () => env.authenticatedContext('admin1', { email: 'gop1@gmail.com', firebase: { sign_in_provider: 'password' } }).firestore();
const teacherCtx = () => env.authenticatedContext('t1', { email: 't@x.com', firebase: { sign_in_provider: 'password' } }).firestore();

const profile = { studentName: 'Grace Kumari', rollNumber: 'S-12', className: 'Seniors', identityVerified: false };

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-bethel', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'teachers/t1'), { approvalState: 'approved', role: 'TEACHER' });
    await setDoc(doc(db, 'bibleAcademyStudents/other'), profile);
    await setDoc(doc(db, 'bibleAcademyStudents/other/scorecards/a1'), { obtained: 20 });
    await setDoc(doc(db, 'students/s1'), { name: 'AMS student' });
    await setDoc(doc(db, 'homeworks/h1'), { title: 'AMS homework' });
    await setDoc(doc(db, 'bibleAcademyRoster/S-12'), { studentName: 'Grace Kumari' });
  });
});

describe('anonymous students vs Bethel AMS data', () => {
  it('cannot read AMS students or homeworks', async () => {
    await assertFails(getDoc(doc(anon('u1'), 'students/s1')));
    await assertFails(getDoc(doc(anon('u1'), 'homeworks/h1')));
  });
  it('cannot create a pending teacher profile', async () => {
    await assertFails(setDoc(doc(anon('u1'), 'teachers/u1'), { uid: 'u1', role: 'TEACHER', isVerified: false, isApproved: false, approvalState: 'pending' }));
  });
  it('cannot read the private roster', async () => {
    await assertFails(getDoc(doc(anon('u1'), 'bibleAcademyRoster/S-12')));
  });
});

describe('student profile', () => {
  it('can create own unverified profile', async () => {
    await assertSucceeds(setDoc(doc(anon('u1'), 'bibleAcademyStudents/u1'), { ...profile, createdAt: serverTimestamp(), lastActiveAt: serverTimestamp() }));
  });
  it('cannot self-verify or create for someone else', async () => {
    await assertFails(setDoc(doc(anon('u1'), 'bibleAcademyStudents/u1'), { ...profile, identityVerified: true }));
    await assertFails(setDoc(doc(anon('u1'), 'bibleAcademyStudents/u2'), profile));
  });
  it("cannot read another student's records", async () => {
    await assertFails(getDoc(doc(anon('u1'), 'bibleAcademyStudents/other')));
    await assertFails(getDoc(doc(anon('u1'), 'bibleAcademyStudents/other/scorecards/a1')));
  });
  it('cannot write scorecards', async () => {
    await assertFails(setDoc(doc(anon('other'), 'bibleAcademyStudents/other/scorecards/a2'), { obtained: 25 }));
  });
});

describe('mock test attempts', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'bibleAcademyStudents/u1'), profile));
  });
  it('can open and autosave an attempt, but not score it', async () => {
    const ref = doc(anon('u1'), 'bibleAcademyStudents/u1/mockTests/att1');
    await assertSucceeds(setDoc(ref, { lessonId: 'l1', status: 'in_progress', answers: {}, flagged: [], startedAt: serverTimestamp(), updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { answers: { q1: 2 }, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { status: 'submitted' }));
    await assertFails(updateDoc(ref, { obtained: 25 }));
  });
  it('cannot back-date startedAt', async () => {
    await assertFails(setDoc(doc(anon('u1'), 'bibleAcademyStudents/u1/mockTests/att2'), { lessonId: 'l1', status: 'in_progress', answers: {}, flagged: [], startedAt: new Date(0), updatedAt: serverTimestamp() }));
  });
});

describe('staff', () => {
  it('teachers and admins can read and verify students', async () => {
    await assertSucceeds(getDoc(doc(teacherCtx(), 'bibleAcademyStudents/other/scorecards/a1')));
    await assertSucceeds(updateDoc(doc(teacherCtx(), 'bibleAcademyStudents/other'), { identityVerified: true, verifiedBy: 't1' }));
    await assertSucceeds(getDoc(doc(admin(), 'bibleAcademyRoster/S-12')));
  });
  it('only admins write settings and roster', async () => {
    await assertFails(setDoc(doc(teacherCtx(), 'bibleAcademySettings/exam'), { passMarks: 1 }));
    await assertSucceeds(setDoc(doc(admin(), 'bibleAcademySettings/exam'), { passMarks: 15, durationMinutes: 30 }));
  });
});
