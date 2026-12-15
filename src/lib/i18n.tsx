import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'en' | 'te';
type I18n = { lang: Lang; setLang: (l: Lang) => void; toggle: () => void; tr: (en: string, te?: string | null) => string };

const Ctx = createContext<I18n | null>(null);
const KEY = 'bba-lang';

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return localStorage.getItem(KEY) === 'te' ? 'te' : 'en';
    } catch {
      return 'en';
    }
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle('lang-te', lang === 'te');
  }, [lang]);
  const value = useMemo<I18n>(() => {
    const setLang = (l: Lang) => {
      setLangState(l);
      try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
    };
    return {
      lang,
      setLang,
      toggle: () => setLang(lang === 'en' ? 'te' : 'en'),
      // Telugu when chosen and available; English otherwise.
      tr: (en, te) => (lang === 'te' && te ? te : en),
    };
  }, [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const c = useContext(Ctx);
  if (!c) throw new Error('useI18n outside LangProvider');
  return c;
}

/** Interface words used across the student pages. */
export const UI = {
  dashboard: ['Dashboard', 'డాష్‌బోర్డ్'],
  home: ['Home', 'హోమ్'],
  lessons: ['Lessons', 'పాఠాలు'],
  results: ['Results', 'ఫలితాలు'],
  scorecards: ['Scorecards', 'స్కోర్‌కార్డులు'],
  switch: ['Switch', 'మార్చు'],
  switchStudent: ['Switch Student', 'విద్యార్థిని మార్చు'],
  welcome: ['Welcome', 'స్వాగతం'],
  studentId: ['Student ID', 'విద్యార్థి ID'],
  lesson: ['Lesson', 'పాఠం'],
  memoryVerse: ['Memory verse', 'కంఠస్థ వచనం'],
  keyQuote: ['Key quote', 'ముఖ్య వాక్యం'],
  keyTruths: ['Key truths to remember', 'గుర్తుంచుకోవలసిన ముఖ్య సత్యాలు'],
  teluguNotes: ['Lesson in Telugu', 'తెలుగులో పాఠం'],
  dailyReadings: ['Daily readings', 'దినసరి పఠనాలు'],
  tasks: ['Workbook tasks', 'వర్క్‌బుక్ టాస్క్‌లు'],
  mockTest: ['Mock test', 'మాక్ టెస్ట్'],
  questions: ['questions', 'ప్రశ్నలు'],
  marks: ['marks', 'మార్కులు'],
  passMark: ['Pass mark', 'పాస్ మార్కు'],
  startTest: ['Start mock test', 'మాక్ టెస్ట్ ప్రారంభించు'],
  retakeTest: ['Retake mock test', 'మళ్ళీ టెస్ట్ రాయి'],
  takeTest: ['Take the mock test', 'మాక్ టెస్ట్ రాయండి'],
  markRead: ['Mark lesson as read', 'పాఠం చదివాను'],
  markedRead: ['Marked as read', 'చదివినట్టు గుర్తించబడింది'],
  allLessons: ['All lessons', 'అన్ని పాఠాలు'],
  best: ['Best', 'అత్యుత్తమం'],
  passed: ['Passed', 'పాస్'],
  revise: ['Revise', 'మళ్ళీ చదవండి'],
  notStarted: ['Not started', 'ప్రారంభించలేదు'],
  read: ['Read', 'చదివారు'],
  next: ['Next', 'తర్వాత'],
  previous: ['Previous', 'ముందు'],
  submit: ['Submit', 'సమర్పించు'],
  submitExam: ['Submit examination', 'పరీక్షను సమర్పించు'],
  review: ['Review', 'రివ్యూ'],
  marked: ['Marked', 'గుర్తించబడింది'],
  beginTest: ['Begin test', 'టెస్ట్ ప్రారంభించు'],
  resume: ['Resume saved attempt', 'సేవ్ చేసిన టెస్ట్ కొనసాగించు'],
  instructions: ['Examination instructions', 'పరీక్ష సూచనలు'],
  yourAnswer: ['Your answer', 'మీ జవాబు'],
  correctAnswer: ['Correct answer', 'సరైన జవాబు'],
  notAnswered: ['Not answered', 'జవాబు ఇవ్వలేదు'],
  typeAnswer: ['Type the missing word(s)', 'ఖాళీలో పదం రాయండి'],
  matchHelp: ['Match the item with the correct answer below.', 'కింద సరైన జవాబుతో జతపరచండి.'],
  trueWord: ['True', 'ఒప్పు'],
  falseWord: ['False', 'తప్పు'],
  answered: ['answered', 'జవాబిచ్చారు'],
  forReview: ['For review', 'రివ్యూ కోసం'],
  viewAnswers: ['View Answers', 'జవాబులు చూడు'],
  retake: ['Retake Test', 'మళ్ళీ రాయి'],
  nextLesson: ['Next Lesson', 'తర్వాతి పాఠం'],
  downloadPdf: ['Download PDF', 'PDF డౌన్‌లోడ్'],
  print: ['Print Scorecard', 'ప్రింట్'],
  pass: ['PASSED', 'పాస్ అయ్యారు'],
  revision: ['REVISION REQUIRED', 'మళ్ళీ చదవాలి'],
  correct: ['Correct', 'సరైనవి'],
  incorrect: ['Incorrect', 'తప్పులు'],
  unanswered: ['Unanswered', 'జవాబు లేనివి'],
  schedule: ['Curriculum schedule', 'పాఠ్య ప్రణాళిక'],
  search: ['Search lessons, Bible books, people…', 'పాఠాలు, బైబిల్ పుస్తకాలు వెతకండి…'],
  showAnswer: ['Show answer', 'జవాబు చూపు'],
  hideAnswer: ['Hide answer', 'జవాబు దాచు'],
  saveAnswers: ['Save my answers', 'నా జవాబులు సేవ్ చేయి'],
  saved: ['Saved', 'సేవ్ అయ్యింది'],
  wordSearch: ['Word search', 'పదాల వెతుకులాట'],
  found: ['found', 'కనుగొన్నారు'],
  completed: ['Completed', 'పూర్తయింది'],
} as const;

export function useT() {
  const { tr } = useI18n();
  return (k: keyof typeof UI) => tr(UI[k][0], UI[k][1]);
}

export function LangToggle({ dark = false }: { dark?: boolean }) {
  const { lang, setLang } = useI18n();
  const base = dark ? 'bg-ivory/10 ring-ivory/15' : 'bg-white ring-navy-900/10';
  return (
    <div role="group" aria-label="Language" className={`flex shrink-0 rounded-full p-0.5 text-xs font-bold ring-1 ${base}`}>
      {(['en', 'te'] as const).map((l) => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
          className={`rounded-full px-2.5 py-1 transition-colors ${lang === l ? 'bg-gold-500 text-navy-950' : dark ? 'text-ivory/70' : 'text-navy-700'}`}>
          {l === 'en' ? 'EN' : 'తె'}
        </button>
      ))}
    </div>
  );
}
