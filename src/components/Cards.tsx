import { Link } from 'react-router-dom';
import { motion, animate } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { CheckCircle2, Circle, BookOpen } from 'lucide-react';
import type { LessonSummary } from '../../shared/types';
import type { LessonProgress } from '../lib/studentData';
import { LessonArt } from './Illustrations';
import { cn } from '../lib/format';
import { useI18n, useT } from '../lib/i18n';

export function CountUp({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const controls = animate(0, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: setShown });
    return () => controls.stop();
  }, [value]);
  return <span className="tabular">{shown.toFixed(decimals)}{suffix}</span>;
}

export function StatCard({ label, value, icon, accent = false, className, children }: { label: string; value: ReactNode; icon: ReactNode; accent?: boolean; className?: string; children?: ReactNode }) {
  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
      className={cn('card relative overflow-hidden p-4 sm:p-5', accent && 'bg-navy-900 text-ivory ring-0', className)}>
      <div className={cn('mb-2 grid h-9 w-9 place-items-center rounded-xl sm:mb-3 sm:h-10 sm:w-10', accent ? 'bg-gold-400/20 text-gold-300' : 'bg-gold-100 text-gold-700')}>{icon}</div>
      <div className="text-2xl font-bold sm:text-3xl">{value}</div>
      <div className={cn('mt-1 text-[10px] font-semibold uppercase leading-snug tracking-[.12em] sm:text-xs', accent ? 'text-ivory/60' : 'text-navy-700/60')}>{label}</div>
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
  passed: { cls: 'bg-emerald-100 text-emerald-800' },
  attempted: { cls: 'bg-amber-100 text-amber-800' },
  read: { cls: 'bg-navy-100 text-navy-800' },
  new: { cls: 'bg-ivory-300 text-navy-700' },
};

export function LessonCard({ lesson, progress, index }: { lesson: LessonSummary; progress?: LessonProgress; index: number }) {
  const s = statusOf(progress);
  const { tr } = useI18n();
  const t = useT();
  const label = { passed: t('passed'), attempted: t('revise'), read: t('read'), new: t('notStarted') }[s];
  return (
    <motion.div layout variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0 } }} whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 26 }}>
      <Link to={`/lessons/${lesson.id}`} className="card group flex h-full flex-col overflow-hidden hover:shadow-lift">
        <div className="relative h-28 overflow-hidden">
          <LessonArt kind={lesson.kind} seed={index} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
          <span className="absolute left-3 top-3 rounded-lg bg-ivory/95 px-2 py-1 text-[11px] font-bold tabular text-navy-900">{t('lesson')} {lesson.number}</span>
          <span className={cn('chip absolute right-3 top-3', STATUS[s].cls)}>
            {s === 'passed' ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />} {label}
          </span>
        </div>
        <div className="flex flex-1 flex-col p-4">
          {lesson.theme && <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-gold-700">{lesson.theme}</div>}
          <h3 className="mt-1 text-xl font-bold leading-snug">{tr(lesson.title, lesson.titleTe)}</h3>
          <p className="mt-1.5 line-clamp-2 text-sm text-navy-800/70">{tr(lesson.summary, lesson.summaryTe)}</p>
          <div className="mt-auto flex items-center justify-between pt-4 text-xs text-navy-700/70">
            <span className="flex min-w-0 items-center gap-1.5 truncate"><BookOpen className="h-3.5 w-3.5 shrink-0" /> {lesson.bibleReadings[0] ?? `${lesson.questionCount} ${t('questions')}`}</span>
            {progress?.bestScore !== undefined && <span className="shrink-0 font-semibold tabular text-navy-900">{t('best')} {progress.bestScore}/{lesson.questionCount}</span>}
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
