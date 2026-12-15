import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useScorecards } from '../lib/studentData';
import { useI18n } from '../lib/i18n';
import { EmptyState, PageTitle, Spinner } from '../components/Layout';
import { formatDateTime, formatDuration } from '../lib/format';

export default function HistoryPage() {
  const { cards, loading } = useScorecards();
  const { tr } = useI18n();
  if (loading) return <Spinner />;
  return (
    <div>
      <PageTitle eyebrow={tr('Your results', 'మీ ఫలితాలు')} title={tr('Scorecard history', 'స్కోర్‌కార్డుల చరిత్ర')}>{tr('Every attempt is saved separately. Open any scorecard to review your answers.', 'ప్రతి ప్రయత్నం విడిగా సేవ్ అవుతుంది. జవాబులు చూడటానికి స్కోర్‌కార్డ్ తెరవండి.')}</PageTitle>
      {cards.length === 0 ? (
        <EmptyState title={tr('No scorecards yet', 'ఇంకా స్కోర్‌కార్డులు లేవు')}><Link to="/lessons" className="underline">{tr('Choose a lesson', 'ఒక పాఠం ఎంచుకుని')}</Link> {tr('and take your first mock test.', 'మొదటి మాక్ టెస్ట్ రాయండి.')}</EmptyState>
      ) : (
        <>
        <ul className="space-y-3 sm:hidden">
          {cards.map((c, i) => (
            <motion.li key={c.attemptId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              <Link to={`/scorecard/${c.attemptId}`} className="card flex items-center gap-4 p-4 active:scale-[.99]">
                <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl font-display text-2xl font-bold ${c.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{c.grade}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">L{c.lessonNumber}. {tr(c.lessonTitle, c.lessonTitleTe)}</div>
                  <div className="text-sm font-semibold tabular">{c.obtained}/{c.maxMarks} <span className="font-normal text-navy-700/60">· {c.percentage}% · #{c.attemptNumber}</span></div>
                  <div className="text-xs text-navy-700/60">{formatDateTime(c.submittedAt)} · {formatDuration(c.timeTakenSeconds)}</div>
                </div>
              </Link>
            </motion.li>
          ))}
        </ul>
        <div className="card hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-ivory-200 text-left text-[11px] uppercase tracking-wider text-navy-700/70">
              <tr><th className="px-4 py-3">Lesson</th><th className="px-4 py-3">Attempt</th><th className="px-4 py-3">Marks</th><th className="px-4 py-3">Grade</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-900/5">
              {cards.map((c, i) => (
                <motion.tr key={c.attemptId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }} className="hover:bg-ivory-200/60">
                  <td className="px-4 py-3"><Link to={`/scorecard/${c.attemptId}`} className="font-semibold hover:underline">L{c.lessonNumber}. {tr(c.lessonTitle, c.lessonTitleTe)}</Link></td>
                  <td className="px-4 py-3 tabular">#{c.attemptNumber}</td>
                  <td className="px-4 py-3 font-semibold tabular">{c.obtained}/{c.maxMarks} <span className="font-normal text-navy-700/60">({c.percentage}%)</span></td>
                  <td className="px-4 py-3 font-bold">{c.grade}</td>
                  <td className="px-4 py-3"><span className={`chip ${c.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{c.passed ? 'Pass' : 'Revise'}</span></td>
                  <td className="px-4 py-3 tabular">{formatDuration(c.timeTakenSeconds)}</td>
                  <td className="px-4 py-3 text-navy-700/70">{formatDateTime(c.submittedAt)}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}
