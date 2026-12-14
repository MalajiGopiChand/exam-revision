import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import type { VercelRequest, VercelResponse } from '@vercel/node';

let app: App | undefined;

function adminApp(): App {
  if (app) return app;
  if (getApps().length) return (app = getApps()[0]);
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new HttpError(500, 'Server is not configured: FIREBASE_SERVICE_ACCOUNT_JSON is missing.');
  const sa = JSON.parse(raw);
  if (typeof sa.private_key === 'string') sa.private_key = sa.private_key.replace(/\\n/g, '\n');
  return (app = initializeApp({ credential: cert(sa), projectId: sa.project_id }));
}

export const adminDb = () => getFirestore(adminApp());

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function verifyUser(req: VercelRequest): Promise<DecodedIdToken> {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Missing sign-in token.');
  try {
    return await getAuth(adminApp()).verifyIdToken(token);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please start again.');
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
