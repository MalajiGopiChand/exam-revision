import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Award, BookCheck, BookOpen, ClipboardList, Hourglass, Percent, ShieldCheck, ShieldAlert } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useSession } from '../lib/session';
import { catalog } from '../lib/content';
import { useLessonProgress, useScorecards } from '../lib/studentData';
import { CountUp, LessonCard, ProgressRing, StatCard, statusOf } from '../components/Cards';
import { EmptyState, Spinner } from '../components/Layout';
import { formatDate } from '../lib/format';

export default function Dashboard() {
  const { student } = useSession();
  const { progress, loading } = useLessonProgress();
  const { cards } = useScorecards();
  const lessons = catalog.lessons;

  const stats = useMemo(() => {
    const completed = lessons.filter((l) => progress[l.id]?.passed).length;
    const highest = cards.reduce((m, c) => Math.max(m, c.obtained), 0);
    const avg = cards.length ? cards.reduce((s, c) => s + c.percentage, 0) / cards.length : 0;
    return { completed, pending: lessons.length - completed, attempts: cards.length, highest, avg };
  }, [lessons, progress, cards]);

  const chartData = useMemo(
    () => [...cards].reverse().map((c, i) => ({ n: i + 1, pct: c.percentage, label: `L${c.lessonNumber} · ${formatDate(c.submittedAt)}` })),
    [cards],
  );

  const next = lessons.find((l) => statusOf(progress[l.id]) !== 'passed');
  if (loading) return <Spinner />;
  const pct = lessons.length ? (stats.completed / lessons.length) * 100 : 0;
  const first = student?.studentName.split(' ').find((w) => w.replace(/\./g, '').length > 1) ?? student?.studentName;

  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.06 } } }}>
      <motion.section variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }}
        className="relative overflow-hidden rounded-3xl bg-navy-900 p-5 text-ivory shadow-lift sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-gold-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[.2em] text-gold-300">Senior Sunday School</div>
            <h1 className="mt-2 text-[2rem] font-bold leading-tight sm:text-5xl">Welcome, {first}</h1>
            <p className="mt-2 text-ivory/70">Student ID {student?.rollNumber} · {student?.className}</p>
            <div className="mt-3">
              {student?.identityVerified ? (
                <span className="chip bg-emerald-400/15 text-emerald-200"><ShieldCheck className="h-3.5 w-3.5" /> Verified by teacher</span>
              ) : (
                <span className="chip bg-ivory/10 text-ivory/70"><ShieldAlert className="h-3.5 w-3.5" /> Practice profile · awaiting teacher verification</span>
              )}
            </div>
            {next && (
              <Link to={`/lessons/${next.id}`} className="btn-gold mt-5 w-full text-left sm:w-auto">
                {progress[next.id] ? 'Continue' : 'Start'} Lesson {next.number}: {next.title} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          <div className="self-center sm:self-auto"><ProgressRing value={pct} size={150} stroke={12}
            label={<div><div className="font-display text-4xl font-bold"><CountUp value={pct} />%</div><div className="text-[10px] uppercase tracking-[.16em] text-ivory/60">Lessons passed</div></div>} /></div>
        </div>
      </motion.section>

      <motion.div variants={{ show: { transition: { staggerChildren: 0.06 } } }} className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 lg:grid-cols-5">
        <StatCard label="Completed lessons" value={<CountUp value={stats.completed} />} icon={<BookCheck className="h-5 w-5" />} />
        <StatCard label="Pending lessons" value={<CountUp value={stats.pending} />} icon={<Hourglass className="h-5 w-5" />} />
        <StatCard label="Mock test attempts" value={<CountUp value={stats.attempts} />} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Highest marks" value={<><CountUp value={stats.highest} /><span className="text-lg text-navy-700/50">/25</span></>} icon={<Award className="h-5 w-5" />} />
        <StatCard accent className="col-span-2 lg:col-span-1" label="Average percentage" value={<CountUp value={stats.avg} decimals={1} suffix="%" />} icon={<Percent className="h-5 w-5" />} />
      </motion.div>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-[1.5fr_1fr]">
        <motion.section variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }} className="card p-5 sm:p-6">
          <h2 className="text-2xl font-bold">Progress over time</h2>
          <p className="text-sm text-navy-700/70">Percentage in each mock test attempt</p>
          {chartData.length ? (
            <div className="mt-4 h-52 sm:h-64">
              <ResponsiveContainer>
                <AreaChart data={chartData} margin={{ left: -18, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="fillGold" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#cfa03c" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#cfa03c" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#0b1a3d" strokeOpacity={0.06} vertical={false} />
                  <XAxis dataKey="n" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} fontSize={12} />
                  <Tooltip formatter={(v: number) => [`${v}%`, 'Score']} labelFormatter={(_, p) => p?.[0]?.payload?.label ?? ''}
                    contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 10px 30px -10px rgba(11,26,61,.3)' }} />
                  <Area type="monotone" dataKey="pct" stroke="#b8892c" strokeWidth={2.5} fill="url(#fillGold)" dot={{ r: 3, fill: '#0b1a3d' }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4 grid h-64 place-items-center rounded-xl bg-ivory-200 text-sm text-navy-700/70">Take your first mock test to see your progress chart.</div>
          )}
        </motion.section>

        <motion.section variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } }} className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Recent scorecards</h2>
            <Link to="/history" className="text-sm font-semibold text-gold-700 hover:underline">View all</Link>
          </div>
          <ul className="mt-4 divide-y divide-navy-900/5">
            {cards.slice(0, 5).map((c) => (
              <li key={c.attemptId}>
                <Link to={`/scorecard/${c.attemptId}`} className="flex items-center justify-between gap-3 py-3 hover:opacity-80">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">L{c.lessonNumber}. {c.lessonTitle}</div>
                    <div className="text-xs text-navy-700/60">Attempt {c.attemptNumber} · {formatDate(c.submittedAt)}</div>
                  </div>
                  <span className={`chip tabular ${c.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{c.obtained}/{c.maxMarks}</span>
                </Link>
              </li>
            ))}
            {!cards.length && <li className="py-6 text-center text-sm text-navy-700/60">No attempts yet.</li>}
          </ul>
        </motion.section>
      </div>

      <section className="mt-8 sm:mt-10">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="text-[1.75rem] font-bold sm:text-3xl">Your lessons</h2>
          <Link to="/lessons" className="flex shrink-0 items-center gap-1 text-sm font-semibold text-gold-700 hover:underline"><BookOpen className="h-4 w-4" /> View all</Link>
        </div>
        {lessons.length ? (
          <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }}
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.slice(0, 6).map((l, i) => <LessonCard key={l.id} lesson={l} index={i} progress={progress[l.id]} />)}
          </motion.div>
        ) : (
          <EmptyState title="Lessons are being prepared">Your teachers are adding the lessons. Please check back soon.</EmptyState>
        )}
      </section>
    </motion.div>
  );
}
