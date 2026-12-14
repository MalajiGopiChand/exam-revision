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
  const { student, user, ready, startLearning, switchStudent } = useSession();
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
      const msg = err instanceof Error ? err.message : 'Something went wrong.';
      setError(msg.includes('auth/') ? 'Could not start your session. Check your internet connection and try again.' : msg);
    } finally {
      setBusy(false);
    }
  };

  const returning = ready && user?.isAnonymous && student;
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
        <header className="flex h-20 items-center justify-between">
          <Brand light />
          <Link to="/staff/login" className="text-xs font-semibold uppercase tracking-[.16em] text-gold-300/80 hover:text-gold-200">
            Teacher login
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-10 py-8 lg:grid-cols-[1.05fr_1fr] lg:py-0">
          <div>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }}>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[.2em] text-gold-300">
                <Sparkles className="h-3.5 w-3.5" /> The Bethel Church – Vijayawada
              </div>
              <h1 className="text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">
                <span className="gold-text">BETHEL</span>
                <br />
                BIBLE ACADEMY
              </h1>
              <p className="mt-5 max-w-md text-lg text-ivory/70">
                Senior Sunday School – Exam Revision. Read every lesson, learn the memory verses and practise with mock tests.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15, ease }}
              className="mt-8 max-w-md rounded-3xl bg-ivory p-6 text-navy-900 shadow-lift sm:p-7"
            >
              {returning ? (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[.16em] text-gold-700">Welcome back</div>
                  <div className="mt-1 font-display text-3xl font-bold">{student.studentName}</div>
                  <div className="text-sm text-navy-700/70">Roll number {student.rollNumber}</div>
                  <button className="btn-gold mt-6 w-full py-3.5 text-base" onClick={() => navigate(from)}>
                    Continue Learning <ArrowRight className="h-4 w-4" />
                  </button>
                  <button className="mt-3 w-full text-center text-sm font-medium text-navy-700 underline-offset-4 hover:underline" onClick={() => switchStudent()}>
                    Not {student.studentName.split(' ')[0]}? Switch student
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate>
                  <label className="label" htmlFor="name">Student full name</label>
                  <input id="name" className="input" autoComplete="name" placeholder="e.g. Grace Kumari" value={name}
                    onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
                  <label className="label mt-4" htmlFor="roll">Roll number</label>
                  <input id="roll" className="input tabular" autoComplete="off" placeholder="e.g. S-12" value={roll}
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
            className="relative mx-auto w-full max-w-lg">
            <HeroBible className="w-full drop-shadow-2xl" />
          </motion.div>
        </div>

        <motion.ul initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08, delayChildren: 0.5 } } }}
          className="grid gap-3 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: BookOpenCheck, title: `${lessonCount || 'All'} lessons`, text: 'Full stories, verses and teachings' },
            { icon: ClipboardCheck, title: '25-mark mock tests', text: 'For every lesson, with a timer' },
            { icon: Trophy, title: 'Instant scorecards', text: 'Grades, answers and explanations' },
            { icon: ShieldCheck, title: 'Private progress', text: 'Your results stay on your profile' },
          ].map(({ icon: Icon, title, text }) => (
            <motion.li key={title} variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0 } }}
              className="flex items-start gap-3 rounded-2xl border border-ivory/10 bg-ivory/[.04] p-4 backdrop-blur">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-400/15 text-gold-300"><Icon className="h-4.5 w-4.5" /></span>
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-ivory/60">{text}</span>
              </span>
            </motion.li>
          ))}
        </motion.ul>
        <p className="flex items-center justify-center gap-1.5 pb-6 text-center text-[11px] text-ivory/40">
          <CheckCircle2 className="h-3.5 w-3.5" /> Your progress is saved on this browser. Teachers can review and verify your results.
        </p>
      </div>
    </div>
  );
}
