import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  collection, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, type Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeft, BadgeCheck, Download, FileSpreadsheet, Loader2, LogOut, Search, Settings, ShieldAlert, ShieldCheck, Users,
} from 'lucide-react';
import { COL, db } from '../../lib/firebase';
import { useSession } from '../../lib/session';
import { useStaffRole, type StaffRole } from '../../lib/staff';
import { CATALOGS } from '../../lib/content';
import { BOOKS, bookForClass, DEFAULT_PASS_PERCENT, type BookId } from '../../../shared/books';
import { cn, formatDateTime } from '../../lib/format';
import { downloadClassReportPdf, downloadScorecardPdf, type ReportRow } from '../../lib/pdf';
import { Brand, EmptyState, Spinner } from '../../components/Layout';
import { AnswerReview } from '../../components/AnswerReview';
import { ScorecardView } from '../ScorecardPage';
import { type Scorecard } from '../../../shared/types';

type StudentRow = {
  uid: string;
  studentName: string;
  rollNumber: string;
  className: string;
  identityVerified: boolean;
  rosterMatched?: boolean;
  rosterAvailable?: boolean;
  verifiedByName?: string;
  createdAt?: Timestamp;
  lastActiveAt?: Timestamp;
  stats?: { attempts?: number; totalPercentage?: number; best?: number };
  passedLessons?: string[];
  book?: BookId;
};
const bookOf = (r: { book?: BookId; className?: string }): BookId => r.book ?? bookForClass(r.className) ?? 'senior';
const lessonTotal = (r: { book?: BookId; className?: string }) => CATALOGS[bookOf(r)].lessons.length;

const AMS_CLASSES = ['Beginner', 'Primary', 'Secondary'];
const avgOf = (s: StudentRow) => (s.stats?.attempts ? (s.stats.totalPercentage ?? 0) / s.stats.attempts : 0);
const tsText = (t?: Timestamp) => (t?.toDate ? formatDateTime(t.toDate().toISOString()) : '—');

export default function StaffApp() {
  const { staffUser: user, ready, signOutAll } = useSession();
  const role = useStaffRole(user);
  const navigate = useNavigate();
  if (!ready || role === 'loading') return <Spinner label="Checking staff access…" />;
  if (!user || role === 'none') return <Navigate to="/staff/login" replace />;

  return (
    <div className="min-h-screen bg-ivory">
      <header className="no-print sticky top-0 z-30 border-b border-navy-900/10 bg-navy-900 text-ivory">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
          <div className="hidden min-[420px]:block"><Brand light /></div>
          <nav className="flex items-center gap-1 text-sm">
            <NavLink end to="/staff" className={({ isActive }) => cn('flex items-center gap-1.5 rounded-lg px-3 py-2', isActive ? 'bg-ivory/15' : 'hover:bg-ivory/10')}><Users className="h-4 w-4" /><span>Students</span></NavLink>
            {role === 'admin' && (
              <NavLink to="/staff/admin" className={({ isActive }) => cn('flex items-center gap-1.5 rounded-lg px-3 py-2', isActive ? 'bg-ivory/15' : 'hover:bg-ivory/10')}><Settings className="h-4 w-4" /><span className="hidden sm:inline">Administration</span><span className="sm:hidden">Admin</span></NavLink>
            )}
            <span className="ml-2 hidden text-xs text-ivory/60 lg:inline">{user.email} · <b className="capitalize text-gold-300">{role}</b></span>
            <button className="ml-2 rounded-lg p-2 hover:bg-ivory/10" aria-label="Sign out" onClick={async () => { await signOutAll(); navigate('/staff/login'); }}><LogOut className="h-4 w-4" /></button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:py-8">
        <Routes>
          <Route index element={<StudentsList />} />
          <Route path="student/:uid" element={<StudentDetail />} />
          <Route path="student/:uid/attempt/:attemptId" element={<AttemptView />} />
          <Route path="admin" element={role === 'admin' ? <AdminPanel role={role} /> : <Navigate to="/staff" replace />} />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function useStudents() {
  const [rows, setRows] = useState<StudentRow[] | null>(null);
  const [error, setError] = useState('');
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, COL.students), orderBy('rollNumber')),
        (snap) => setRows(snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<StudentRow, 'uid'>) }))),
        (e) => setError(e.message),
      ),
    [],
  );
  return { rows, error };
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function StudentsList() {
  const { rows, error } = useStudents();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'unverified' | 'verified'>('all');
  const [bookFilter, setBookFilter] = useState<'all' | BookId>('all');

  const dupRolls = useMemo(() => {
    const c = new Map<string, number>();
    rows?.forEach((r) => c.set(r.rollNumber, (c.get(r.rollNumber) ?? 0) + 1));
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (filter === 'verified' && !r.identityVerified) return false;
      if (filter === 'unverified' && r.identityVerified) return false;
      if (bookFilter !== 'all' && bookOf(r) !== bookFilter) return false;
      return !n || r.studentName.toLowerCase().includes(n) || r.rollNumber.toLowerCase().includes(n);
    });
  }, [rows, q, filter, bookFilter]);

  if (error) return <EmptyState title="Cannot load students">{error}</EmptyState>;
  if (!rows) return <Spinner />;

  const reportRows: ReportRow[] = shown.map((r) => ({
    name: r.studentName, roll: r.rollNumber, verified: r.identityVerified, attempts: r.stats?.attempts ?? 0,
    lessonsPassed: r.passedLessons?.length ?? 0, avg: avgOf(r), best: r.stats?.best ?? 0, lastActive: tsText(r.lastActiveAt),
  }));
  const verifiedCount = rows.filter((r) => r.identityVerified).length;

  return (
    <div>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[.2em] text-gold-700">Teacher dashboard</div>
          <h1 className="text-4xl font-bold">Student records</h1>
          <p className="text-sm text-navy-700/70">{rows.length} practice profiles · {verifiedCount} verified · Seniors {CATALOGS.senior.lessons.length} lessons · Juniors {CATALOGS.junior.lessons.length} lessons</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button className="btn-ghost btn-sm" onClick={() => downloadCsv('bethel-bible-academy-students.csv', [
            ['Student ID', 'Name', 'Class', 'Verified', 'Matched AMS', 'Attempts', 'Lessons passed', 'Average %', 'Best marks', 'Last active', 'Workbook'],
            ...shown.map((r) => [r.rollNumber, r.studentName, r.className, r.identityVerified ? 'Yes' : 'No', r.rosterMatched ? 'Yes' : 'No',
              r.stats?.attempts ?? 0, r.passedLessons?.length ?? 0, avgOf(r).toFixed(1), r.stats?.best ?? 0, tsText(r.lastActiveAt), bookOf(r) === 'junior' ? 'Juniors' : 'Seniors']),
          ])}><FileSpreadsheet className="h-4 w-4" /> Export CSV</button>
          <button className="btn-navy btn-sm" onClick={() => downloadClassReportPdf(reportRows, 'Class Report')}><Download className="h-4 w-4" /> Export PDF</button>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-700/50" />
          <input className="input pl-10" placeholder="Search by student name or Student ID" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-56" value={bookFilter} onChange={(e) => setBookFilter(e.target.value as typeof bookFilter)} aria-label="Workbook">
          <option value="all">Both workbooks</option>
          <option value="senior">Seniors (Secondary)</option>
          <option value="junior">Juniors (Primary)</option>
        </select>
        <select className="input sm:w-56" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="all">All profiles</option>
          <option value="unverified">Awaiting verification</option>
          <option value="verified">Verified</option>
        </select>
      </div>

      <ul className="space-y-3 md:hidden">
        {shown.map((r) => (
          <li key={r.uid} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <Link to={`/staff/student/${r.uid}`} className="min-w-0">
                <div className="truncate font-semibold">{r.studentName}</div>
                <div className="text-xs text-navy-700/70">ID {r.rollNumber} · {r.className} · {bookOf(r) === 'junior' ? 'Juniors' : 'Seniors'}{(dupRolls.get(r.rollNumber) ?? 0) > 1 ? ` · ${dupRolls.get(r.rollNumber)} profiles` : ''}</div>
              </Link>
              <VerifyButton s={r} />
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-lg bg-ivory-200 py-2"><b className="block text-base tabular">{r.stats?.attempts ?? 0}</b>Tests</div>
              <div className="rounded-lg bg-ivory-200 py-2"><b className="block text-base tabular">{r.passedLessons?.length ?? 0}</b>Passed</div>
              <div className="rounded-lg bg-ivory-200 py-2"><b className="block text-base tabular">{avgOf(r).toFixed(0)}%</b>Avg</div>
              <div className="rounded-lg bg-ivory-200 py-2"><b className="block text-base tabular">{r.stats?.best ?? 0}</b>Best</div>
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-navy-700/60">
              <span>{r.identityVerified ? '✓ Verified' : 'Practice profile'}</span><span>Active {tsText(r.lastActiveAt)}</span>
            </div>
          </li>
        ))}
        {!shown.length && <li className="card p-8 text-center text-sm text-navy-700/60">No students found.</li>}
      </ul>

      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-ivory-200 text-left text-[11px] uppercase tracking-wider text-navy-700/70">
            <tr><th className="px-4 py-3">Student ID</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Identity</th><th className="px-4 py-3">Attempts</th><th className="px-4 py-3">Passed</th><th className="px-4 py-3">Average</th><th className="px-4 py-3">Best</th><th className="px-4 py-3">Last active</th><th className="px-4 py-3" /></tr>
          </thead>
          <tbody className="divide-y divide-navy-900/5">
            {shown.map((r) => (
              <tr key={r.uid} className="hover:bg-ivory-200/50">
                <td className="px-4 py-3 font-semibold tabular">{r.rollNumber}{(dupRolls.get(r.rollNumber) ?? 0) > 1 && <span className="chip ml-1 bg-amber-100 text-amber-800">{dupRolls.get(r.rollNumber)} profiles</span>}</td>
                <td className="px-4 py-3"><Link to={`/staff/student/${r.uid}`} className="font-semibold hover:underline">{r.studentName}</Link></td>
                <td className="px-4 py-3">
                  {r.identityVerified ? <span className="chip bg-emerald-100 text-emerald-800"><ShieldCheck className="h-3 w-3" /> Verified</span>
                    : <span className="chip bg-ivory-300 text-navy-700"><ShieldAlert className="h-3 w-3" /> Practice</span>}
                  <span className={cn('chip ml-1', bookOf(r) === 'junior' ? 'bg-gold-100 text-gold-700' : 'bg-navy-100 text-navy-800')}>{bookOf(r) === 'junior' ? 'Juniors' : 'Seniors'}</span>
                </td>
                <td className="px-4 py-3 tabular">{r.stats?.attempts ?? 0}</td>
                <td className="px-4 py-3 tabular">{r.passedLessons?.length ?? 0}/{lessonTotal(r)}</td>
                <td className="px-4 py-3 tabular">{avgOf(r).toFixed(1)}%</td>
                <td className="px-4 py-3 tabular">{r.stats?.best ?? 0}</td>
                <td className="px-4 py-3 text-navy-700/70">{tsText(r.lastActiveAt)}</td>
                <td className="px-4 py-3 text-right"><VerifyButton s={r} /></td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={9} className="px-4 py-10 text-center text-navy-700/60">No students found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function VerifyButton({ s }: { s: StudentRow }) {
  const { staffUser: user } = useSession();
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      await updateDoc(doc(db, COL.students, s.uid), s.identityVerified
        ? { identityVerified: false, verifiedBy: null, verifiedByName: null, verifiedAt: null }
        : { identityVerified: true, verifiedBy: user?.uid ?? null, verifiedByName: user?.email ?? null, verifiedAt: serverTimestamp() });
    } finally {
      setBusy(false);
    }
  };
  return (
    <button onClick={toggle} disabled={busy} className={cn('btn btn-sm', s.identityVerified ? 'btn-ghost' : 'bg-emerald-600 text-white hover:bg-emerald-700')}>
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BadgeCheck className="h-3.5 w-3.5" />} {s.identityVerified ? 'Unverify' : 'Verify'}
    </button>
  );
}

function StudentDetail() {
  const { uid = '' } = useParams();
  const [s, setS] = useState<StudentRow | null | undefined>(undefined);
  const [cards, setCards] = useState<Scorecard[]>([]);
  const [note, setNote] = useState('');

  useEffect(() => onSnapshot(doc(db, COL.students, uid), (d) => {
    setS(d.exists() ? ({ uid: d.id, ...(d.data() as Omit<StudentRow, 'uid'>) }) : null);
    setNote((d.data()?.verificationNote as string) ?? '');
  }), [uid]);
  useEffect(() => onSnapshot(query(collection(db, COL.students, uid, 'scorecards'), orderBy('submittedAt', 'desc')),
    (snap) => setCards(snap.docs.map((d) => d.data() as Scorecard))), [uid]);

  if (s === undefined) return <Spinner />;
  if (!s) return <EmptyState title="Student not found" />;

  const byLesson = new Map<string, Scorecard[]>();
  cards.forEach((c) => byLesson.set(c.lessonId, [...(byLesson.get(c.lessonId) ?? []), c]));

  return (
    <div>
      <Link to="/staff" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700"><ArrowLeft className="h-4 w-4" /> All students</Link>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-4xl font-bold">{s.studentName}</h1>
          <p className="text-sm text-navy-700/70">Student ID {s.rollNumber} · {s.className} · Joined {tsText(s.createdAt)} · Last active {tsText(s.lastActiveAt)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {s.identityVerified ? <span className="chip bg-emerald-100 text-emerald-800"><ShieldCheck className="h-3 w-3" /> Verified{s.verifiedByName ? ` by ${s.verifiedByName}` : ''}</span>
              : <span className="chip bg-ivory-300 text-navy-700"><ShieldAlert className="h-3 w-3" /> Practice profile</span>}
            <span className="chip bg-navy-100 text-navy-800">Matched AMS record · {s.className}</span>
          </div>
          <div className="mt-4 flex max-w-md gap-2">
            <input className="input py-2 text-sm" placeholder="Verification note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
            <button className="btn-ghost btn-sm" onClick={() => updateDoc(doc(db, COL.students, uid), { verificationNote: note })}>Save</button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-ivory-200 p-3"><div className="text-2xl font-bold">{s.stats?.attempts ?? 0}</div><div className="text-[10px] uppercase text-navy-700/60">Attempts</div></div>
          <div className="rounded-xl bg-ivory-200 p-3"><div className="text-2xl font-bold">{avgOf(s).toFixed(0)}%</div><div className="text-[10px] uppercase text-navy-700/60">Average</div></div>
          <div className="rounded-xl bg-ivory-200 p-3"><div className="text-2xl font-bold">{s.passedLessons?.length ?? 0}</div><div className="text-[10px] uppercase text-navy-700/60">Passed</div></div>
          <div className="col-span-3"><VerifyButton s={s} /></div>
        </div>
      </motion.div>

      <h2 className="mb-3 mt-8 text-3xl font-bold">Examination attempts</h2>
      {cards.length === 0 ? <EmptyState title="No attempts yet" /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-ivory-200 text-left text-[11px] uppercase tracking-wider text-navy-700/70">
              <tr><th className="px-4 py-3">Lesson</th><th className="px-4 py-3">Attempt</th><th className="px-4 py-3">Marks</th><th className="px-4 py-3">Grade</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Submitted</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-navy-900/5">
              {cards.map((c) => (
                <tr key={c.attemptId}>
                  <td className="px-4 py-3 font-semibold">L{c.lessonNumber}. {c.lessonTitle}</td>
                  <td className="px-4 py-3">#{c.attemptNumber}</td>
                  <td className="px-4 py-3 font-semibold tabular">{c.obtained}/{c.maxMarks} ({c.percentage}%)</td>
                  <td className="px-4 py-3 font-bold">{c.grade}</td>
                  <td className="px-4 py-3"><span className={`chip ${c.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{c.passed ? 'Pass' : 'Revise'}</span></td>
                  <td className="px-4 py-3 text-navy-700/70">{formatDateTime(c.submittedAt)}</td>
                  <td className="px-4 py-3 text-right"><Link className="btn-ghost btn-sm" to={`/staff/student/${uid}/attempt/${c.attemptId}`}>Review</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AttemptView() {
  const { uid = '', attemptId = '' } = useParams();
  const [card, setCard] = useState<Scorecard | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => { getDoc(doc(db, COL.students, uid, 'scorecards', attemptId)).then((d) => setCard(d.exists() ? (d.data() as Scorecard) : null)); }, [uid, attemptId]);
  if (card === undefined) return <Spinner />;
  if (!card) return <EmptyState title="Attempt not found" />;
  return (
    <div>
      <Link to={`/staff/student/${uid}`} className="no-print mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700"><ArrowLeft className="h-4 w-4" /> Back to student</Link>
      <ScorecardView card={card} staff pdfBusy={busy} onPdf={async () => { setBusy(true); try { await downloadScorecardPdf(card); } finally { setBusy(false); } }} />
      <div className="mx-auto mt-10 max-w-4xl"><h2 className="mb-4 text-3xl font-bold">Answers</h2><AnswerReview card={card} /></div>
    </div>
  );
}

function AdminPanel({ role }: { role: StaffRole }) {
  const [durations, setDurations] = useState<Record<BookId, number>>({ senior: 30, junior: 20 });
  const [passPercent, setPassPercent] = useState(DEFAULT_PASS_PERCENT);
  const [classes, setClasses] = useState<string[]>(['Secondary', 'Primary']);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    getDoc(doc(db, COL.settings, 'exam')).then((d) => {
      if (!d.exists()) return;
      const du = (d.get('durations') ?? {}) as Partial<Record<BookId, number>>;
      setDurations({ senior: Number(du.senior ?? d.get('durationMinutes')) || 30, junior: Number(du.junior) || 20 });
      setPassPercent(Number(d.get('passPercent')) || DEFAULT_PASS_PERCENT);
      const c = d.get('allowedClasses');
      if (Array.isArray(c) && c.length) setClasses(c.map(String));
    });
  }, []);

  const toggleClass = (c: string) => setClasses((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

  const saveSettings = async () => {
    if (!classes.length) return setSaved('Choose at least one class.');
    const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));
    const du = { senior: clamp(durations.senior, 5, 180), junior: clamp(durations.junior, 5, 180) };
    const pp = clamp(passPercent, 10, 100);
    await setDoc(doc(db, COL.settings, 'exam'), { durations: du, passPercent: pp, allowedClasses: classes, updatedAt: serverTimestamp() });
    setDurations(du); setPassPercent(pp); setSaved('Saved. New sign-ins and attempts use these settings.');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card p-6">
        <h2 className="text-3xl font-bold">Examination settings</h2>
        <p className="text-sm text-navy-700/70">Seniors: {BOOKS.senior.title} (25-question tests). Juniors: {BOOKS.junior.title} (15-question tests).</p>
        <div className="mt-5 grid grid-cols-2 gap-4">
          <div><label className="label">Seniors timer (min)</label><input type="number" className="input" min={5} max={180} value={durations.senior} onChange={(e) => setDurations({ ...durations, senior: Number(e.target.value) })} /></div>
          <div><label className="label">Juniors timer (min)</label><input type="number" className="input" min={5} max={180} value={durations.junior} onChange={(e) => setDurations({ ...durations, junior: Number(e.target.value) })} /></div>
          <div className="col-span-2"><label className="label">Pass mark (% of the paper)</label><input type="number" className="input" min={10} max={100} value={passPercent} onChange={(e) => setPassPercent(Number(e.target.value))} />
            <p className="mt-1 text-xs text-navy-700/60">60% = 15 of 25 for Seniors, 9 of 15 for Juniors.</p></div>
        </div>
        <label className="label mt-6">Classes allowed to use this website</label>
        <div className="flex flex-wrap gap-2">
          {AMS_CLASSES.map((c) => (
            <button key={c} onClick={() => toggleClass(c)} className={cn('btn btn-sm', classes.includes(c) ? 'bg-navy-900 text-ivory' : 'btn-ghost')}>
              {classes.includes(c) && <BadgeCheck className="h-3.5 w-3.5" />} {c}
            </button>
          ))}
        </div>
        <button className="btn-navy mt-6" onClick={saveSettings}>Save settings</button>
        {saved && <p className="mt-3 text-sm text-emerald-700">{saved}</p>}
      </section>

      <section className="card p-6">
        <h2 className="text-3xl font-bold">How students sign in</h2>
        <ul className="mt-4 space-y-3 text-sm text-navy-800/85">
          <li>• Students type their <b>name</b> and <b>Student ID</b> exactly as registered in The Bethel AMS.</li>
          <li>• The server checks the AMS <code>students</code> register. Only <b>{classes.join(' / ')}</b> students can enter.</li>
          <li>• <b>Secondary</b> students see only the <b>Seniors</b> workbook; <b>Primary</b> students see only the <b>Juniors</b> workbook. Lessons, tasks, mock tests and scorecards are kept separate.</li>
          <li>• Students do not sign in to Firebase, so they can never read AMS data. Add or correct students in The Bethel AMS.</li>
          <li>• Every sign-in opens a new private practice profile. Use <b>Verify</b> on the Students page to confirm results you have checked.</li>
          <li>• Teachers approved in The Bethel AMS can use the teacher dashboard with the same email and password. Signed in as <b className="capitalize">{role}</b>.</li>
        </ul>
      </section>
    </div>
  );
}
