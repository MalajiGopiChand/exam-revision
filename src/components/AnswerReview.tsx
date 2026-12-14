import { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, CheckCircle2, FileText, MinusCircle, XCircle } from 'lucide-react';
import { CATEGORY_LABELS, type Scorecard } from '../../shared/types';
import { cn } from '../lib/format';

type F = 'all' | 'correct' | 'incorrect' | 'unanswered';

export function AnswerReview({ card }: { card: Scorecard }) {
  const [f, setF] = useState<F>('all');
  const list = card.results.map((r, i) => ({ ...r, n: i + 1 })).filter((r) => f === 'all' || r.status === f);
  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-1 rounded-xl bg-white p-1 ring-1 ring-navy-900/10 sm:w-fit">
        {(['all', 'correct', 'incorrect', 'unanswered'] as F[]).map((x) => (
          <button key={x} onClick={() => setF(x)} className={cn('rounded-lg px-3 py-2 text-xs font-semibold capitalize', f === x ? 'bg-navy-900 text-ivory' : 'hover:bg-navy-900/5')}>
            {x} {x !== 'all' && `(${card.results.filter((r) => r.status === x).length})`}
          </button>
        ))}
      </div>
      <motion.ol initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.03 } } }} className="space-y-3">
        {list.map((r) => (
          <motion.li key={r.questionId} variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
            className={cn('card border-l-4 p-5', r.status === 'correct' ? 'border-l-emerald-500' : r.status === 'incorrect' ? 'border-l-red-500' : 'border-l-navy-900/20')}>
            <div className="flex items-start gap-3">
              {r.status === 'correct' ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : r.status === 'incorrect' ? <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /> : <MinusCircle className="mt-0.5 h-5 w-5 shrink-0 text-navy-700/40" />}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-[.14em] text-navy-700/60">Q{r.n} · {CATEGORY_LABELS[r.category]}</div>
                <p className="mt-1 font-medium">{r.prompt}</p>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div className="rounded-lg bg-ivory-200 px-3 py-2"><span className="text-navy-700/60">Your answer: </span><b className={r.status === 'incorrect' ? 'text-red-700' : ''}>{r.given ?? 'Not answered'}</b></div>
                  <div className="rounded-lg bg-emerald-50 px-3 py-2"><span className="text-emerald-800/70">Correct answer: </span><b className="text-emerald-800">{r.correctAnswer}</b></div>
                </div>
                <p className="mt-3 text-sm text-navy-800/80">{r.explanation}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {r.reference && <span className="chip bg-navy-100 text-navy-800"><BookOpen className="h-3 w-3" /> {r.reference}</span>}
                  {r.page !== undefined && <span className="chip bg-gold-100 text-gold-700"><FileText className="h-3 w-3" /> Workbook p. {r.page}</span>}
                </div>
              </div>
            </div>
          </motion.li>
        ))}
      </motion.ol>
    </div>
  );
}
