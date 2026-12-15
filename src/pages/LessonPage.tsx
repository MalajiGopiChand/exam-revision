import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookMarked, BookOpen, CalendarDays, CheckCircle2, ClipboardCheck, FileText, Languages, Quote, Star } from 'lucide-react';
import type { PublicLesson, QuestionCategory } from '../../shared/types';
import { CATEGORY_LABELS, CATEGORY_LABELS_TE, CATEGORY_ORDER } from '../../shared/types';
import { passMarksFor, DEFAULT_PASS_PERCENT } from '../../shared/books';
import { loadLesson } from '../lib/content';
import { useBook, useSession } from '../lib/session';
import { markLessonRead, useLessonProgress } from '../lib/studentData';
import { useI18n, useT } from '../lib/i18n';
import { LessonArt } from '../components/Illustrations';
import { EmptyState, Spinner } from '../components/Layout';
import { VerseActivity } from '../components/VerseActivity';
import { TaskList } from '../components/Tasks';

export default function LessonPage() {
  const { lessonId = '' } = useParams();
  const { student, refresh, settings } = useSession();
  const { book, catalog } = useBook();
  const { progress } = useLessonProgress();
  const { lang, tr } = useI18n();
  const t = useT();
  const [lesson, setLesson] = useState<PublicLesson | null | undefined>(undefined);
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  useEffect(() => {
    setLesson(undefined);
    loadLesson(book, lessonId).then(setLesson);
    window.scrollTo({ top: 0 });
  }, [book, lessonId]);

  useEffect(() => {
    if (student && lesson) markLessonRead(lesson.id, false).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.sid, lesson]);

  if (lesson === undefined) return <Spinner label={tr('Opening lesson…', 'పాఠం తెరుస్తున్నాం…')} />;
  if (!lesson) return <EmptyState title={tr('Lesson not found', 'పాఠం కనబడలేదు')}><Link className="underline" to="/lessons">{t('allLessons')}</Link></EmptyState>;

  const i = catalog.lessons.findIndex((l) => l.id === lesson.id);
  const prev = catalog.lessons[i - 1];
  const next = catalog.lessons[i + 1];
  const p = progress[lesson.id];
  const total = lesson.questions.length;
  const pass = passMarksFor(total, settings?.passPercent ?? DEFAULT_PASS_PERCENT);
  const counts = CATEGORY_ORDER.map((c) => [c, lesson.questions.filter((q) => q.category === c).length] as [QuestionCategory, number]).filter(([, n]) => n > 0);
  const isQuote = lesson.kind === 'missionary' && !/\d+:\d+/.test(lesson.memoryVerse?.reference ?? '');
  const showTe = lang === 'te' && (lesson.notesTe?.length ?? 0) > 0;

  return (
    <article>
      <motion.div style={{ scaleX: bar }} className="no-print fixed inset-x-0 top-14 z-30 h-1 origin-left bg-gradient-to-r from-gold-300 to-gold-600 md:top-16" />

      <Link to="/lessons" className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-navy-900">
        <ArrowLeft className="h-4 w-4" /> {t('allLessons')}
      </Link>

      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
        className="relative overflow-hidden rounded-3xl shadow-lift">
        <LessonArt kind={lesson.kind} seed={lesson.number} className="absolute inset-0 h-full w-full object-cover opacity-70 sm:opacity-100" />
        <div className="relative bg-gradient-to-t from-navy-950/95 via-navy-950/75 to-navy-950/40 p-5 pt-14 text-ivory sm:p-10 sm:pt-28">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold uppercase tracking-[.14em] text-gold-300">
            <span>{t('lesson')} {lesson.number}{lesson.code ? ` · ${lesson.code}` : ''}</span>
            {lesson.date && <><span>·</span><span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{lesson.date}</span></>}
            {lesson.theme && <><span>·</span><span>{lesson.theme}</span></>}
          </div>
          <h1 className="mt-2 text-[1.9rem] font-bold leading-tight sm:text-6xl">{tr(lesson.title, lesson.titleTe)}</h1>
          {lang === 'te' && lesson.titleTe && <p className="mt-1 text-sm text-ivory/60">{lesson.title}</p>}
          <p className="mt-3 max-w-2xl text-[15px] text-ivory/80 sm:text-base">{tr(lesson.summary, lesson.summaryTe)}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {lesson.bibleReadings.map((r) => <span key={r} className="chip bg-ivory/10 text-ivory"><BookOpen className="h-3 w-3" /> {r}</span>)}
            {lesson.workbookPages.length > 0 && (
              <span className="chip bg-gold-400/20 text-gold-200"><FileText className="h-3 w-3" /> {tr('Workbook p.', 'వర్క్‌బుక్ పే.')} {lesson.workbookPages.join(', ')}</span>
            )}
          </div>
        </div>
      </motion.header>

      <Link to={`/lessons/${lesson.id}/test`} className="btn-gold mt-4 w-full lg:hidden">
        <ClipboardCheck className="h-4 w-4" /> {p?.attempts ? `${t('retakeTest')} · ${t('best')} ${p.bestScore}/${total}` : `${t('takeTest')} · ${total} ${t('marks')}`}
      </Link>

      <div className="mt-6 grid gap-8 sm:mt-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {lesson.memoryVerse && (
            <motion.blockquote initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}
              className="relative mb-6 overflow-hidden rounded-2xl border border-gold-300 bg-gradient-to-br from-gold-100 to-ivory p-5 sm:p-8">
              <Quote className="absolute -right-2 -top-2 h-20 w-20 text-gold-300/40" />
              <div className="text-xs font-semibold uppercase tracking-[.18em] text-gold-700">{isQuote ? t('keyQuote') : t('memoryVerse')}</div>
              <p className="relative mt-2 font-display text-[1.35rem] font-semibold leading-snug text-navy-900 sm:text-3xl">
                “{tr(lesson.memoryVerse.text, lesson.memoryVerse.te)}”
              </p>
              {lang === 'te' && lesson.memoryVerse.te && <p className="relative mt-2 text-sm italic text-navy-700/70">“{lesson.memoryVerse.text}”</p>}
              <footer className="mt-3 text-sm font-semibold text-gold-700">— {tr(lesson.memoryVerse.reference, lesson.memoryVerse.referenceTe)}</footer>
            </motion.blockquote>
          )}

          {lesson.dailyReadings && lesson.dailyReadings.length > 0 && (
            <details className="card mb-6 p-4 sm:p-5">
              <summary className="cursor-pointer list-none font-semibold"><CalendarDays className="mr-1.5 inline h-4 w-4 text-gold-600" />{t('dailyReadings')}</summary>
              <ul className="mt-3 space-y-1.5 text-sm text-navy-800/85">{lesson.dailyReadings.map((d) => <li key={d}>{d}</li>)}</ul>
            </details>
          )}

          {(lesson.notesTe?.length ?? 0) > 0 && lang === 'en' && (
            <p className="mb-4 flex items-center gap-2 rounded-xl bg-navy-100 px-3 py-2 text-xs text-navy-800">
              <Languages className="h-4 w-4 shrink-0" /> తెలుగులో చదవాలంటే పైన ఉన్న <b>తె</b> బటన్ నొక్కండి.
            </p>
          )}

          {showTe ? (
            <section className="prose-lesson te">
              <h2 className="mb-3 text-[1.5rem] font-bold text-navy-900">{t('teluguNotes')}</h2>
              {lesson.notesTe!.map((para, j) => (
                <motion.p key={j} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(j, 6) * 0.05 }}>{para}</motion.p>
              ))}
              <details className="mb-6 rounded-xl bg-white p-4 ring-1 ring-navy-900/10">
                <summary className="cursor-pointer text-sm font-semibold text-navy-700">English lesson text (full workbook text)</summary>
                <div className="mt-3">{lesson.sections.map((s, k) => <div key={k}>{s.heading && <h3 className="mb-2 mt-4 text-xl font-bold">{s.heading}</h3>}{s.paragraphs.map((x, j) => <p key={j}>{x}</p>)}</div>)}</div>
              </details>
            </section>
          ) : (
            <div className="prose-lesson">
              {lesson.sections.map((s, k) => (
                <motion.section key={k} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 + Math.min(k, 6) * 0.06 }} className="mb-6">
                  {s.heading && <h2 className="mb-3 text-[1.5rem] font-bold leading-tight text-navy-900 sm:text-3xl">{s.heading}</h2>}
                  {s.paragraphs.map((para, j) => <p key={j}>{para}</p>)}
                </motion.section>
              ))}
            </div>
          )}

          {lesson.keyTruths.length > 0 && (
            <section className="card mt-4 p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-[1.4rem] font-bold sm:text-2xl"><Star className="h-5 w-5 text-gold-600" /> {t('keyTruths')}</h2>
              <ul className="mt-4 space-y-3">
                {(lang === 'te' && lesson.keyTruthsTe?.length ? lesson.keyTruthsTe : lesson.keyTruths).map((k, j) => (
                  <li key={j} className="flex gap-3 text-navy-900/85"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" /> {k}</li>
                ))}
              </ul>
            </section>
          )}

          <TaskList lessonId={lesson.id} tasks={lesson.tasks ?? []} />

          {lesson.memoryVerse && student && (
            <div className="mt-6"><VerseActivity isQuote={isQuote} lessonId={lesson.id} text={lesson.memoryVerse.text} reference={lesson.memoryVerse.reference} /></div>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="bg-navy-900 p-5 text-ivory">
              <div className="text-xs font-semibold uppercase tracking-[.16em] text-gold-300">{t('mockTest')}</div>
              <div className="mt-1 font-display text-3xl font-bold">{total} {t('questions')} · {total} {t('marks')}</div>
              <div className="text-sm text-ivory/70">{t('passMark')} {pass}</div>
            </div>
            <ul className="space-y-1.5 p-5 text-sm text-navy-800/80">
              {counts.map(([c, n]) => <li key={c}>{n} {tr(CATEGORY_LABELS[c], CATEGORY_LABELS_TE[c])}</li>)}
            </ul>
            <div className="space-y-2 px-5 pb-5">
              {p?.attempts ? (
                <div className="rounded-xl bg-ivory-200 p-3 text-sm">{t('best')} <b className="tabular">{p.bestScore}/{total}</b> · {p.attempts}×</div>
              ) : null}
              <Link to={`/lessons/${lesson.id}/test`} className="btn-gold w-full"><ClipboardCheck className="h-4 w-4" /> {p?.attempts ? t('retakeTest') : t('startTest')}</Link>
              <button className="btn-ghost w-full" disabled={!!p?.readingCompleted} onClick={() => markLessonRead(lesson.id, true).then(refresh).catch(() => undefined)}>
                <BookMarked className="h-4 w-4" /> {p?.readingCompleted ? t('markedRead') : t('markRead')}
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            {prev && <Link to={`/lessons/${prev.id}`} className="btn-ghost btn-sm flex-1"><ArrowLeft className="h-3.5 w-3.5" /> {t('lesson')} {prev.number}</Link>}
            {next && <Link to={`/lessons/${next.id}`} className="btn-ghost btn-sm flex-1">{t('lesson')} {next.number} <ArrowRight className="h-3.5 w-3.5" /></Link>}
          </div>
        </aside>
      </div>
    </article>
  );
}
