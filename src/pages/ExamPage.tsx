import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, CheckCircle2, Clock, Cloud, CloudOff, Flag, Loader2, Send, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  CATEGORY_LABELS_TE,
  CATEGORY_ORDER,
  DEFAULT_DURATION_MINUTES,
  DEFAULT_PASS_MARKS,
  type PublicLesson,
  type PublicQuestion,
  type QuestionCategory,
  type Scorecard,
  type SubmittedAnswer,
  type SubmittedAnswers,
} from '../../shared/types';
import { loadLesson } from '../lib/content';
import { useBook, useSession } from '../lib/session';
import { LangToggle, useI18n, useT } from '../lib/i18n';
import { passMarksFor, DEFAULT_PASS_PERCENT } from '../../shared/books';
import { api } from '../lib/api';
import { cn, formatClock } from '../lib/format';
import { EmptyState, Modal, Spinner } from '../components/Layout';
import { Brand } from '../components/Layout';

type Draft = { attemptId: string; startedAtMs: number; answers: SubmittedAnswers; flagged: string[]; current: number };
type Settings = { durationMinutes: number; passMarks: number };
const draftKey = (uid: string, lessonId: string) => `bba-exam:${uid}:${lessonId}`;

function isAnswered(v: SubmittedAnswer) {
  return !(v === null || v === undefined || (typeof v === 'string' && v.trim() === ''));
}

export default function ExamPage() {
  const { lessonId = '' } = useParams();
  const { student, settings: liveSettings, refresh } = useSession();
  const { book } = useBook();
  const { tr } = useI18n();
  const t = useT();
  const navigate = useNavigate();
  const [lesson, setLesson] = useState<PublicLesson | null | undefined>(undefined);
  const [settings, setSettings] = useState<Settings>({ durationMinutes: DEFAULT_DURATION_MINUTES, passMarks: DEFAULT_PASS_MARKS });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [savedDraft, setSavedDraft] = useState<Draft | null>(null);
  const [now, setNow] = useState(Date.now());
  const [syncState, setSyncState] = useState<'saved' | 'saving' | 'offline'>('saved');
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [starting, setStarting] = useState(false);
  const [sheet, setSheet] = useState(false);
  const submittedRef = useRef(false);

  useEffect(() => {
    loadLesson(book, lessonId).then(setLesson);
  }, [book, lessonId]);

  useEffect(() => {
    if (liveSettings && lesson) setSettings({ durationMinutes: liveSettings.durationMinutes, passMarks: passMarksFor(lesson.questions.length, liveSettings.passPercent ?? DEFAULT_PASS_PERCENT) });
  }, [liveSettings, lesson]);

  useEffect(() => {
    if (!student) return;
    try {
      const raw = localStorage.getItem(draftKey(student.sid, lessonId));
      if (raw) setSavedDraft(JSON.parse(raw));
    } catch {
      /* ignore corrupt draft */
    }
  }, [student, lessonId]);

  const questions = lesson?.questions ?? [];
  const deadline = draft ? draft.startedAtMs + settings.durationMinutes * 60_000 : 0;
  const remaining = draft ? Math.max(0, (deadline - now) / 1000) : settings.durationMinutes * 60;

  // Tick
  useEffect(() => {
    if (!draft) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [draft]);

  // Local autosave (instant) + Firestore autosave (debounced)
  const syncTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    if (!draft || !student || submittedRef.current) return;
    localStorage.setItem(draftKey(student.sid, lessonId), JSON.stringify(draft));
    setSyncState('saving');
    clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      api('exam-save', { attemptId: draft.attemptId, answers: draft.answers, flagged: draft.flagged })
        .then(() => setSyncState('saved'))
        .catch(() => setSyncState('offline'));
    }, 1500);
  }, [draft, student, lessonId]);

  const begin = async (resume: Draft | null) => {
    if (!student || !lesson) return;
    setStarting(true);
    setSubmitError('');
    try {
      if (resume) {
        setDraft(resume);
      } else {
        const started = await api<{ attemptId: string; durationMinutes: number; passMarks: number }>('exam-start', { lessonId: lesson.id });
        setSettings({ durationMinutes: started.durationMinutes, passMarks: started.passMarks });
        setDraft({ attemptId: started.attemptId, startedAtMs: Date.now(), answers: {}, flagged: [], current: 0 });
      }
      setNow(Date.now());
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not start the test. Check your internet connection and try again.');
    } finally {
      setStarting(false);
    }
  };

  const setAnswer = (qid: string, value: SubmittedAnswer) =>
    setDraft((d) => (d ? { ...d, answers: { ...d.answers, [qid]: value } } : d));
  const go = (i: number) => setDraft((d) => (d ? { ...d, current: Math.max(0, Math.min(questions.length - 1, i)) } : d));
  const toggleFlag = (qid: string) =>
    setDraft((d) => (d ? { ...d, flagged: d.flagged.includes(qid) ? d.flagged.filter((f) => f !== qid) : [...d.flagged, qid] } : d));

  const submit = useCallback(async () => {
    if (!draft || !student || !lesson || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const card = await api<Scorecard>('exam-submit', {
        attemptId: draft.attemptId,
        lessonId: lesson.id,
        answers: draft.answers,
        clientElapsedSeconds: Math.round((Date.now() - draft.startedAtMs) / 1000),
      });
      localStorage.removeItem(draftKey(student.sid, lesson.id));
      await refresh();
      navigate(`/scorecard/${card.attemptId}`, { replace: true, state: { card, fresh: true } });
    } catch (e) {
      submittedRef.current = false;
      setSubmitting(false);
      setSubmitError(e instanceof Error ? e.message : 'Submission failed. Your answers are saved — please try again.');
    }
  }, [draft, student, lesson, navigate, refresh]);

  // Auto-submit when time runs out
  useEffect(() => {
    if (draft && remaining <= 0 && !submittedRef.current) submit();
  }, [remaining, draft, submit]);

  // Warn before leaving mid-exam
  useEffect(() => {
    if (!draft) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [draft]);

  const answeredCount = useMemo(() => (draft ? questions.filter((q) => isAnswered(draft.answers[q.id])).length : 0), [draft, questions]);

  if (lesson === undefined) return <Spinner label="Preparing your test…" />;
  if (!lesson) return <div className="p-6"><EmptyState title="Test not found"><Link to="/lessons" className="underline">Back to lessons</Link></EmptyState></div>;

  /* ---------------- Instructions ---------------- */
  if (!draft) {
    const savedValid = savedDraft && savedDraft.startedAtMs + settings.durationMinutes * 60_000 > Date.now();
    return (
      <div className="min-h-screen bg-navy-950 text-ivory">
        <div className="mx-auto max-w-3xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] sm:py-8">
          <div className="flex items-center justify-between gap-3"><Brand light /><Link to={`/lessons/${lesson.id}`} className="shrink-0 text-sm text-ivory/70 hover:text-ivory"><ArrowLeft className="inline h-4 w-4" /> Lesson</Link></div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-6 rounded-3xl bg-ivory p-5 text-navy-900 shadow-lift sm:mt-10 sm:p-10">
            <div className="flex items-center justify-between gap-2"><div className="text-xs font-semibold uppercase tracking-[.2em] text-gold-700">{t('mockTest')} · {t('lesson')} {lesson.number}</div><LangToggle /></div>
            <h1 className="mt-1 text-[2rem] font-bold leading-tight sm:text-5xl">{tr(lesson.title, lesson.titleTe)}</h1>
            <p className="mt-2 text-sm text-navy-700/70">{student?.studentName} · Student ID {student?.rollNumber}</p>

            <div className="mt-6 grid grid-cols-3 gap-2 text-center sm:gap-3">
              {[[String(questions.length), tr('Questions', 'ప్రశ్నలు')], [String(questions.length), tr('Total marks', 'మొత్తం మార్కులు')], [String(settings.passMarks), tr('Pass marks', 'పాస్ మార్కులు')]].map(([v, l]) => (
                <div key={l} className="rounded-2xl bg-ivory-200 p-3 sm:p-4"><div className="font-display text-3xl font-bold tabular">{v}</div><div className="text-[10px] font-semibold uppercase tracking-wider text-navy-700/60 sm:text-[11px]">{l}</div></div>
              ))}
            </div>

            <h2 className="mt-8 text-2xl font-bold">{t('instructions')}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-navy-800/85">
              <li>{tr(`You have ${settings.durationMinutes} minutes. The timer starts when you press Begin test, and the test submits itself when time runs out.`, `మీకు ${settings.durationMinutes} నిమిషాలు ఉన్నాయి. “టెస్ట్ ప్రారంభించు” నొక్కగానే టైమర్ మొదలవుతుంది. సమయం అయిపోతే టెస్ట్ దానంతట అదే సమర్పించబడుతుంది.`)}</li>
              <li>{tr('Every question carries 1 mark. There is no negative marking — try every question.', 'ప్రతి ప్రశ్నకు 1 మార్కు. తప్పు జవాబుకు మార్కులు తగ్గవు — అన్ని ప్రశ్నలు ప్రయత్నించండి.')}</li>
              <li>{CATEGORY_ORDER.map((c) => [c, questions.filter((q) => q.category === c).length] as const).filter(([, n]) => n).map(([c, n]) => `${n} ${tr(CATEGORY_LABELS[c], CATEGORY_LABELS_TE[c])}`).join(' · ')}</li>
              <li>{tr('Use Previous, Next or the question numbers to move around. Use Review to come back to a question.', '“ముందు”, “తర్వాత” లేదా ప్రశ్న సంఖ్యలతో కదలండి. మళ్ళీ చూడాలనుకున్న ప్రశ్నకు “రివ్యూ” నొక్కండి.')}</li>
              <li>{tr('Your answers are saved automatically, even if the page closes.', 'మీ జవాబులు ఆటోమేటిక్‌గా సేవ్ అవుతాయి.')}</li>
              <li>{tr('You can switch between English and Telugu at any time with the EN / తె button.', 'EN / తె బటన్‌తో ఎప్పుడైనా ఇంగ్లీష్ లేదా తెలుగుకు మారవచ్చు.')}</li>
            </ol>
            {submitError && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{submitError}</p>}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {savedValid && (
                <button className="btn-navy flex-1" disabled={starting} onClick={() => begin(savedDraft)}>{t('resume')}</button>
              )}
              <button className="btn-gold flex-1 py-3.5 text-base" disabled={starting} onClick={() => begin(null)}>
                {starting ? <Loader2 className="h-5 w-5 animate-spin" /> : <>{t('beginTest')} <ArrowRight className="h-4 w-4" /></>}
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  /* ---------------- Exam ---------------- */
  const palette = (
    <>
          {(CATEGORY_ORDER as QuestionCategory[]).filter((cat) => questions.some((qq) => qq.category === cat)).map((cat) => (
            <div key={cat} className="mt-4">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.14em] text-navy-700/60">{tr(CATEGORY_LABELS[cat], CATEGORY_LABELS_TE[cat])}</div>
              <div className="grid grid-cols-5 gap-1.5">
                {questions.map((qq, i) => qq.category !== cat ? null : (
                  <button key={qq.id} onClick={() => { go(i); setSheet(false); }}
                    className={cn('relative h-9 rounded-lg text-xs font-bold tabular transition-all',
                      i === draft.current && 'ring-2 ring-gold-500 ring-offset-1',
                      isAnswered(draft.answers[qq.id]) ? 'bg-navy-900 text-ivory' : 'bg-ivory-200 text-navy-800 hover:bg-ivory-300')}>
                    {i + 1}
                    {draft.flagged.includes(qq.id) && <Flag className="absolute -right-1 -top-1 h-3.5 w-3.5 fill-amber-400 text-amber-500" />}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="mt-5 flex flex-wrap gap-3 text-[11px] text-navy-700/70">
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-navy-900" /> Answered</span>
            <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-ivory-200 ring-1 ring-navy-900/10" /> Not answered</span>
            <span className="flex items-center gap-1"><Flag className="h-3 w-3 fill-amber-400 text-amber-500" /> For review</span>
          </div>
    </>
  );

  const q = questions[draft.current];
  const flagged = draft.flagged.includes(q.id);
  const low = remaining < 120;

  return (
    <div className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-30 border-b border-navy-900/10 bg-navy-900 pt-[env(safe-area-inset-top)] text-ivory">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">L{lesson.number}. {tr(lesson.title, lesson.titleTe)}</div>
            <div className="flex items-center gap-1.5 text-[11px] text-ivory/60">
              {syncState === 'offline' ? <CloudOff className="h-3 w-3" /> : <Cloud className="h-3 w-3" />}
              {syncState === 'saving' ? 'Saving…' : syncState === 'offline' ? 'Saved on this device' : 'All answers saved'}
            </div>
          </div>
          <motion.div animate={low ? { scale: [1, 1.06, 1] } : {}} transition={{ repeat: Infinity, duration: 1 }}
            className={cn('flex items-center gap-2 rounded-xl px-3 py-2 font-mono text-lg font-bold tabular', low ? 'bg-red-500 text-white' : 'bg-ivory/10')}>
            <Clock className="h-4 w-4" /> {formatClock(remaining)}
          </motion.div>
          <div className="flex items-center gap-2"><LangToggle dark /><button className="btn-gold btn-sm hidden lg:inline-flex" onClick={() => setConfirm(true)}><Send className="h-3.5 w-3.5" /> {t('submit')}</button></div>
        </div>
        <div className="h-1 bg-ivory/10">
          <motion.div className="h-full bg-gold-400" animate={{ width: `${(answeredCount / questions.length) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-3 py-4 pb-28 sm:px-4 sm:py-6 lg:grid-cols-[1fr_300px] lg:pb-6">
        <div>
          <AnimatePresence mode="wait">
            <motion.div key={q.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.22 }} className="card p-4 sm:p-8">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="chip bg-gold-100 text-gold-700">{tr(CATEGORY_LABELS[q.category], CATEGORY_LABELS_TE[q.category])}</span>
                  <div className="mt-2 text-xs font-semibold text-navy-700/60">{tr(`Question ${draft.current + 1} of ${questions.length} · 1 mark`, `ప్రశ్న ${draft.current + 1} / ${questions.length} · 1 మార్కు`)}</div>
                </div>
                <button onClick={() => toggleFlag(q.id)} aria-pressed={flagged} className={cn('btn-sm btn shrink-0', flagged ? 'bg-amber-100 text-amber-800' : 'btn-ghost')}>
                  {flagged ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                  <span>{flagged ? t('marked') : t('review')}</span>
                </button>
              </div>
              <QuestionBody q={q} lesson={lesson} answers={draft.answers} onAnswer={(v) => setAnswer(q.id, v)} />
            </motion.div>
          </AnimatePresence>

          <div className="mt-4 hidden items-center justify-between gap-2 lg:flex">
            <button className="btn-ghost" disabled={draft.current === 0} onClick={() => go(draft.current - 1)}><ArrowLeft className="h-4 w-4" /> Previous</button>
            {isAnswered(draft.answers[q.id]) && (
              <button className="text-xs font-medium text-navy-700/70 underline-offset-2 hover:underline" onClick={() => setAnswer(q.id, null)}>Clear answer</button>
            )}
            {draft.current < questions.length - 1 ? (
              <button className="btn-navy" onClick={() => go(draft.current + 1)}>Next <ArrowRight className="h-4 w-4" /></button>
            ) : (
              <button className="btn-gold" onClick={() => setConfirm(true)}><Send className="h-4 w-4" /> Submit examination</button>
            )}
          </div>
        </div>

        <aside className="card hidden h-fit p-5 lg:sticky lg:top-24 lg:block">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold">Questions</h3>
            <span className="text-xs font-semibold tabular text-navy-700/70">{answeredCount}/{questions.length} answered</span>
          </div>
{palette}
          <button className="btn-gold mt-5 w-full" onClick={() => setConfirm(true)}><Send className="h-4 w-4" /> Submit examination</button>
        </aside>
      </div>

      {/* Mobile exam controls */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-navy-900/10 bg-white/95 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-8px_24px_-12px_rgba(11,26,61,.25)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <button className="btn-ghost h-11 w-11 shrink-0 p-0" aria-label="Previous question" disabled={draft.current === 0} onClick={() => go(draft.current - 1)}><ArrowLeft className="h-5 w-5" /></button>
          <button className="btn-ghost h-11 flex-1 px-2 text-xs" onClick={() => setSheet(true)}>
            <span className="tabular">Q{draft.current + 1}/{questions.length}</span>
            <span className="text-navy-700/60">·</span>
            <span className="tabular">{answeredCount} {tr('done', 'పూర్తి')}</span>
            {draft.flagged.length > 0 && <span className="flex items-center gap-0.5 text-amber-700"><Flag className="h-3 w-3 fill-amber-400" />{draft.flagged.length}</span>}
          </button>
          {draft.current < questions.length - 1 ? (
            <button className="btn-navy h-11 shrink-0 px-4" onClick={() => go(draft.current + 1)}>{t('next')} <ArrowRight className="h-4 w-4" /></button>
          ) : (
            <button className="btn-gold h-11 shrink-0 px-4" onClick={() => setConfirm(true)}><Send className="h-4 w-4" /> {t('submit')}</button>
          )}
        </div>
      </div>

      <Modal open={sheet} onClose={() => setSheet(false)}>
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-bold">Questions</h3>
          <button onClick={() => setSheet(false)} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <p className="text-xs text-navy-700/70">{answeredCount}/{questions.length} answered · tap a number to jump</p>
        {palette}
        <button className="btn-gold mt-5 w-full" onClick={() => { setSheet(false); setConfirm(true); }}><Send className="h-4 w-4" /> {t('submitExam')}</button>
      </Modal>

      <Modal open={confirm && !submitting} onClose={() => setConfirm(false)}>
        <div className="flex items-start justify-between"><h3 className="text-2xl font-bold">{tr('Submit examination?', 'పరీక్షను సమర్పించాలా?')}</h3><button onClick={() => setConfirm(false)} aria-label="Close"><X className="h-5 w-5" /></button></div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-emerald-50 p-3"><div className="text-2xl font-bold tabular text-emerald-700">{answeredCount}</div><div className="text-[10px] font-semibold uppercase text-emerald-700/70">Answered</div></div>
          <div className="rounded-xl bg-red-50 p-3"><div className="text-2xl font-bold tabular text-red-700">{questions.length - answeredCount}</div><div className="text-[10px] font-semibold uppercase text-red-700/70">Unanswered</div></div>
          <div className="rounded-xl bg-amber-50 p-3"><div className="text-2xl font-bold tabular text-amber-700">{draft.flagged.length}</div><div className="text-[10px] font-semibold uppercase text-amber-700/70">For review</div></div>
        </div>
        {questions.length - answeredCount > 0 && (
          <p className="mt-3 flex items-center gap-2 text-sm text-amber-800"><AlertTriangle className="h-4 w-4" /> {tr('Unanswered questions get 0 marks.', 'జవాబు ఇవ్వని ప్రశ్నలకు 0 మార్కులు.')}</p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="btn-ghost" onClick={() => setConfirm(false)}>{tr('Keep working', 'కొనసాగించు')}</button>
          <button className="btn-gold" onClick={() => { setConfirm(false); submit(); }}><CheckCircle2 className="h-4 w-4" /> {tr('Submit now', 'ఇప్పుడే సమర్పించు')}</button>
        </div>
      </Modal>

      <AnimatePresence>
        {(submitting || submitError) && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 grid place-items-center bg-navy-950/80 p-4 text-ivory backdrop-blur">
            {submitting ? (
              <div className="text-center">
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-gold-400" />
                <div className="mt-4 font-display text-3xl font-bold">{tr('Checking your answers…', 'జవాబులు సరిచూస్తున్నాం…')}</div>
                <div className="text-sm text-ivory/60">{tr('Preparing your scorecard', 'స్కోర్‌కార్డ్ సిద్ధమవుతోంది')}</div>
              </div>
            ) : (
              <div className="card max-w-sm p-6 text-center text-navy-900">
                <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
                <p className="mt-3 text-sm">{submitError}</p>
                <div className="mt-5 flex justify-center gap-2">
                  <button className="btn-ghost" onClick={() => setSubmitError('')}>Back to test</button>
                  <button className="btn-gold" onClick={submit}>Try again</button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuestionBody({ q, lesson, answers, onAnswer }: { q: PublicQuestion; lesson: PublicLesson; answers: SubmittedAnswers; onAnswer: (v: SubmittedAnswer) => void }) {
  const { tr, lang } = useI18n();
  const t = useT();
  const value = answers[q.id];
  const prompt = tr(q.prompt, q.te?.prompt);
  const alt = lang === 'te' && q.te?.prompt ? q.prompt : null; // small English hint under Telugu text
  const heading = 'mt-3 font-display text-[1.4rem] font-semibold leading-snug sm:mt-4 sm:text-3xl';

  if (q.category === 'mcq' || q.category === 'bible') {
    return (
      <>
        <h2 className={heading}>{prompt}</h2>
        {alt && <p className="mt-1 text-xs text-navy-700/60">{alt}</p>}
        <div className="mt-5 grid gap-2.5 sm:gap-3">
          {q.options.map((opt, i) => (
            <motion.button key={i} whileTap={{ scale: 0.98 }} onClick={() => onAnswer(i)}
              className={cn('flex items-center gap-3 rounded-xl p-3.5 text-left ring-1 transition-colors sm:gap-4 sm:p-4',
                value === i ? 'bg-navy-900 text-ivory ring-navy-900' : 'bg-white ring-navy-900/10 hover:bg-gold-100/60 hover:ring-gold-400')}>
              <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold', value === i ? 'bg-gold-400 text-navy-950' : 'bg-ivory-200')}>{String.fromCharCode(65 + i)}</span>
              <span className="font-medium">{tr(opt, q.te?.options?.[i])}</span>
            </motion.button>
          ))}
        </div>
      </>
    );
  }

  if (q.category === 'tf') {
    return (
      <>
        <h2 className={heading}>{prompt}</h2>
        {alt && <p className="mt-1 text-xs text-navy-700/60">{alt}</p>}
        <div className="mt-5 grid grid-cols-2 gap-3">
          {[true, false].map((v) => (
            <motion.button key={String(v)} whileTap={{ scale: 0.97 }} onClick={() => onAnswer(v)}
              className={cn('rounded-2xl p-5 text-xl font-bold ring-1 transition-colors sm:p-6',
                value === v ? 'bg-navy-900 text-ivory ring-navy-900' : 'bg-white ring-navy-900/10 hover:bg-gold-100/60')}>
              {v ? t('trueWord') : t('falseWord')}
            </motion.button>
          ))}
        </div>
      </>
    );
  }

  if (q.category === 'fill') {
    const [before, after] = prompt.split('____');
    return (
      <>
        <h2 className={cn(heading, 'leading-relaxed')}>
          {before}
          <span className="mx-1 inline-block min-w-[110px] border-b-2 border-gold-500 px-1 text-gold-700">{typeof value === 'string' && value ? value : '\u00a0'}</span>
          {after}
        </h2>
        {alt && <p className="mt-1 text-xs text-navy-700/60">{alt}</p>}
        <label className="label mt-5" htmlFor={`fill-${q.id}`}>{t('yourAnswer')}</label>
        <input id={`fill-${q.id}`} className="input text-lg" autoComplete="off" placeholder={t('typeAnswer')}
          value={typeof value === 'string' ? value : ''} onChange={(e) => onAnswer(e.target.value)} maxLength={80} />
        <p className="mt-1.5 text-[11px] text-navy-700/60">{tr('English or Telugu answers are both accepted.', 'ఇంగ్లీష్ లేదా తెలుగులో జవాబు రాయవచ్చు.')}</p>
      </>
    );
  }

  // match
  const matchQs = lesson.questions.filter((x) => x.category === 'match');
  const usedBy = (optId: string) => matchQs.find((m) => m.id !== q.id && answers[m.id] === optId);
  return (
    <>
      <p className="mt-3 text-sm text-navy-700/70">{t('matchHelp')}</p>
      <div className="mt-3 rounded-2xl bg-navy-900 p-4 text-ivory sm:p-5">
        <div className="text-[10px] font-semibold uppercase tracking-[.16em] text-gold-300">{tr('Match', 'జత')}</div>
        <h2 className="mt-1 font-display text-[1.4rem] font-semibold leading-snug sm:text-3xl">{prompt}</h2>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {lesson.matchOptions.map((o) => {
          const taken = usedBy(o.id);
          const selected = value === o.id;
          return (
            <motion.button key={o.id} whileTap={{ scale: 0.97 }} onClick={() => onAnswer(selected ? null : o.id)}
              className={cn('relative rounded-xl p-3.5 text-left text-sm font-medium ring-1 transition-colors sm:p-4',
                selected ? 'bg-gold-400 text-navy-950 ring-gold-500' : taken ? 'bg-ivory-200 text-navy-700/50 ring-navy-900/5' : 'bg-white ring-navy-900/10 hover:bg-gold-100/60')}>
              {tr(o.text, o.te)}
              {taken && !selected && <span className="mt-1 block text-[10px] font-semibold uppercase">{tr('Used for', 'వాడారు')}: {tr(taken.prompt, taken.te?.prompt)}</span>}
            </motion.button>
          );
        })}
      </div>
      <div className="mt-5 rounded-xl bg-ivory-200 p-4">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-[.14em] text-navy-700/60">{tr('Your matches so far', 'ఇప్పటివరకు మీ జతలు')}</div>
        <ul className="space-y-1 text-sm">
          {matchQs.map((m) => {
            const o = lesson.matchOptions.find((x) => x.id === answers[m.id]);
            return (
              <li key={m.id} className={cn('flex justify-between gap-3', m.id === q.id && 'font-semibold')}>
                <span>{tr(m.prompt, m.te?.prompt)}</span>
                <span className="text-right text-navy-700/80">{o ? tr(o.text, o.te) : '—'}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
