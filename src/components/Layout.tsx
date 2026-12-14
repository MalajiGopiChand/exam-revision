import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, History, LayoutDashboard, LogOut, Menu, Repeat2, X } from 'lucide-react';
import { useSession } from '../lib/session';
import { cn } from '../lib/format';
import { Cross } from './Illustrations';

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-navy-950 shadow-gold">
        <Cross className="h-5 w-5" />
      </span>
      <span className="leading-none">
        <span className={cn('block font-display text-lg font-bold tracking-wide', light ? 'text-ivory' : 'text-navy-900')}>Bethel Bible Academy</span>
        <span className={cn('block text-[10px] font-semibold uppercase tracking-[.2em]', light ? 'text-gold-300' : 'text-gold-700')}>Senior Sunday School</span>
      </span>
    </Link>
  );
}

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/lessons', label: 'Lessons', icon: BookOpen },
  { to: '/history', label: 'Scorecards', icon: History },
];

export function StudentLayout({ children }: { children: ReactNode }) {
  const { student, switchStudent, offline, refresh } = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const doSwitch = async () => {
    await switchStudent();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 border-b border-navy-900/5 bg-ivory/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Brand />
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to}
                className={({ isActive }) => cn('flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-navy-900 text-ivory' : 'text-navy-800 hover:bg-navy-900/5')}>
                <Icon className="h-4 w-4" /> {label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            {student && (
              <div className="text-right leading-tight">
                <div className="text-sm font-semibold">{student.studentName}</div>
                <div className="text-[11px] text-navy-700/70">Roll {student.rollNumber}</div>
              </div>
            )}
            <button className="btn-ghost btn-sm" onClick={() => setConfirming(true)}>
              <Repeat2 className="h-4 w-4" /> Switch Student
            </button>
          </div>
          <button className="rounded-lg p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        <AnimatePresence>
          {open && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-navy-900/5 md:hidden">
              <div className="space-y-1 px-4 py-3">
                {student && <div className="pb-2 text-sm"><b>{student.studentName}</b> · Roll {student.rollNumber}</div>}
                {NAV.map(({ to, label, icon: Icon }) => (
                  <NavLink key={to} to={to} onClick={() => setOpen(false)}
                    className={({ isActive }) => cn('flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium', isActive ? 'bg-navy-900 text-ivory' : 'hover:bg-navy-900/5')}>
                    <Icon className="h-4 w-4" /> {label}
                  </NavLink>
                ))}
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-navy-900/5" onClick={() => { setOpen(false); setConfirming(true); }}>
                  <Repeat2 className="h-4 w-4" /> Switch Student
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {offline && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
          Can't reach the server right now — showing your last saved progress.{' '}
          <button className="font-semibold underline" onClick={() => refresh()}>Try again</button>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-6 sm:pt-10">{children}</main>

      <footer className="no-print border-t border-navy-900/5 py-8 text-center text-xs text-navy-700/60">
        The Bethel Church – Vijayawada · Bethel Bible Academy
      </footer>

      <Modal open={confirming} onClose={() => setConfirming(false)}>
        <h3 className="text-2xl font-bold">Switch student?</h3>
        <p className="mt-2 text-sm text-navy-800/80">
          This signs <b>{student?.studentName}</b> out of this device. Their saved scorecards stay with the teachers,
          but they will not be able to reopen this practice profile on this browser. Use this on shared devices only.
        </p>
        <div className="mt-6 flex justify-end gap-2">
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
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/50 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" className="card w-full max-w-md p-6"
            initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.97, opacity: 0 }}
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
      <h1 className="text-4xl font-bold sm:text-5xl">{title}</h1>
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
