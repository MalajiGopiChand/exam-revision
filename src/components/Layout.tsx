import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, History, LayoutDashboard, LogOut, Repeat2 } from 'lucide-react';
import { useSession } from '../lib/session';
import { LangToggle, useI18n, useT } from '../lib/i18n';
import { BOOKS } from '../../shared/books';
import { cn } from '../lib/format';
import { Cross } from './Illustrations';

export function Brand({ light = false }: { light?: boolean }) {
  const { student } = useSession();
  const { tr } = useI18n();
  const book = student ? BOOKS[student.book] : null;
  const sub = book ? tr(`${book.id === 'senior' ? 'Seniors' : 'Juniors'} · ${book.grades.replace('Classes ', '')}`, `${book.id === 'senior' ? 'సీనియర్స్' : 'జూనియర్స్'} · ${book.gradesTe}`) : tr('Sunday School', 'సండే స్కూల్');
  return (
    <Link to="/" className="flex min-w-0 items-center gap-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-navy-950 shadow-gold">
        <Cross className="h-5 w-5" />
      </span>
      <span className="min-w-0 leading-none">
        <span className={cn('block truncate font-display text-[17px] font-bold tracking-wide sm:text-lg', light ? 'text-ivory' : 'text-navy-900')}>Bethel Bible Academy</span>
        <span className={cn('block truncate text-[9px] font-semibold uppercase tracking-[.16em] sm:text-[10px]', light ? 'text-gold-300' : 'text-gold-700')}>{sub}</span>
      </span>
    </Link>
  );
}

const NAV = [
  { to: '/dashboard', label: 'dashboard', short: 'home', icon: LayoutDashboard },
  { to: '/lessons', label: 'lessons', short: 'lessons', icon: BookOpen },
  { to: '/history', label: 'scorecards', short: 'results', icon: History },
] as const;

export function StudentLayout({ children }: { children: ReactNode }) {
  const { student, switchStudent, offline, refresh } = useSession();
  const t = useT();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  const doSwitch = async () => {
    await switchStudent();
    navigate('/', { replace: true });
  };
  const initials = (student?.studentName ?? '?').split(' ').filter((w) => w.replace(/\./g, '').length > 1).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 border-b border-navy-900/5 bg-ivory/90 pt-[env(safe-area-inset-top)] backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 md:h-16">
          <Brand />
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to}
                className={({ isActive }) => cn('flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-navy-900 text-ivory' : 'text-navy-800 hover:bg-navy-900/5')}>
                <Icon className="h-4 w-4" /> {t(label)}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <LangToggle />
            {student && (
              <div className="text-right leading-tight">
                <div className="text-sm font-semibold">{student.studentName}</div>
                <div className="text-[11px] text-navy-700/70">{t('studentId')} {student.rollNumber}</div>
              </div>
            )}
            <button className="btn-ghost btn-sm" onClick={() => setConfirming(true)}>
              <Repeat2 className="h-4 w-4" /> {t('switchStudent')}
            </button>
          </div>
          {student && (
            <div className="flex shrink-0 items-center gap-2 md:hidden" title={student.studentName}>
              <LangToggle />
              <span className="grid h-9 w-9 place-items-center rounded-full bg-navy-900 text-xs font-bold text-gold-300">{initials}</span>
            </div>
          )}
        </div>
      </header>

      {offline && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
          Can't reach the server right now — showing your last saved progress.{' '}
          <button className="font-semibold underline" onClick={() => refresh()}>Try again</button>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:pt-8 md:pb-20">{children}</main>

      <footer className="no-print hidden border-t border-navy-900/5 py-8 text-center text-xs text-navy-700/60 md:block">
        The Bethel Church – Vijayawada · Bethel Bible Academy
      </footer>

      {/* Mobile bottom tab bar */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-navy-900/10 bg-ivory/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden" aria-label="Main">
        <div className="grid grid-cols-4">
          {NAV.map(({ to, short, icon: Icon }) => (
            <NavLink key={to} to={to}
              className={({ isActive }) => cn('relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors', isActive ? 'text-navy-900' : 'text-navy-700/55')}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="tab-pill" className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-gold-500" />}
                  <Icon className={cn('h-5 w-5', isActive && 'text-gold-600')} />
                  {t(short)}
                </>
              )}
            </NavLink>
          ))}
          <button onClick={() => setConfirming(true)} className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-navy-700/55">
            <Repeat2 className="h-5 w-5" /> {t('switch')}
          </button>
        </div>
      </nav>

      <Modal open={confirming} onClose={() => setConfirming(false)}>
        <h3 className="text-2xl font-bold">Switch student?</h3>
        <p className="mt-2 text-sm text-navy-800/80">
          This signs <b>{student?.studentName}</b> out of this device. Their saved scorecards stay with the teachers.
          Use this on shared devices only.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="btn-ghost" onClick={() => setConfirming(false)}>Cancel</button>
          <button className="btn-navy" onClick={doSwitch}><LogOut className="h-4 w-4" /> Sign out & switch</button>
        </div>
      </Modal>
    </div>
  );
}

export function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/50 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" className="card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-b-none p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-2xl sm:pb-6"
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }} onClick={(e) => e.stopPropagation()}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-8">
      {eyebrow && <div className="mb-2 text-xs font-semibold uppercase tracking-[.2em] text-gold-700">{eyebrow}</div>}
      <h1 className="text-[2.1rem] font-bold leading-tight sm:text-5xl">{title}</h1>
      {children && <div className="mt-3 max-w-2xl text-navy-800/75">{children}</div>}
    </motion.div>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <div className="flex flex-col items-center gap-3 text-sm text-navy-700/70">
        <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-gold-300 border-t-navy-900" />
        {label}
      </div>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card grid place-items-center px-6 py-14 text-center">
      <Cross className="mb-3 h-8 w-8 text-gold-500" />
      <h3 className="text-2xl font-bold">{title}</h3>
      {children && <div className="mt-2 max-w-md text-sm text-navy-800/70">{children}</div>}
    </div>
  );
}
