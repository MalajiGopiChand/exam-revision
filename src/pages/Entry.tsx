import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpenCheck, CheckCircle2, ClipboardCheck, Loader2, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { useSession } from '../lib/session';
import { CATALOGS } from '../lib/content';
import { LangToggle, useI18n } from '../lib/i18n';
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
  const lessonCount = CATALOGS.senior.lessons.length + CATALOGS.junior.lessons.length;
  const { tr } = useI18n();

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
          <div className="flex shrink-0 items-center gap-2"><LangToggle dark /><Link to="/staff/login" className="shrink-0 whitespace-nowrap rounded-full border border-gold-400/30 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[.12em] text-gold-300 hover:bg-gold-400/10">
            {tr('Teachers', 'టీచర్లు')}
          </Link></div>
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
                {tr('Sunday School – Exam Revision 2026. Seniors (Secondary) and Juniors (Primary): read every lesson, do the workbook tasks and practise mock tests — in English or Telugu.', 'సండే స్కూల్ – పరీక్ష రివిజన్ 2026. సీనియర్స్ (సెకండరీ), జూనియర్స్ (ప్రైమరీ): పాఠాలు చదవండి, టాస్క్‌లు చేయండి, మాక్ టెస్ట్‌లు రాయండి — ఇంగ్లీష్ లేదా తెలుగులో.')}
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
                  <div className="text-xs font-semibold uppercase tracking-[.16em] text-gold-700">{tr('Welcome back', 'మళ్ళీ స్వాగతం')}</div>
                  <div className="mt-1 font-display text-3xl font-bold">{student.studentName}</div>
                  <div className="text-sm text-navy-700/70">ID {student.rollNumber} · {student.book === 'junior' ? tr('Juniors workbook', 'జూనియర్స్ వర్క్‌బుక్') : tr('Seniors workbook', 'సీనియర్స్ వర్క్‌బుక్')}</div>
                  <button className="btn-gold mt-6 w-full py-3.5 text-base" onClick={() => navigate(from)}>
                    {tr('Continue Learning', 'కొనసాగించండి')} <ArrowRight className="h-4 w-4" />
                  </button>
                  <button className="mt-3 w-full text-center text-sm font-medium text-navy-700 underline-offset-4 hover:underline" onClick={() => switchStudent()}>
                    {tr('Not you? Switch student', 'మీరు కాదా? విద్యార్థిని మార్చండి')}
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate>
                  <label className="label" htmlFor="name">{tr('Student full name', 'విద్యార్థి పూర్తి పేరు')}</label>
                  <input id="name" className="input" autoComplete="name" autoCapitalize="words" placeholder="e.g. Grace Kumari" value={name}
                    onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
                  <label className="label mt-4" htmlFor="roll">{tr('Student ID (registration number)', 'విద్యార్థి ID (రిజిస్ట్రేషన్ నంబర్)')}</label>
                  <input id="roll" className="input tabular" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder={tr('Your Sunday School Student ID', 'మీ సండే స్కూల్ ID')} value={roll}
                    onChange={(e) => setRoll(e.target.value)} required maxLength={20} />
                  {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
                  <button type="submit" className="btn-gold mt-6 w-full py-3.5 text-base" disabled={busy || !ready}>
                    {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <>{tr('Start Learning & Mock Tests', 'నేర్చుకోవడం ప్రారంభించండి')} <ArrowRight className="h-4 w-4" /></>}
                  </button>
                  <p className="mt-4 text-center text-xs font-medium text-navy-700/60">{tr('No password • No PIN • No email required', 'పాస్‌వర్డ్ • PIN • ఈమెయిల్ అవసరం లేదు')}</p>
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
            { icon: BookOpenCheck, title: tr(`${lessonCount} lessons · 2 books`, `${lessonCount} పాఠాలు · 2 పుస్తకాలు`), text: tr('Seniors for Secondary, Juniors for Primary', 'సెకండరీకి సీనియర్స్, ప్రైమరీకి జూనియర్స్') },
            { icon: ClipboardCheck, title: tr('Mock tests & tasks', 'మాక్ టెస్ట్‌లు & టాస్క్‌లు'), text: tr('For every lesson, with a timer', 'ప్రతి పాఠానికి, టైమర్‌తో') },
            { icon: Trophy, title: tr('Instant scorecards', 'వెంటనే స్కోర్‌కార్డ్'), text: tr('Grades, answers and explanations', 'గ్రేడ్, జవాబులు, వివరణలు') },
            { icon: ShieldCheck, title: tr('English & తెలుగు', 'ఇంగ్లీష్ & తెలుగు'), text: tr('Prepare in the language you like', 'మీకు నచ్చిన భాషలో చదవండి') },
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
          <CheckCircle2 className="h-3.5 w-3.5" /> {tr('For Secondary (Seniors) and Primary (Juniors) students. Use your name and Student ID as registered in Sunday School.', 'సెకండరీ (సీనియర్స్), ప్రైమరీ (జూనియర్స్) విద్యార్థుల కోసం. సండే స్కూల్‌లో నమోదైన పేరు, ID వాడండి.')}
        </p>
      </div>
    </div>
  );
}
