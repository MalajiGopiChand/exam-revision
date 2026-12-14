import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookMarked, BookOpen, CheckCircle2, ClipboardCheck, FileText, Quote, Star } from 'lucide-react';
import type { PublicLesson } from '../../shared/types';
import { catalog, lessonIndex, loadLesson } from '../lib/content';
import { useSession } from '../lib/session';
import { markLessonRead, useLessonProgress } from '../lib/studentData';
import { LessonArt } from '../components/Illustrations';
import { EmptyState, Spinner } from '../components/Layout';
import { VerseActivity } from '../components/VerseActivity';

export default function LessonPage() {
  const { lessonId = '' } = useParams();
  const { student, refresh } = useSession();
  const { progress } = useLessonProgress();
  const [lesson, setLesson] = useState<PublicLesson | null | undefined>(undefined);
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  useEffect(() => {
    setLesson(undefined);
    loadLesson(lessonId).then(setLesson);
    window.scrollTo({ top: 0 });
  }, [lessonId]);

  useEffect(() => {
    if (student && lesson) markLessonRead(lesson.id, false).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.sid, lesson]);

  if (lesson === undefined) return <Spinner label="Opening lesson…" />;
  if (!lesson) return <EmptyState title="Lesson not found"><Link className="underline" to="/lessons">Back to lessons</Link></EmptyState>;

  const i = lessonIndex(lesson.id);
  const prev = catalog.lessons[i - 1];
  const next = catalog.lessons[i + 1];
  const p = progress[lesson.id];

  return (
    <article>
      <motion.div style={{ scaleX: bar }} className="no-print fixed inset-x-0 top-16 z-30 h-1 origin-left bg-gradient-to-r from-gold-300 to-gold-600" />

      <Link to="/lessons" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700 hover:text-navy-900">
        <ArrowLeft className="h-4 w-4" /> All lessons
      </Link>

      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
        className="relative overflow-hidden rounded-3xl shadow-lift">
        <LessonArt kind={lesson.kind} seed={lesson.number} className="absolute inset-0 h-full w-full object-cover opacity-70 sm:opacity-100" />
        <div className="relative bg-gradient-to-t from-navy-950/95 via-navy-950/75 to-navy-950/40 p-5 pt-16 text-ivory sm:p-10 sm:pt-32">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-gold-300">
            <span>Lesson {lesson.number}</span>
            {lesson.date && <><span>·</span><span>{lesson.date}</span></>}
            {lesson.theme && <><span>·</span><span>{lesson.theme}</span></>}
          </div>
          <h1 className="mt-2 text-[2rem] font-bold leading-tight sm:text-6xl">{lesson.title}</h1>
          <p className="mt-3 max-w-2xl text-[15px] text-ivory/75 sm:text-base">{lesson.summary}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {lesson.bibleReadings.map((r) => <span key={r} className="chip bg-ivory/10 text-ivory"><BookOpen className="h-3 w-3" /> {r}</span>)}
            {lesson.workbookPages.length > 0 && (
              <span className="chip bg-gold-400/20 text-gold-200"><FileText className="h-3 w-3" /> Workbook p. {lesson.workbookPages.join(', ')}</span>
            )}
          </div>
        </div>
      </motion.header>

      <Link to={`/lessons/${lesson.id}/test`} className="btn-gold mt-4 w-full lg:hidden">
        <ClipboardCheck className="h-4 w-4" /> {p?.attempts ? `Retake mock test · best ${p.bestScore}/25` : 'Take the 25-mark mock test'}
      </Link>

      <div className="mt-6 grid gap-8 sm:mt-8 lg:grid-cols-[1fr_320px]">
        <div>
          {lesson.memoryVerse && (
            <motion.blockquote initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}
              className="relative mb-8 overflow-hidden rounded-2xl border border-gold-300 bg-gradient-to-br from-gold-100 to-ivory p-5 sm:p-8">
              <Quote className="absolute -right-2 -top-2 h-24 w-24 text-gold-300/40" />
              <div className="text-xs font-semibold uppercase tracking-[.2em] text-gold-700">{lesson.kind === 'missionary' ? 'Key quote' : 'Memory verse'}</div>
              <p className="relative mt-2 font-display text-[1.4rem] font-semibold leading-snug text-navy-900 sm:text-3xl">“{lesson.memoryVerse.text}”</p>
              <footer className="mt-3 text-sm font-semibold text-gold-700">— {lesson.memoryVerse.reference}</footer>
            </motion.blockquote>
          )}

          <div className="prose-lesson">
            {lesson.sections.map((s, k) => (
              <motion.section key={k} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 + Math.min(k, 6) * 0.08 }} className="mb-6">
                {s.heading && <h2 className="mb-3 text-[1.6rem] font-bold leading-tight text-navy-900 sm:text-3xl">{s.heading}</h2>}
                {s.paragraphs.map((para, j) => <p key={j}>{para}</p>)}
              </motion.section>
            ))}
          </div>

          {lesson.keyTruths.length > 0 && (
            <section className="card mt-4 p-6">
              <h2 className="flex items-center gap-2 text-2xl font-bold"><Star className="h-5 w-5 text-gold-600" /> Key truths to remember</h2>
              <ul className="mt-4 space-y-3">
                {lesson.keyTruths.map((t, k) => (
                  <motion.li key={k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + k * 0.05 }}
                    className="flex gap-3 text-navy-900/85"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" /> {t}</motion.li>
                ))}
              </ul>
            </section>
          )}

          {lesson.memoryVerse && student && (
            <div className="mt-6"><VerseActivity isQuote={lesson.kind === 'missionary'} lessonId={lesson.id} text={lesson.memoryVerse.text} reference={lesson.memoryVerse.reference} /></div>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="bg-navy-900 p-5 text-ivory">
              <div className="text-xs font-semibold uppercase tracking-[.16em] text-gold-300">Mock test</div>
              <div className="mt-1 font-display text-3xl font-bold">25 questions · 25 marks</div>
              <div className="text-sm text-ivory/70">Pass mark 15 · Retake anytime</div>
            </div>
            <ul className="space-y-1.5 p-5 text-sm text-navy-800/80">
              <li>10 Multiple choice</li><li>5 Fill in the blanks</li><li>5 Match the following</li><li>3 Bible reference</li><li>2 True or false</li>
            </ul>
            <div className="space-y-2 px-5 pb-5">
              {p?.attempts ? (
                <div className="rounded-xl bg-ivory-200 p-3 text-sm">
                  Best score <b className="tabular">{p.bestScore}/25</b> · {p.attempts} attempt{p.attempts > 1 ? 's' : ''}
                </div>
              ) : null}
              <Link to={`/lessons/${lesson.id}/test`} className="btn-gold w-full"><ClipboardCheck className="h-4 w-4" /> {p?.attempts ? 'Retake mock test' : 'Start mock test'}</Link>
              <button className="btn-ghost w-full" disabled={!!p?.readingCompleted} onClick={() => markLessonRead(lesson.id, true).then(refresh).catch(() => undefined)}>
                <BookMarked className="h-4 w-4" /> {p?.readingCompleted ? 'Marked as read' : 'Mark lesson as read'}
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            {prev && <Link to={`/lessons/${prev.id}`} className="btn-ghost btn-sm flex-1"><ArrowLeft className="h-3.5 w-3.5" /> Lesson {prev.number}</Link>}
            {next && <Link to={`/lessons/${next.id}`} className="btn-ghost btn-sm flex-1">Lesson {next.number} <ArrowRight className="h-3.5 w-3.5" /></Link>}
          </div>
        </aside>
      </div>
    </article>
  );
}
