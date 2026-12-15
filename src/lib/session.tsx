import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth } from './firebase';
import { api, ApiError, sessionToken } from './api';
import { normaliseName } from './format';
import type { Scorecard } from '../../shared/types';
import type { BookId } from '../../shared/books';
import { CATALOGS, type Catalog } from './content';

export type StudentProfile = { sid: string; studentName: string; rollNumber: string; className: string; book: BookId; identityVerified: boolean };
export type LessonProgress = { lessonId: string; readingCompleted?: boolean; attempts?: number; bestScore?: number; lastScore?: number; passed?: boolean };
export type ExamSettings = { durationMinutes: number; passPercent: number };
export type ActivityRecord = { completedAt?: string; score?: number; total?: number };
type MeResponse = { student: StudentProfile; progress: Record<string, LessonProgress>; scorecards: Scorecard[]; settings: ExamSettings; activities?: Record<string, ActivityRecord> };

type SessionState = {
  /** Firebase user — only teachers/admins sign in to Firebase. */
  staffUser: User | null;
  isStaffUser: boolean;
  student: StudentProfile | null;
  progress: Record<string, LessonProgress>;
  scorecards: Scorecard[];
  settings: ExamSettings | null;
  activities: Record<string, ActivityRecord>;
  ready: boolean;
  /** True when the last refresh could not reach the server (cached data shown). */
  offline: boolean;
  startLearning: (name: string, studentId: string) => Promise<void>;
  refresh: () => Promise<void>;
  switchStudent: () => Promise<void>;
  signOutAll: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);
const CACHE_KEY = 'bba-student-cache';

function readCache(): MeResponse | null {
  if (!sessionToken.get()) return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as MeResponse) : null;
  } catch {
    return null;
  }
}
function writeCache(me: MeResponse | null) {
  try {
    if (me) localStorage.setItem(CACHE_KEY, JSON.stringify(me));
    else localStorage.removeItem(CACHE_KEY);
  } catch {
    /* storage full or blocked — the app still works without the cache */
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [staffUser, setStaffUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  // Hydrate from the last known session so a page reload shows the student instantly
  // and does not log them out if the server is briefly unreachable.
  const [me, setMeState] = useState<MeResponse | null>(readCache);
  const [studentReady, setStudentReady] = useState(() => readCache() !== null);
  const [offline, setOffline] = useState(false);
  const setMe = useCallback((value: MeResponse | null) => {
    setMeState(value);
    writeCache(value);
  }, []);

  useEffect(() => onAuthStateChanged(auth, (u) => { setStaffUser(u && !u.isAnonymous ? u : null); setAuthReady(true); }), []);

  const refresh = useCallback(async () => {
    if (!sessionToken.get()) { setMe(null); return; }
    try {
      setMe(await api<MeResponse>('me'));
      setOffline(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { sessionToken.clear(); setMe(null); }
      else setOffline(true); // keep the cached session; show a gentle notice
    }
  }, [setMe]);

  useEffect(() => { refresh().finally(() => setStudentReady(true)); }, [refresh]);

  const value = useMemo<SessionState>(() => ({
    staffUser,
    isStaffUser: !!staffUser,
    student: me?.student ?? null,
    progress: me?.progress ?? {},
    scorecards: me?.scorecards ?? [],
    settings: me?.settings ?? null,
    activities: me?.activities ?? {},
    ready: authReady && studentReady,
    offline,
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
  }), [staffUser, me, authReady, studentReady, offline, refresh, setMe]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

/** The workbook of the signed-in student (Seniors for Secondary, Juniors for Primary). */
export function useBook(): { book: BookId; catalog: Catalog } {
  const { student } = useSession();
  const book: BookId = student?.book ?? 'senior';
  return { book, catalog: CATALOGS[book] };
}
