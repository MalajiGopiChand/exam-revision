import { Link } from 'react-router-dom';
import { motion, useInView, animate } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Circle, BookOpen } from 'lucide-react';
import type { LessonSummary } from '../../shared/types';
import type { LessonProgress } from '../lib/studentData';
import { LessonArt } from './Illustrations';
import { cn } from '../lib/format';

export function CountUp({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [inView, value]);
  return <span ref={ref} className="tabular">{shown.toFixed(decimals)}{suffix}</span>;
}

export function StatCard({ label, value, icon, accent = false, children }: { label: string; value: ReactNode; icon: ReactNode; accent?: boolean; children?: ReactNode }) {
  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
      className={cn('card relative overflow-hidden p-5', accent && 'bg-navy-900 text-ivory ring-0')}>
      <div className={cn('mb-3 grid h-10 w-10 place-items-center rounded-xl', accent ? 'bg-gold-400/20 text-gold-300' : 'bg-gold-100 text-gold-700')}>{icon}</div>
      <div className="text-3xl font-bold">{value}</div>
      <div className={cn('mt-1 text-xs font-semibold uppercase tracking-[.14em]', accent ? 'text-ivory/60' : 'text-navy-700/60')}>{label}</div>
      {children}
    </motion.div>
  );
}

export function statusOf(p?: LessonProgress): 'passed' | 'attempted' | 'read' | 'new' {
  if (p?.passed) return 'passed';
  if (p?.attempts) return 'attempted';
  if (p?.readingCompleted) return 'read';
  return 'new';
}

const STATUS = {
  passed: { label: 'Passed', cls: 'bg-emerald-100 text-emerald-800' },
  attempted: { label: 'Revise', cls: 'bg-amber-100 text-amber-800' },
  read: { label: 'Read', cls: 'bg-navy-100 text-navy-800' },
  new: { label: 'Not started', cls: 'bg-ivory-300 text-navy-700' },
};

export function LessonCard({ lesson, progress, index }: { lesson: LessonSummary; progress?: LessonProgress; index: number }) {
  const s = statusOf(progress);
  return (
    <motion.div layout variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }} whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
      <Link to={`/lessons/${lesson.id}`} className="card group flex h-full flex-col overflow-hidden hover:shadow-lift">
        <div className="relative h-28 overflow-hidden">
          <LessonArt kind={lesson.kind} seed={index} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
          <span className="absolute left-3 top-3 rounded-lg bg-ivory/95 px-2 py-1 text-[11px] font-bold tabular text-navy-900">Lesson {lesson.number}</span>
          <span className={cn('chip absolute right-3 top-3', STATUS[s].cls)}>
            {s === 'passed' ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />} {STATUS[s].label}
          </span>
        </div>
        <div className="flex flex-1 flex-col p-4">
          {lesson.theme && <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-gold-700">{lesson.theme}</div>}
          <h3 className="mt-1 text-xl font-bold leading-snug">{lesson.title}</h3>
          <p className="mt-1.5 line-clamp-2 text-sm text-navy-800/70">{lesson.summary}</p>
          <div className="mt-auto flex items-center justify-between pt-4 text-xs text-navy-700/70">
            <span className="flex items-center gap-1.5"><BookOpen className="h-3.5 w-3.5" /> {lesson.bibleReadings[0] ?? 'Lesson'}</span>
            {progress?.bestScore !== undefined && <span className="font-semibold tabular text-navy-900">Best {progress.bestScore}/25</span>}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export function ProgressRing({ value, size = 120, stroke = 10, label }: { value: number; size?: number; stroke?: number; label?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeOpacity=".12" strokeWidth={stroke} fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} stroke="url(#ringGold)" strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.min(1, value / 100)) }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }} />
        <defs>
          <linearGradient id="ringGold" x1="0" x2="1"><stop offset="0%" stopColor="#e9cf8f" /><stop offset="100%" stopColor="#b8892c" /></linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{label}</div>
    </div>
  );
}
