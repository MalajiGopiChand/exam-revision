import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { COL, db } from './firebase';
import type { Scorecard } from '../../shared/types';

export type LessonProgress = {
  lessonId: string;
  readingCompleted?: boolean;
  readAt?: Timestamp;
  lastOpenedAt?: Timestamp;
  attempts?: number;
  bestScore?: number;
  lastScore?: number;
  passed?: boolean;
};

export function useLessonProgress(uid: string | undefined) {
  const [progress, setProgress] = useState<Record<string, LessonProgress>>({});
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      collection(db, COL.students, uid, 'lessonProgress'),
      (snap) => {
        const map: Record<string, LessonProgress> = {};
        snap.forEach((d) => (map[d.id] = { lessonId: d.id, ...(d.data() as Omit<LessonProgress, 'lessonId'>) }));
        setProgress(map);
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [uid]);
  return { progress, loading };
}

export function useScorecards(uid: string | undefined) {
  const [cards, setCards] = useState<Scorecard[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, COL.students, uid, 'scorecards'), orderBy('submittedAt', 'desc')),
      (snap) => {
        setCards(snap.docs.map((d) => d.data() as Scorecard));
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [uid]);
  return { cards, loading };
}

export function useScorecard(uid: string | undefined, attemptId: string | undefined) {
  const [card, setCard] = useState<Scorecard | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  useEffect(() => {
    if (!uid || !attemptId) return;
    return onSnapshot(
      doc(db, COL.students, uid, 'scorecards', attemptId),
      (snap) => {
        setCard(snap.exists() ? (snap.data() as Scorecard) : null);
        setState(snap.exists() ? 'ready' : 'missing');
      },
      () => setState('missing'),
    );
  }, [uid, attemptId]);
  return { card, state };
}

export async function markLessonRead(uid: string, lessonId: string, completed: boolean) {
  await setDoc(
    doc(db, COL.students, uid, 'lessonProgress', lessonId),
    completed
      ? { lessonId, readingCompleted: true, readAt: serverTimestamp(), lastOpenedAt: serverTimestamp() }
      : { lessonId, lastOpenedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function saveActivityResult(uid: string, activityId: string, data: Record<string, unknown>) {
  await setDoc(doc(db, COL.students, uid, 'activityResults', activityId), {
    ...data,
    activityId,
    completedAt: serverTimestamp(),
  });
}
