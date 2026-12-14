import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Sparkles } from 'lucide-react';
import { saveActivityResult } from '../lib/studentData';

/** Rebuild the memory verse by tapping the words in order. Result is saved to activityResults. */
export function VerseActivity({ lessonId, text, reference, isQuote = false }: { lessonId: string; text: string; reference: string; isQuote?: boolean }) {
  const words = useMemo(() => text.replace(/\s+/g, ' ').trim().split(' '), [text]);
  const shuffled = useMemo(() => {
    const a = words.map((w, i) => ({ w, i }));
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, 0]);
  const [picked, setPicked] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [shake, setShake] = useState<number | null>(null);
  const done = picked.length === words.length;

  const pick = (idx: number) => {
    const expected = words[picked.length];
    if (words[idx] === expected) {
      const next = [...picked, idx];
      setPicked(next);
      if (next.length === words.length) {
        saveActivityResult(lessonId, `${lessonId}-memory-verse`, { type: 'memory-verse', mistakes, words: words.length }).catch(() => undefined);
      }
    } else {
      setMistakes((m) => m + 1);
      setShake(idx);
      setTimeout(() => setShake(null), 400);
    }
  };

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-2xl font-bold"><Sparkles className="h-5 w-5 text-gold-600" /> {isQuote ? 'Key quote activity' : 'Memory verse activity'}</h3>
        <button className="btn-ghost btn-sm" onClick={() => { setPicked([]); setMistakes(0); }}><RotateCcw className="h-3.5 w-3.5" /> Restart</button>
      </div>
      <p className="mt-1 text-sm text-navy-700/70">Tap the words in the right order to build {isQuote ? `the quote by ${reference}` : reference}.</p>
      <div className="mt-4 min-h-[64px] rounded-xl bg-ivory-200 p-4 font-display text-xl leading-relaxed">
        {picked.map((i, k) => (
          <motion.span key={k} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mr-1.5 inline-block">{words[i]}</motion.span>
        ))}
        {!done && <span className="inline-block h-5 w-0.5 animate-pulse bg-gold-600 align-middle" />}
      </div>
      <AnimatePresence mode="wait">
        {done ? (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="mt-4 rounded-xl bg-emerald-50 p-4 text-center text-emerald-800">
            <div className="font-display text-2xl font-bold">Well done!</div>
            <div className="text-sm">{mistakes === 0 ? 'Perfect — no mistakes.' : `Completed with ${mistakes} mistake${mistakes > 1 ? 's' : ''}.`} — {reference}</div>
          </motion.div>
        ) : (
          <motion.div key="words" className="mt-4 flex flex-wrap gap-2">
            {shuffled.map(({ w, i }) =>
              picked.includes(i) ? null : (
                <motion.button key={i} layout onClick={() => pick(i)}
                  animate={shake === i ? { x: [0, -6, 6, -4, 4, 0] } : {}}
                  className="rounded-lg bg-white px-3 py-2 text-sm font-medium shadow-card ring-1 ring-navy-900/10 transition-colors hover:bg-gold-100 active:scale-95">
                  {w}
                </motion.button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
