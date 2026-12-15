// End-to-end test of /api/academy/* against an in-memory Firestore fake.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/* ---------- minimal in-memory Firestore ---------- */
const store = new Map<string, Record<string, unknown>>();
class Timestamp { constructor(public ms: number) {} toMillis() { return this.ms; } toDate() { return new Date(this.ms); } }
const SERVER_TS = { __serverTs: true };
const arrayUnion = (...v: unknown[]) => ({ __union: v });
function resolve(value: unknown, prev: unknown): unknown {
  if (value === SERVER_TS) return new Timestamp(Date.now());
  if (value && typeof value === 'object' && '__union' in (value as object)) {
    const cur = Array.isArray(prev) ? prev : [];
    return [...new Set([...cur, ...(value as { __union: unknown[] }).__union])];
  }
  return value;
}
function applyUpdate(target: Record<string, unknown>, data: Record<string, unknown>) {
  for (const [k, v] of Object.entries(data)) {
    const parts = k.split('.');
    let obj = target;
    for (const p of parts.slice(0, -1)) obj = (obj[p] ??= {}) as Record<string, unknown>;
    const last = parts[parts.length - 1];
    obj[last] = resolve(v, obj[last]);
  }
}
let autoId = 0;
const snap = (path: string) => {
  const d = store.get(path);
  return { id: path.split('/').pop()!, exists: !!d, data: () => (d ? structuredClone(d) : undefined), get: (f: string) => d?.[f] };
};
class DocRef {
  constructor(public path: string) {}
  get id() { return this.path.split('/').pop()!; }
  collection(name: string) { return new ColRef(`${this.path}/${name}`); }
  async get() { return snap(this.path); }
  async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
    const base = opts?.merge ? { ...(store.get(this.path) ?? {}) } : {};
    applyUpdate(base, data); store.set(this.path, base);
  }
  async update(data: Record<string, unknown>) {
    const cur = store.get(this.path); if (!cur) throw new Error('NOT_FOUND ' + this.path);
    applyUpdate(cur, data);
  }
}
class Query {
  constructor(public path: string, public filters: [string, string, unknown][] = [], public order?: string, public lim?: number) {}
  where(f: string, op: string, v: unknown) { return new Query(this.path, [...this.filters, [f, op, v]], this.order, this.lim); }
  orderBy(f: string) { return new Query(this.path, this.filters, f, this.lim); }
  limit(n: number) { return new Query(this.path, this.filters, this.order, n); }
  async get() {
    let docs = [...store.keys()]
      .filter((k) => k.startsWith(this.path + '/') && !k.slice(this.path.length + 1).includes('/'))
      .map((k) => snap(k))
      .filter((s) => this.filters.every(([f, op, v]) => op === 'in' ? (v as unknown[]).includes(s.get(f)) : s.get(f) === v));
    if (this.order) docs = docs.sort((a, b) => String(b.get(this.order!)).localeCompare(String(a.get(this.order!))));
    if (this.lim) docs = docs.slice(0, this.lim);
    return { empty: docs.length === 0, size: docs.length, docs };
  }
}
class ColRef extends Query {
  doc(id?: string) { return new DocRef(`${this.path}/${id ?? `auto${String(++autoId).padStart(10, '0')}`}`); }
}
const db = {
  collection: (name: string) => new ColRef(name),
  async runTransaction<T>(fn: (tx: unknown) => Promise<T>) {
    const writes: (() => Promise<void>)[] = [];
    let wrote = false;
    const tx = {
      get: (r: DocRef | Query) => { if (wrote) throw new Error('reads after writes'); return r.get(); },
      set: (r: DocRef, d: Record<string, unknown>, o?: { merge?: boolean }) => { wrote = true; writes.push(() => r.set(d, o)); },
      update: (r: DocRef, d: Record<string, unknown>) => { wrote = true; writes.push(() => r.update(d)); },
    };
    const out = await fn(tx);
    for (const w of writes) await w();
    return out;
  },
};
vi.mock('firebase-admin/firestore', () => ({ getFirestore: () => db, FieldValue: { serverTimestamp: () => SERVER_TS, arrayUnion }, Timestamp }));
vi.mock('firebase-admin/app', () => ({ cert: () => ({}), getApps: () => [], initializeApp: () => ({}) }));
vi.mock('firebase-admin/auth', () => ({ getAuth: () => ({ verifyIdToken: async () => ({}) }) }));

/* ---------- helpers ---------- */
const envFile = join(__dirname, '..', '.env');
const secret = process.env.ACADEMY_SESSION_SECRET ?? (existsSync(envFile) ? readFileSync(envFile, 'utf8').match(/^ACADEMY_SESSION_SECRET=(.+)$/m)?.[1]?.trim() : undefined);
let handler: (req: unknown, res: unknown) => Promise<unknown>;
async function call(action: string, body: unknown = {}, token?: string) {
  let status = 200; let json: any;
  const res = { headersSent: false, setHeader() {}, status(c: number) { status = c; return res; }, json(b: unknown) { res.headersSent = true; json = b; } };
  await handler({ method: 'POST', query: { action }, body, headers: token ? { authorization: `Student ${token}` } : {} }, res);
  return { status, json };
}

describe.runIf(!!secret)('student API flow', () => {
  beforeAll(async () => {
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: 'demo', private_key: 'x', client_email: 'x' });
    process.env.ACADEMY_SESSION_SECRET = secret;
    store.set('students/a1', { studentId: 'SEC01', name: 'K. Grace Kumari', classType: 'Secondary' });
    store.set('students/a2', { studentId: 'PRI07', name: 'John Paul', classType: 'Primary' });
    store.set('students/a3', { studentId: 'BEG02', name: 'Little Mary', classType: 'Beginner' });
    handler = (await import('../api/academy/[action]')).default as never;
  });

  let token = '';
  let juniorToken = '';
  const SR = 'sr-b1';
  const SR2 = 'sr-d1';

  it('rejects unknown IDs, classes without a workbook and wrong names', async () => {
    expect((await call('login', { studentName: 'Grace', studentId: 'NOPE' })).status).toBe(404);
    const beginner = await call('login', { studentName: 'Little Mary', studentId: 'BEG02' });
    expect(beginner.status).toBe(403);
    expect((await call('login', { studentName: 'Mary Rose', studentId: 'SEC01' })).status).toBe(403);
  });

  it('signs in a Secondary student to the Senior book (case-insensitive ID, initials ignored)', async () => {
    const r = await call('login', { studentName: 'grace kumari', studentId: 'sec01' });
    expect(r.status).toBe(200);
    expect(r.json.student).toMatchObject({ studentName: 'K. Grace Kumari', rollNumber: 'SEC01', className: 'Secondary', book: 'senior' });
    token = r.json.token;
  });

  it('signs in a Primary student to the Junior book only', async () => {
    const r = await call('login', { studentName: 'John Paul', studentId: 'pri07' });
    expect(r.status).toBe(200);
    expect(r.json.student).toMatchObject({ className: 'Primary', book: 'junior' });
    juniorToken = r.json.token;
    const me = await call('me', {}, juniorToken);
    expect(me.json.settings.durationMinutes).toBe(20);
    const cross = await call('exam-start', { lessonId: SR }, juniorToken);
    expect(cross.status).toBe(403);
  });

  it('refuses tampered sessions', async () => {
    expect((await call('me', {}, token.slice(0, -2) + 'xx')).status).toBe(401);
    expect((await call('me')).status).toBe(401);
  });

  it('runs a full senior mock test and grades it on the server', async () => {
    const me = await call('me', {}, token);
    expect(me.json.settings).toEqual({ durationMinutes: 30, passPercent: 60 });
    expect((await call('progress', { lessonId: SR, readingCompleted: true }, token)).status).toBe(200);

    const start = await call('exam-start', { lessonId: SR }, token);
    expect(start.status).toBe(200);
    expect(start.json.passMarks).toBe(15);
    const { openBank } = await import('../api/_lib/bank');
    const L = openBank(secret!)[SR];
    const answers: Record<string, unknown> = {};
    L.questions.forEach((q, i) => {
      const k = L.key[q.id].answer;
      if (i < 20) answers[q.id] = Array.isArray(k) ? k[0].toUpperCase() + '.' : k; // fill answers tolerate case/punctuation
    });
    expect((await call('exam-save', { attemptId: start.json.attemptId, answers, flagged: ['bogus', L.questions[0].id] }, token)).status).toBe(200);

    const card = await call('exam-submit', { attemptId: start.json.attemptId, lessonId: SR, answers, clientElapsedSeconds: 300 }, token);
    expect(card.status).toBe(200);
    expect(card.json).toMatchObject({ obtained: 20, maxMarks: 25, unanswered: 5, passed: true, attemptNumber: 1, rollNumber: 'SEC01', book: 'senior' });
    expect(card.json.results[0].explanation).toBeTruthy();
    expect(card.json.lessonTitleTe).toBeTruthy();

    expect((await call('exam-submit', { attemptId: start.json.attemptId, lessonId: SR, answers: {} }, token)).json.obtained).toBe(20);
    expect((await call('exam-save', { attemptId: start.json.attemptId, answers: {} }, token)).json.locked).toBe(true);

    const start2 = await call('exam-start', { lessonId: SR }, token);
    const card2 = await call('exam-submit', { attemptId: start2.json.attemptId, lessonId: SR, answers: {} }, token);
    expect(card2.json).toMatchObject({ attemptNumber: 2, obtained: 0, passed: false });

    const after = await call('me', {}, token);
    expect(after.json.scorecards).toHaveLength(2);
    expect(after.json.progress[SR]).toMatchObject({ readingCompleted: true, attempts: 2, bestScore: 20, passed: true });
  });

  it('accepts Telugu fill-in answers', async () => {
    const { openBank } = await import('../api/_lib/bank');
    const L = openBank(secret!)[SR];
    const fill = L.questions.find((q) => q.category === 'fill')!;
    const k = L.key[fill.id].answer as string[];
    const te = k.find((a) => /[ఀ-౿]/.test(a));
    expect(te).toBeTruthy();
    const start = await call('exam-start', { lessonId: SR }, token);
    const card = await call('exam-submit', { attemptId: start.json.attemptId, lessonId: SR, answers: { [fill.id]: te } }, token);
    expect(card.json.obtained).toBe(1);
  });

  it("can't touch another student's attempt", async () => {
    const other = (await call('login', { studentName: 'Grace Kumari', studentId: 'SEC01' })).json.token;
    const start = await call('exam-start', { lessonId: SR2 }, token);
    expect((await call('exam-submit', { attemptId: start.json.attemptId, lessonId: SR2, answers: {} }, other)).status).toBe(404);
  });
});
