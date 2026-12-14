import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth } from './firebase';
import { api, ApiError, sessionToken } from './api';
import { normaliseName } from './format';
import type { Scorecard } from '../../shared/types';

export type StudentProfile = { sid: string; studentName: string; rollNumber: string; className: string; identityVerified: boolean };
export type LessonProgress = { lessonId: string; readingCompleted?: boolean; attempts?: number; bestScore?: number; lastScore?: number; passed?: boolean };
export type ExamSettings = { durationMinutes: number; passMarks: number };
type MeResponse = { student: StudentProfile; progress: Record<string, LessonProgress>; scorecards: Scorecard[]; settings: ExamSettings };

type SessionState = {
  /** Firebase user — only teachers/admins sign in to Firebase. */
  staffUser: User | null;
  isStaffUser: boolean;
  student: StudentProfile | null;
  progress: Record<string, LessonProgress>;
  scorecards: Scorecard[];
  settings: ExamSettings | null;
  ready: boolean;
  startLearning: (name: string, studentId: string) => Promise<void>;
  refresh: () => Promise<void>;
  switchStudent: () => Promise<void>;
  signOutAll: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [staffUser, setStaffUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [studentReady, setStudentReady] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (u) => { setStaffUser(u && !u.isAnonymous ? u : null); setAuthReady(true); }), []);

  const refresh = useCallback(async () => {
    if (!sessionToken.get()) { setMe(null); return; }
    try {
      setMe(await api<MeResponse>('me'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { sessionToken.clear(); setMe(null); }
      // Network errors keep the last known state.
    }
  }, []);

  useEffect(() => { refresh().finally(() => setStudentReady(true)); }, [refresh]);

  const value = useMemo<SessionState>(() => ({
    staffUser,
    isStaffUser: !!staffUser,
    student: me?.student ?? null,
    progress: me?.progress ?? {},
    scorecards: me?.scorecards ?? [],
    settings: me?.settings ?? null,
    ready: authReady && studentReady,
    refresh,
    async startLearning(rawName, rawId) {
      const studentName = normaliseName(rawName);
      const studentId = rawId.trim();
      if (studentName.length < 2) throw new Error('Please enter your full name.');
      if (!studentId) throw new Error('Please enter your Student ID.');
      const res = await api<{ token: string }>('login', { studentName, studentId });
      sessionToken.set(res.token);
      await refresh();
    },
    async switchStudent() { sessionToken.clear(); setMe(null); },
    async signOutAll() { sessionToken.clear(); setMe(null); await signOut(auth).catch(() => undefined); },
  }), [staffUser, me, authReady, studentReady, refresh]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
