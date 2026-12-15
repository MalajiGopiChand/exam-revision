import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, ChevronDown, Eye, EyeOff, Loader2, RotateCcw, Save, Search } from 'lucide-react';
import type { LessonTask } from '../../shared/types';
import { saveActivityResult } from '../lib/studentData';
import { useSession } from '../lib/session';
import { useI18n, useT } from '../lib/i18n';
import { cn } from '../lib/format';

export function TaskList({ lessonId, tasks }: { lessonId: string; tasks: LessonTask[] }) {
  const { activities } = useSession();
  const { tr } = useI18n();
  const t = useT();
  const [open, setOpen] = useState<string | null>(tasks[0]?.id ?? null);
  if (!tasks.length) return null;
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-[1.6rem] font-bold sm:text-3xl">{t('tasks')}</h2>
      <div className="space-y-3">
        {tasks.map((task, i) => {
          const done = activities[`${lessonId}-${task.id}`];
          const isOpen = open === task.id;
          return (
            <div key={task.id} className="card overflow-hidden">
              <button onClick={() => setOpen(isOpen ? null : task.id)} className="flex w-full items-center gap-3 p-4 text-left sm:p-5" aria-expanded={isOpen}>
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold', done ? 'bg-emerald-100 text-emerald-700' : 'bg-gold-100 text-gold-700')}>
                  {done ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-snug">{tr(task.title, task.titleTe)}</span>
                  <span className="block text-xs text-navy-700/60">
                    {task.type === 'wordsearch' ? `${t('wordSearch')} · ${task.words.length}` : `${task.items.length} ${t('questions')}`}
                    {done ? ` · ${t('completed')}` : ''}
                  </span>
                </span>
                <ChevronDown className={cn('h-5 w-5 shrink-0 text-navy-700/50 transition-transform', isOpen && 'rotate-180')} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="border-t border-navy-900/5 p-4 sm:p-5">
                      {task.type === 'wordsearch' ? <WordSearch lessonId={lessonId} task={task} /> : <Practice lessonId={lessonId} task={task} />}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ---------------- Practice questions (from the workbook) ---------------- */
function Practice({ lessonId, task }: { lessonId: string; task: Extract<LessonTask, { type: 'practice' }> }) {
  const { tr } = useI18n();
  const t = useT();
  const { refresh } = useSession();
  const key = `bba-task:${lessonId}:${task.id}`;
  const [answers, setAnswers] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; }
  });
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const update = (i: number, v: string) => {
    const next = [...answers]; next[i] = v; setAnswers(next); setState('idle');
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const save = async () => {
    setState('saving');
    try {
      await saveActivityResult(lessonId, `${lessonId}-${task.id}`, { type: 'practice', answers, score: answers.filter((a) => a?.trim()).length, total: task.items.length });
      setState('saved'); refresh();
    } catch { setState('idle'); }
  };
  return (
    <div>
      <ol className="space-y-4">
        {task.items.map((it, i) => (
          <li key={i}>
            <p className="font-medium leading-snug"><span className="mr-1 text-gold-700">{i + 1}.</span>{tr(it.q, it.qTe)}</p>
            <textarea value={answers[i] ?? ''} onChange={(e) => update(i, e.target.value)} rows={2} maxLength={800}
              className="input mt-2 resize-y py-2.5 text-[15px]" placeholder={tr('Write your answer…', 'మీ జవాబు రాయండి…')} />
            <button onClick={() => setShown({ ...shown, [i]: !shown[i] })} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-gold-700">
              {shown[i] ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {shown[i] ? t('hideAnswer') : t('showAnswer')}
            </button>
            {shown[i] && <p className="mt-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{tr(it.a, it.aTe)}</p>}
          </li>
        ))}
      </ol>
      <button onClick={save} disabled={state === 'saving'} className="btn-navy mt-5 w-full sm:w-auto">
        {state === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : state === 'saved' ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
        {state === 'saved' ? t('saved') : t('saveAnswers')}
      </button>
    </div>
  );
}

/* ---------------- Word search (grid built from the workbook words) ---------------- */
type Cell = { r: number; c: number };
const DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1]] as const;

function buildGrid(words: string[], size: number, seedText: string) {
  let seed = 7;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 2 ** 32);
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placed: Record<string, Cell[]> = {};
  for (const raw of [...words].sort((a, b) => b.length - a.length)) {
    const w = raw.toUpperCase().replace(/[^A-Z]/g, '');
    if (w.length > size) continue;
    for (let attempt = 0; attempt < 400 && !placed[raw]; attempt++) {
      const [dr, dc] = DIRS[Math.floor(rand() * DIRS.length)];
      const r0 = Math.floor(rand() * size), c0 = Math.floor(rand() * size);
      const cells: Cell[] = [];
      let ok = true;
      for (let k = 0; k < w.length; k++) {
        const r = r0 + dr * k, c = c0 + dc * k;
        if (r < 0 || c < 0 || r >= size || c >= size || (grid[r][c] && grid[r][c] !== w[k])) { ok = false; break; }
        cells.push({ r, c });
      }
      if (ok) { cells.forEach((p, k) => (grid[p.r][p.c] = w[k])); placed[raw] = cells; }
    }
  }
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (!grid[r][c]) grid[r][c] = A[Math.floor(rand() * 26)];
  return { grid, placed };
}

function WordSearch({ lessonId, task }: { lessonId: string; task: Extract<LessonTask, { type: 'wordsearch' }> }) {
  const t = useT();
  const { tr } = useI18n();
  const { refresh } = useSession();
  const size = Math.max(task.size, 8);
  const { grid, placed } = useMemo(() => buildGrid(task.words, size, lessonId + task.id), [task, size, lessonId]);
  const words = task.words.filter((w) => placed[w]);
  const [found, setFound] = useState<string[]>([]);
  const [start, setStart] = useState<Cell | null>(null);
  const [flash, setFlash] = useState(false);
  const isFound = (r: number, c: number) => found.some((w) => placed[w].some((p) => p.r === r && p.c === c));

  const tap = (cell: Cell) => {
    if (!start) return setStart(cell);
    const hit = words.find((w) => {
      if (found.includes(w)) return false;
      const cs = placed[w]; const a = cs[0], b = cs[cs.length - 1];
      return (a.r === start.r && a.c === start.c && b.r === cell.r && b.c === cell.c) || (b.r === start.r && b.c === start.c && a.r === cell.r && a.c === cell.c);
    });
    setStart(null);
    if (hit) {
      const next = [...found, hit];
      setFound(next);
      if (next.length === words.length) {
        saveActivityResult(lessonId, `${lessonId}-${task.id}`, { type: 'wordsearch', score: next.length, total: words.length }).then(refresh).catch(() => undefined);
      }
    } else { setFlash(true); setTimeout(() => setFlash(false), 350); }
  };

  return (
    <div>
      <p className="mb-3 flex items-center gap-1.5 text-sm text-navy-700/80"><Search className="h-4 w-4" />
        {tr('Tap the first letter of a word, then its last letter.', 'పదంలోని మొదటి అక్షరం, తర్వాత చివరి అక్షరం నొక్కండి.')}</p>
      <motion.div animate={flash ? { x: [0, -5, 5, 0] } : {}} className="mx-auto grid w-full max-w-md select-none gap-[3px] rounded-2xl bg-navy-900 p-2"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}>
        {grid.map((row, r) => row.map((ch, c) => {
          const sel = start?.r === r && start?.c === c;
          return (
            <button key={`${r}-${c}`} onClick={() => tap({ r, c })}
              className={cn('aspect-square rounded-[5px] text-[clamp(11px,3.4vw,16px)] font-bold transition-colors',
                isFound(r, c) ? 'bg-gold-400 text-navy-950' : sel ? 'bg-emerald-400 text-navy-950' : 'bg-ivory text-navy-900 active:bg-gold-200')}>
              {ch}
            </button>
          );
        }))}
      </motion.div>
      <div className="mt-4 flex flex-wrap gap-2">
        {words.map((w) => (
          <span key={w} className={cn('chip text-xs', found.includes(w) ? 'bg-emerald-100 text-emerald-800 line-through' : 'bg-ivory-200 text-navy-800')}>{w}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="font-semibold tabular">{found.length}/{words.length} {t('found')}</span>
        <button className="btn-ghost btn-sm" onClick={() => { setFound([]); setStart(null); }}><RotateCcw className="h-3.5 w-3.5" /> {tr('Restart', 'మళ్ళీ')}</button>
      </div>
      {found.length === words.length && words.length > 0 && (
        <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-center font-semibold text-emerald-800">{tr('Well done! You found every word.', 'భలే! అన్ని పదాలు కనుగొన్నారు.')}</p>
      )}
    </div>
  );
}
