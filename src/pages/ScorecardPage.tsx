import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Download, Eye, Loader2, Printer, RotateCcw } from 'lucide-react';
import { CATEGORY_LABELS, type Scorecard } from '../../shared/types';
import { useSession } from '../lib/session';
import { useScorecard } from '../lib/studentData';
import { nextLesson } from '../lib/content';
import { downloadScorecardPdf } from '../lib/pdf';
import { formatDateTime, formatDuration } from '../lib/format';
import { CountUp, ProgressRing } from '../components/Cards';
import { EmptyState, Spinner } from '../components/Layout';
import { Seal } from '../components/Illustrations';

export default function ScorecardPage() {
  const { attemptId } = useParams();
  const location = useLocation();
  const { user } = useSession();
  const passed = (location.state as { card?: Scorecard; fresh?: boolean } | null) ?? {};
  const { card: live, state } = useScorecard(user?.uid, attemptId);
  const card = live ?? (passed.card?.attemptId === attemptId ? passed.card : null);
  const [pdfBusy, setPdfBusy] = useState(false);

  if (!card) return state === 'missing' ? <EmptyState title="Scorecard not found"><Link className="underline" to="/history">See all scorecards</Link></EmptyState> : <Spinner />;
  return <ScorecardView card={card} celebrate={!!passed.fresh} pdfBusy={pdfBusy} onPdf={async () => { setPdfBusy(true); try { await downloadScorecardPdf(card); } finally { setPdfBusy(false); } }} />;
}

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 0.6, r: Math.random() * 360, c: ['#cfa03c', '#e9cf8f', '#1a3575', '#fbf8f1'][i % 4] })), []);
  const [show, setShow] = useState(true);
  useEffect(() => { const t = setTimeout(() => setShow(false), 3500); return () => clearTimeout(t); }, []);
  if (!show) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden no-print" aria-hidden="true">
      {bits.map((b) => (
        <motion.span key={b.i} className="absolute top-0 h-3 w-2 rounded-sm" style={{ left: `${b.x}%`, background: b.c }}
          initial={{ y: -20, rotate: b.r, opacity: 1 }} animate={{ y: '105vh', rotate: b.r + 540, opacity: [1, 1, 0] }}
          transition={{ duration: 2.6 + b.d, delay: b.d, ease: 'easeIn' }} />
      ))}
    </div>
  );
}

export function ScorecardView({ card, celebrate, onPdf, pdfBusy, staff = false }: { card: Scorecard; celebrate?: boolean; onPdf: () => void; pdfBusy: boolean; staff?: boolean }) {
  const next = nextLesson(card.lessonId);
  const rows: [string, string][] = [
    ['Student name', card.studentName], ['Roll number', card.rollNumber], ['Lesson', `${card.lessonNumber}. ${card.lessonTitle}`],
    ['Attempt number', String(card.attemptNumber)], ['Maximum marks', String(card.maxMarks)], ['Obtained marks', String(card.obtained)],
    ['Correct answers', String(card.correct)], ['Incorrect answers', String(card.incorrect)], ['Unanswered questions', String(card.unanswered)],
    ['Percentage', `${card.percentage}%`], ['Grade', card.grade], ['Result', card.passed ? 'Pass' : 'Revision required'],
    ['Time taken', formatDuration(card.timeTakenSeconds)], ['Examination date', formatDateTime(card.submittedAt)],
  ];

  return (
    <div className="mx-auto max-w-4xl">
      {celebrate && card.passed && <Confetti />}
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="print-card overflow-hidden rounded-3xl bg-white shadow-lift ring-1 ring-navy-900/5">
        <div className="relative overflow-hidden bg-navy-900 px-6 py-8 text-ivory sm:px-10">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold-500/25 blur-3xl" />
          <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
            <div className="text-center sm:text-left">
              <div className="text-xs font-semibold uppercase tracking-[.2em] text-gold-300">Individual scorecard</div>
              <h1 className="mt-1 text-3xl font-bold sm:text-4xl">Lesson {card.lessonNumber}: {card.lessonTitle}</h1>
              <p className="mt-1 text-sm text-ivory/70">{card.studentName} · Roll {card.rollNumber} · Attempt {card.attemptNumber}</p>
              <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.9, type: 'spring', stiffness: 260, damping: 14 }}
                className={`mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold ${card.passed ? 'bg-gold-400 text-navy-950' : 'bg-ivory/15 text-ivory'}`}>
                <Seal passed={card.passed} className="h-5 w-5" /> {card.passed ? 'PASSED' : 'REVISION REQUIRED'}
              </motion.div>
            </div>
            <ProgressRing value={card.percentage} size={170} stroke={13}
              label={<div><div className="font-display text-5xl font-bold"><CountUp value={card.obtained} /><span className="text-2xl text-ivory/50">/{card.maxMarks}</span></div><div className="text-xs font-semibold text-gold-300">Grade {card.grade} · <CountUp value={card.percentage} decimals={1} suffix="%" /></div></div>} />
          </div>
        </div>

        <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-2">
          <dl className="divide-y divide-navy-900/5 text-sm">
            {rows.map(([k, v], i) => (
              <motion.div key={k} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.03 }} className="flex justify-between gap-4 py-2">
                <dt className="text-navy-700/70">{k}</dt><dd className="text-right font-semibold tabular">{v}</dd>
              </motion.div>
            ))}
          </dl>
          <div>
            <h2 className="text-2xl font-bold">Category-wise marks</h2>
            <div className="mt-4 space-y-4">
              {card.categories.map((c, i) => (
                <div key={c.category}>
                  <div className="flex justify-between text-sm"><span className="font-medium">{CATEGORY_LABELS[c.category]}</span><span className="font-semibold tabular">{c.obtained}/{c.max}</span></div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ivory-300">
                    <motion.div className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600" initial={{ width: 0 }}
                      animate={{ width: `${(c.obtained / c.max) * 100}%` }} transition={{ delay: 0.5 + i * 0.1, duration: 0.8 }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-emerald-50 p-3"><div className="text-2xl font-bold text-emerald-700">{card.correct}</div><div className="text-[10px] font-semibold uppercase text-emerald-700/70">Correct</div></div>
              <div className="rounded-xl bg-red-50 p-3"><div className="text-2xl font-bold text-red-700">{card.incorrect}</div><div className="text-[10px] font-semibold uppercase text-red-700/70">Incorrect</div></div>
              <div className="rounded-xl bg-ivory-200 p-3"><div className="text-2xl font-bold text-navy-700">{card.unanswered}</div><div className="text-[10px] font-semibold uppercase text-navy-700/70">Unanswered</div></div>
            </div>
            {!card.identityVerified && <p className="mt-4 text-xs text-navy-700/60">Practice profile — your teacher will verify your identity.</p>}
          </div>
        </div>
      </motion.div>

      <div className="no-print mt-6 flex flex-wrap justify-center gap-2">
        <button className="btn-navy" onClick={onPdf} disabled={pdfBusy}>{pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download PDF</button>
        <button className="btn-ghost" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print Scorecard</button>
        {!staff && <>
          <Link className="btn-ghost" to={`/scorecard/${card.attemptId}/review`}><Eye className="h-4 w-4" /> View Answers</Link>
          <Link className="btn-ghost" to={`/lessons/${card.lessonId}/test`}><RotateCcw className="h-4 w-4" /> Retake Test</Link>
          {next && <Link className="btn-gold" to={`/lessons/${next.id}`}>Next Lesson <ArrowRight className="h-4 w-4" /></Link>}
        </>}
      </div>
    </div>
  );
}
