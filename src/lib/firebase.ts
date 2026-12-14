import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Public web config for the the-bethel-ams project (not secret). Env vars override.
const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? 'AIzaSyBgYxUIvbNp5v2cwQlqA2Us5zMQrEH43cM',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? 'the-bethel-ams.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? 'the-bethel-ams',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? 'the-bethel-ams.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '776104711238',
  appId: env.VITE_FIREBASE_APP_ID ?? '1:776104711238:web:4e44e917db1171460d2647',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

/** Collection names — all prefixed so the existing Bethel AMS data is never touched. */
export const COL = {
  students: 'bibleAcademyStudents',
  roster: 'bibleAcademyRoster',
  settings: 'bibleAcademySettings',
} as const;
