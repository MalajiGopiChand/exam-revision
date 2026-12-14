import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, COL, db } from './firebase';
import { normaliseName, normaliseRoll } from './format';

export type StudentProfile = {
  studentName: string;
  rollNumber: string;
  className: string;
  identityVerified: boolean;
  rosterMatched?: boolean;
};

type SessionState = {
  user: User | null;
  /** Anonymous practice session with a student profile. */
  student: StudentProfile | null;
  /** Signed-in teacher/admin (email account). */
  isStaffUser: boolean;
  ready: boolean;
  startLearning: (name: string, roll: string) => Promise<void>;
  switchStudent: () => Promise<void>;
  signOutAll: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);
export const DEFAULT_CLASS = 'Seniors';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [profileReady, setProfileReady] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setAuthReady(true);
      }),
    [],
  );

  useEffect(() => {
    if (!user || !user.isAnonymous) {
      setStudent(null);
      setProfileReady(true);
      return;
    }
    setProfileReady(false);
    return onSnapshot(
      doc(db, COL.students, user.uid),
      (snap) => {
        setStudent(snap.exists() ? (snap.data() as StudentProfile) : null);
        setProfileReady(true);
      },
      () => {
        setStudent(null);
        setProfileReady(true);
      },
    );
  }, [user]);

  // Touch lastActiveAt once per session so teachers can see activity.
  useEffect(() => {
    if (user?.isAnonymous && student) {
      updateDoc(doc(db, COL.students, user.uid), { lastActiveAt: serverTimestamp() }).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, !!student]);

  const value = useMemo<SessionState>(
    () => ({
      user,
      student,
      isStaffUser: !!user && !user.isAnonymous,
      ready: authReady && profileReady,
      async startLearning(rawName, rawRoll) {
        const studentName = normaliseName(rawName);
        const rollNumber = normaliseRoll(rawRoll);
        if (studentName.length < 2) throw new Error('Please enter your full name.');
        if (!rollNumber) throw new Error('Please enter your roll number.');

        await setPersistence(auth, browserLocalPersistence).catch(() => undefined);
        let current = auth.currentUser;

        // Same student returning on their own browser: keep their private session.
        if (current?.isAnonymous && student && student.rollNumber === rollNumber &&
            student.studentName.toLowerCase() === studentName.toLowerCase()) {
          return;
        }
        // A different student (or a staff account) on this device: never reuse that session.
        if (current) {
          await signOut(auth);
          current = null;
        }
        const cred = await signInAnonymously(auth);
        try {
          await setDoc(doc(db, COL.students, cred.user.uid), {
            studentName,
            rollNumber,
            className: DEFAULT_CLASS,
            identityVerified: false,
            createdAt: serverTimestamp(),
            lastActiveAt: serverTimestamp(),
          });
        } catch (err) {
          // Don't leave a half-created session behind if the profile could not be saved.
          await signOut(auth).catch(() => undefined);
          throw err;
        }
        // Roster check runs server-side so the roster is never sent to the browser.
        cred.user
          .getIdToken()
          .then((token) =>
            fetch('/api/student/roster-check', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }),
          )
          .catch(() => undefined);
      },
      async switchStudent() {
        await signOut(auth);
      },
      async signOutAll() {
        await signOut(auth);
      },
    }),
    [user, student, authReady, profileReady],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
