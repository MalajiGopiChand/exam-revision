import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpenCheck, CheckCircle2, ClipboardCheck, Loader2, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { useSession } from '../lib/session';
import { catalog } from '../lib/content';
import { HeroBible } from '../components/Illustrations';
import { Brand } from '../components/Layout';

const ease = [0.22, 1, 0.36, 1] as const;

export default function Entry() {
  const { student, ready, startLearning, switchStudent } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [roll, setRoll] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await startLearning(name, roll);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const returning = ready && student;
  const lessonCount = catalog.lessons.length;

  return (
    <div className="relative min-h-screen overflow-hidden bg-navy-950 text-ivory">
      {/* Background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-navy-700/40 blur-3xl" />
        <div className="absolute -bottom-40 right-0 h-[480px] w-[480px] rounded-full bg-gold-600/15 blur-3xl" />
        <svg className="absolute inset-0 h-full w-full opacity-[.07]" aria-hidden="true">
          <pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse">
            <path d="M44 0H0V44" fill="none" stroke="#e9cf8f" strokeWidth=".6" />
          </pattern>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4">
        <header className="flex h-16 items-center justify-between gap-3 pt-[env(safe-area-inset-top)] sm:h-20">
          <Brand light />
          <Link to="/staff/login" className="shrink-0 whitespace-nowrap rounded-full border border-gold-400/30 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[.12em] text-gold-300 hover:bg-gold-400/10">
            Teachers
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-6 py-4 sm:gap-10 sm:py-8 lg:grid-cols-[1.05fr_1fr] lg:py-0">
          <div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.2em] text-gold-300">
                <Sparkles className="h-3.5 w-3.5" /> The Bethel Church – Vijayawada
              </div>
              <h1 className="text-[2.75rem] font-bold leading-[1.02] sm:text-6xl lg:text-7xl">
                <span className="gold-text">BETHEL</span>
                <br />
                BIBLE ACADEMY
              </h1>
              <p className="mt-4 max-w-md text-base text-ivory/70 sm:mt-5 sm:text-lg">
                Senior Sunday School – Exam Revision. Read every lesson, learn the memory verses and practise with mock tests.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15, ease }}
              className="mt-6 max-w-md rounded-3xl bg-ivory p-5 text-navy-900 shadow-lift sm:mt-8 sm:p-7"
            >
              {returning ? (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[.16em] text-gold-700">Welcome back</div>
                  <div className="mt-1 font-display text-3xl font-bold">{student.studentName}</div>
                  <div className="text-sm text-navy-700/70">Student ID {student.rollNumber}</div>
                  <button className="btn-gold mt-6 w-full py-3.5 text-base" onClick={() => navigate(from)}>
                    Continue Learning <ArrowRight className="h-4 w-4" />
                  </button>
                  <button className="mt-3 w-full text-center text-sm font-medium text-navy-700 underline-offset-4 hover:underline" onClick={() => switchStudent()}>
                    Not you? Switch student
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate>
                  <label className="label" htmlFor="name">Student full name</label>
                  <input id="name" className="input" autoComplete="name" autoCapitalize="words" placeholder="e.g. Grace Kumari" value={name}
                    onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
                  <label className="label mt-4" htmlFor="roll">Student ID</label>
                  <input id="roll" className="input tabular" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="Your Sunday School Student ID" value={roll}
                    onChange={(e) => setRoll(e.target.value)} required maxLength={20} />
                  {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
                  <button type="submit" className="btn-gold mt-6 w-full py-3.5 text-base" disabled={busy || !ready}>
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <>Start Learning &amp; Mock Tests <ArrowRight className="h-4 w-4" /></>}
                  </button>
                  <p className="mt-4 text-center text-xs font-medium text-navy-700/60">No password • No PIN • No email required</p>
                </form>
              )}
            </motion.div>
          </div>

          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease }}
            className="relative mx-auto w-full max-w-[240px] sm:max-w-sm lg:max-w-lg">
            <HeroBible className="w-full drop-shadow-2xl" />
          </motion.div>
        </div>

        <motion.ul initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08, delayChildren: 0.5 } } }}
          className="grid grid-cols-2 gap-2.5 pb-8 sm:gap-3 lg:grid-cols-4">
          {[
            { icon: BookOpenCheck, title: `${lessonCount || 'All'} lessons`, text: 'Full stories, verses and teachings' },
            { icon: ClipboardCheck, title: '25-mark mock tests', text: 'For every lesson, with a timer' },
            { icon: Trophy, title: 'Instant scorecards', text: 'Grades, answers and explanations' },
            { icon: ShieldCheck, title: 'Private progress', text: 'Your results stay on your profile' },
          ].map(({ icon: Icon, title, text }) => (
            <motion.li key={title} variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
              className="flex flex-col items-start gap-2 rounded-2xl border border-ivory/10 bg-ivory/[.04] p-3.5 backdrop-blur sm:flex-row sm:gap-3 sm:p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-400/15 text-gold-300"><Icon className="h-4.5 w-4.5" /></span>
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-ivory/60">{text}</span>
              </span>
            </motion.li>
          ))}
        </motion.ul>
        <p className="flex items-start justify-center gap-1.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center text-[11px] text-ivory/40">
          <CheckCircle2 className="h-3.5 w-3.5" /> For Secondary class students. Use your name and Student ID as registered in Sunday School.
        </p>
      </div>
    </div>
  );
}
