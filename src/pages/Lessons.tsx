import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CalendarDays, LayoutGrid, Search } from 'lucide-react';
import { catalog } from '../lib/content';
import { useLessonProgress } from '../lib/studentData';
import { LessonCard, statusOf } from '../components/Cards';
import { EmptyState, PageTitle } from '../components/Layout';
import { cn } from '../lib/format';

type Filter = 'all' | 'new' | 'revise' | 'passed';

export default function Lessons() {
  const { progress } = useLessonProgress();
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<'cards' | 'schedule'>('cards');

  const themes = useMemo(() => [...new Set(catalog.lessons.map((l) => l.theme).filter(Boolean))] as string[], []);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return catalog.lessons.filter((l) => {
      if (theme && l.theme !== theme) return false;
      const s = statusOf(progress[l.id]);
      if (filter === 'passed' && s !== 'passed') return false;
      if (filter === 'revise' && s !== 'attempted') return false;
      if (filter === 'new' && (s === 'passed' || s === 'attempted')) return false;
      if (!needle) return true;
      return [l.title, l.summary, l.theme, ...l.bibleReadings, String(l.number)].join(' ').toLowerCase().includes(needle);
    });
  }, [q, theme, filter, progress]);

  return (
    <div>
      <PageTitle eyebrow="Senior Sunday School" title="Lessons">
        Read each lesson carefully, then take its 25-mark mock test. You can retake a test as many times as you like.
      </PageTitle>

      <div className="mb-5 flex flex-col gap-2.5 sm:gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-700/50" />
          <input className="input pl-10" placeholder="Search lessons, Bible books, people…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {themes.length > 1 && (
          <select className="input lg:w-56" value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Filter by theme">
            <option value="">All themes</option>
            {themes.map((t) => <option key={t}>{t}</option>)}
          </select>
        )}
        <div className="flex gap-2">
        <div className="flex flex-1 gap-1 rounded-xl bg-white p-1 ring-1 ring-navy-900/10 lg:flex-none">
          {(['all', 'new', 'revise', 'passed'] as Filter[]).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={cn('flex-1 rounded-lg px-2 py-2 text-xs font-semibold capitalize transition-colors sm:px-3 lg:flex-none', filter === f ? 'bg-navy-900 text-ivory' : 'text-navy-800 hover:bg-navy-900/5')}>
              {f}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 gap-1 rounded-xl bg-white p-1 ring-1 ring-navy-900/10">
          <button onClick={() => setView('cards')} aria-label="Card view" className={cn('rounded-lg p-2', view === 'cards' ? 'bg-gold-100 text-gold-700' : 'text-navy-700')}><LayoutGrid className="h-4 w-4" /></button>
          <button onClick={() => setView('schedule')} aria-label="Schedule view" className={cn('rounded-lg p-2', view === 'schedule' ? 'bg-gold-100 text-gold-700' : 'text-navy-700')}><CalendarDays className="h-4 w-4" /></button>
        </div>
        </div>
      </div>

      {view === 'cards' ? (
        shown.length ? (
          <motion.div layout initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.035 } } }}
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>
              {shown.map((l) => <LessonCard key={l.id} lesson={l} index={l.number} progress={progress[l.id]} />)}
            </AnimatePresence>
          </motion.div>
        ) : (
          <EmptyState title="No lessons match">Try a different search or filter.</EmptyState>
        )
      ) : (
        <div className="card overflow-hidden">
          <div className="border-b border-navy-900/5 px-5 py-4">
            <h2 className="text-2xl font-bold">Curriculum schedule</h2>
            <p className="text-sm text-navy-700/70">All {catalog.schedule.length} scheduled entries for the year</p>
          </div>
          <ol className="divide-y divide-navy-900/5">
            {catalog.schedule.map((s) => {
              const p = s.lessonId ? progress[s.lessonId] : undefined;
              const row = (
                <div className="flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5">
                  <span className="w-8 shrink-0 text-center font-display text-2xl font-bold tabular text-gold-700 sm:w-10">{s.week}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold leading-snug">{s.title}</div>
                    <div className="text-xs text-navy-700/60">{s.date ?? ''}{s.note ? ` · ${s.note}` : ''}</div>
                  </div>
                  <span className={cn('chip', s.type === 'lesson' ? 'bg-navy-100 text-navy-800' : s.type === 'review' ? 'bg-emerald-100 text-emerald-800' : 'bg-gold-100 text-gold-700')}>{s.type === 'programme' ? 'Activity' : s.type === 'review' ? 'Exam' : 'Lesson'}</span>
                  {p?.passed && <span className="chip hidden bg-emerald-100 text-emerald-800 sm:inline-flex">Passed</span>}
                </div>
              );
              return <li key={s.week}>{s.lessonId ? <Link to={`/lessons/${s.lessonId}`} className="block hover:bg-ivory-200">{row}</Link> : row}</li>;
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
