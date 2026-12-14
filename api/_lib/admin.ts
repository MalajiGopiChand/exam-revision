import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import type { VercelRequest, VercelResponse } from '@vercel/node';

let app: App | undefined;
let sessionKey: Buffer | undefined;

function serviceAccount(): Record<string, string> {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new HttpError(500, 'Server is not configured: FIREBASE_SERVICE_ACCOUNT_JSON is missing in Vercel.');
  const sa = JSON.parse(raw);
  if (typeof sa.private_key === 'string') sa.private_key = sa.private_key.replace(/\\n/g, '\n');
  return sa;
}

function adminApp(): App {
  if (app) return app;
  if (getApps().length) return (app = getApps()[0]);
  const sa = serviceAccount();
  return (app = initializeApp({ credential: cert(sa), projectId: sa.project_id }));
}

export const adminDb = () => getFirestore(adminApp());

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/* ---------------- Student sessions (no Firebase Auth for students) ---------------- */

export type StudentSession = { sid: string; studentId: string; exp: number };
const SESSION_DAYS = 60;

function key(): Buffer {
  if (sessionKey) return sessionKey;
  // Optional dedicated secret; otherwise derived from the service-account key (never sent anywhere).
  const secret = process.env.ACADEMY_SESSION_SECRET || `bba-session:${serviceAccount().private_key}`;
  return (sessionKey = createHash('sha256').update(secret).digest());
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export function newSessionId(): string {
  return randomBytes(12).toString('hex');
}

export function signSession(s: Omit<StudentSession, 'exp'>): string {
  const payload = b64(JSON.stringify({ ...s, exp: Date.now() + SESSION_DAYS * 86_400_000 }));
  return `${payload}.${b64(createHmac('sha256', key()).update(payload).digest())}`;
}

export function verifyStudent(req: VercelRequest): StudentSession {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Student ') ? header.slice(8) : '';
  const [payload, sig] = token.split('.');
  if (!payload || !sig) throw new HttpError(401, 'Please enter your name and Student ID again.');
  const expected = createHmac('sha256', key()).update(payload).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new HttpError(401, 'Your session is not valid. Please start again.');
  const s = JSON.parse(Buffer.from(payload, 'base64url').toString()) as StudentSession;
  if (!s.sid || s.exp < Date.now()) throw new HttpError(401, 'Your session has expired. Please start again.');
  return s;
}

/** Teachers/admins still use Firebase Auth (their AMS accounts). */
export async function verifyStaffToken(req: VercelRequest): Promise<DecodedIdToken> {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Missing sign-in token.');
  try {
    return await getAuth(adminApp()).verifyIdToken(token);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
}

export function handler(fn: (req: VercelRequest, res: VercelResponse) => Promise<unknown>) {
  return async (req: VercelRequest, res: VercelResponse) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    try {
      const out = await fn(req, res);
      if (!res.headersSent) res.status(200).json(out ?? { ok: true });
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      res.status(status).json({ error: e instanceof HttpError ? e.message : 'Something went wrong on the server.' });
    }
  };
}
