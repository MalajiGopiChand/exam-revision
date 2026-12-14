import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useSession } from '../lib/session';
import { useScorecards } from '../lib/studentData';
import { EmptyState, PageTitle, Spinner } from '../components/Layout';
import { formatDateTime, formatDuration } from '../lib/format';

export default function HistoryPage() {
  const { user } = useSession();
  const { cards, loading } = useScorecards(user?.uid);
  if (loading) return <Spinner />;
  return (
    <div>
      <PageTitle eyebrow="Your results" title="Scorecard history">Every attempt is saved separately. Open any scorecard to review your answers.</PageTitle>
      {cards.length === 0 ? (
        <EmptyState title="No scorecards yet"><Link to="/lessons" className="underline">Choose a lesson</Link> and take your first mock test.</EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-ivory-200 text-left text-[11px] uppercase tracking-wider text-navy-700/70">
              <tr><th className="px-4 py-3">Lesson</th><th className="px-4 py-3">Attempt</th><th className="px-4 py-3">Marks</th><th className="px-4 py-3">Grade</th><th className="px-4 py-3">Result</th><th className="px-4 py-3">Time</th><th className="px-4 py-3">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-navy-900/5">
              {cards.map((c, i) => (
                <motion.tr key={c.attemptId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }} className="hover:bg-ivory-200/60">
                  <td className="px-4 py-3"><Link to={`/scorecard/${c.attemptId}`} className="font-semibold hover:underline">L{c.lessonNumber}. {c.lessonTitle}</Link></td>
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
      )}
    </div>
  );
}
