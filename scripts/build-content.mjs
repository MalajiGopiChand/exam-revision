#!/usr/bin/env node
// Compiles each workbook in content/<book>/ into:
//   src/data/generated/<book>/catalog.json       – schedule + lesson summaries (public)
//   src/data/generated/<book>/lessons/<id>.json  – lesson, tasks and questions WITHOUT answers (public)
//   api/_lib/generated/exam-bank.ts              – questions + answer keys for every book, AES-encrypted (server only)
// The build fails if any lesson breaks its question blueprint.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BOOK_IDS = ['senior', 'junior'];
const BLUEPRINTS = {
  senior: { mcq: 10, fill: 5, match: 5, bible: 3, tf: 2 },
  junior: { mcq: 6, fill: 3, match: 3, bible: 1, tf: 2 },
  story: { mcq: 5, fill: 2, match: 0, bible: 1, tf: 2 },
};
const ORDER = ['mcq', 'fill', 'match', 'bible', 'tf'];
const outServer = join(root, 'api', '_lib', 'generated');
const lessonDir = (b) => join(root, 'content', b, 'lessons');

// The authored lesson files contain the answers, so they are kept out of the public repository.
// Without them (e.g. on Vercel) the committed, already-built output is used as-is.
const haveSources = BOOK_IDS.some((b) => existsSync(lessonDir(b)) && readdirSync(lessonDir(b)).some((f) => f.endsWith('.json')));
if (!haveSources) {
  const ok = BOOK_IDS.every((b) => existsSync(join(root, 'src', 'data', 'generated', b, 'catalog.json')));
  if (ok && existsSync(join(outServer, 'exam-bank.ts'))) {
    console.log('✔ Using committed lesson content (private sources not present).');
    process.exit(0);
  }
}

function sessionSecret() {
  if (process.env.ACADEMY_SESSION_SECRET) return process.env.ACADEMY_SESSION_SECRET;
  const envFile = join(root, '.env');
  if (existsSync(envFile)) {
    const m = readFileSync(envFile, 'utf8').match(/^ACADEMY_SESSION_SECRET=(.+)$/m);
    if (m) return m[1].trim().replace(/^['"]|['"]$/g, '');
  }
  return null;
}

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);

function seededShuffle(items, seedText) {
  let seed = 0;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 2 ** 32);
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    fail(`${path}: ${e.message}`);
    return null;
  }
}

const serverBank = {};
const allIds = new Set();
const summary = [];

for (const book of BOOK_IDS) {
  const dir = lessonDir(book);
  const schedulePath = join(root, 'content', book, 'schedule.json');
  const schedule = existsSync(schedulePath) ? readJson(schedulePath) ?? [] : [];
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const publicLessons = [];
  let teMissing = 0;

  for (const file of files) {
    const L = readJson(join(dir, file));
    if (!L) continue;
    const where = `${book}/${file} (${L.id})`;
    for (const field of ['id', 'number', 'title', 'kind', 'summary', 'sections', 'questions', 'blueprint']) {
      if (L[field] === undefined) fail(`${where}: missing "${field}"`);
    }
    if (allIds.has(L.id)) fail(`${where}: duplicate lesson id`);
    allIds.add(L.id);
    const blueprint = BLUEPRINTS[L.blueprint];
    if (!blueprint) fail(`${where}: unknown blueprint "${L.blueprint}"`);
    if (!Array.isArray(L.sections) || L.sections.length === 0) fail(`${where}: lesson has no reading sections`);

    const counts = { mcq: 0, fill: 0, match: 0, bible: 0, tf: 0 };
    const matchOptions = L.matchOptions ?? [];
    const optionIds = new Set(matchOptions.map((o) => o.id));
    const usedMatch = new Set();
    const qids = new Set();
    const key = {};
    const publicQuestions = [];

    (L.questions ?? []).forEach((q, i) => {
      const qid = q.id ?? `${L.id}-q${String(i + 1).padStart(2, '0')}`;
      const qw = `${where} ${qid}`;
      if (qids.has(qid)) fail(`${qw}: duplicate question id`);
      qids.add(qid);
      if (!(q.category in counts)) return fail(`${qw}: unknown category "${q.category}"`);
      counts[q.category]++;
      if (!q.prompt?.trim()) fail(`${qw}: empty prompt`);
      if (!q.explanation?.trim()) fail(`${qw}: missing explanation`);
      if (!q.te?.prompt) teMissing++;
      const te = q.te ? { prompt: q.te.prompt, ...(q.te.options ? { options: q.te.options } : {}) } : undefined;
      let display, displayTe, accepted;
      switch (q.category) {
        case 'mcq':
        case 'bible':
          if (!Array.isArray(q.options) || q.options.length < 3) fail(`${qw}: needs at least 3 options`);
          if (!Number.isInteger(q.answer) || !q.options?.[q.answer]) fail(`${qw}: answer must be a valid option index`);
          if (new Set(q.options ?? []).size !== (q.options ?? []).length) fail(`${qw}: duplicate options`);
          if (q.te?.options && q.te.options.length !== q.options.length) fail(`${qw}: Telugu options must match English options`);
          display = q.options?.[q.answer];
          displayTe = q.te?.options?.[q.answer];
          publicQuestions.push({ id: qid, category: q.category, prompt: q.prompt, options: q.options, ...(te ? { te } : {}) });
          break;
        case 'tf':
          if (typeof q.answer !== 'boolean') fail(`${qw}: true/false answer must be boolean`);
          display = q.answer ? 'True' : 'False';
          displayTe = q.answer ? 'ఒప్పు' : 'తప్పు';
          publicQuestions.push({ id: qid, category: 'tf', prompt: q.prompt, ...(te ? { te } : {}) });
          break;
        case 'fill': {
          const acc = Array.isArray(q.answer) ? q.answer : [q.answer];
          const accTe = Array.isArray(q.answerTe) ? q.answerTe : q.answerTe ? [q.answerTe] : [];
          if (!acc.length || acc.some((a) => typeof a !== 'string' || !a.trim())) fail(`${qw}: fill answer must be text`);
          if (!q.prompt?.includes('____')) fail(`${qw}: fill prompt must contain ____`);
          if (q.te?.prompt && !q.te.prompt.includes('____')) fail(`${qw}: Telugu fill prompt must contain ____`);
          display = acc[0];
          displayTe = accTe[0];
          accepted = [...acc, ...accTe];
          publicQuestions.push({ id: qid, category: 'fill', prompt: q.prompt, ...(te ? { te } : {}) });
          break;
        }
        case 'match':
          if (!optionIds.has(q.answer)) fail(`${qw}: match answer "${q.answer}" not in matchOptions`);
          if (usedMatch.has(q.answer)) fail(`${qw}: match option used twice`);
          usedMatch.add(q.answer);
          display = matchOptions.find((o) => o.id === q.answer)?.text;
          displayTe = matchOptions.find((o) => o.id === q.answer)?.te;
          publicQuestions.push({ id: qid, category: 'match', prompt: q.prompt, ...(te ? { te } : {}) });
          break;
      }
      key[qid] = {
        answer: accepted ?? q.answer,
        display: String(display ?? ''),
        ...(displayTe ? { displayTe: String(displayTe) } : {}),
        explanation: q.explanation ?? '',
        ...(q.explanationTe ? { explanationTe: q.explanationTe } : {}),
        ...(q.reference ? { reference: q.reference } : {}),
        ...(q.page !== undefined ? { page: q.page } : {}),
      };
    });

    if (blueprint) {
      for (const [cat, n] of Object.entries(blueprint)) {
        if (counts[cat] !== n) fail(`${where}: expected ${n} "${cat}" questions, found ${counts[cat]}`);
      }
    }
    const tasks = L.tasks ?? [];
    tasks.forEach((t, i) => {
      if (!t.id || !t.type || !t.title) fail(`${where}: task ${i + 1} needs id, type and title`);
      if (t.type === 'wordsearch' && (!Array.isArray(t.words) || t.words.length < 3)) fail(`${where}: word search ${t.id} needs words`);
      if (t.type === 'practice' && (!Array.isArray(t.items) || !t.items.length)) fail(`${where}: practice task ${t.id} needs items`);
    });

    publicQuestions.sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
    const shuffled = seededShuffle(matchOptions, L.id);
    const { questions: _q, ...rest } = L;
    publicLessons.push({ ...rest, book, tasks, matchOptions: shuffled, questions: publicQuestions });
    serverBank[L.id] = { book, number: L.number, title: L.title, titleTe: L.titleTe, questions: publicQuestions, matchOptions: shuffled, key };
  }

  const ids = new Set(publicLessons.map((l) => l.id));
  schedule.forEach((s) => {
    if (s.lessonId && !ids.has(s.lessonId)) fail(`${book} schedule week ${s.week}: unknown lessonId ${s.lessonId}`);
  });
  if (teMissing) warnings.push(`${book}: ${teMissing} question(s) without Telugu`);

  publicLessons.sort((a, b) => a.number - b.number);
  const outPublic = join(root, 'src', 'data', 'generated', book);
  rmSync(outPublic, { recursive: true, force: true });
  mkdirSync(join(outPublic, 'lessons'), { recursive: true });
  for (const l of publicLessons) writeFileSync(join(outPublic, 'lessons', `${l.id}.json`), JSON.stringify(l));
  const summaries = publicLessons.map((l) => ({
    id: l.id, book, number: l.number, title: l.title, titleTe: l.titleTe, theme: l.theme, date: l.date, kind: l.kind,
    bibleReadings: l.bibleReadings, summary: l.summary, summaryTe: l.summaryTe, workbookPages: l.workbookPages,
    questionCount: l.questions.length, taskCount: l.tasks.length,
  }));
  writeFileSync(join(outPublic, 'catalog.json'), JSON.stringify({ book, schedule, lessons: summaries }, null, 1));
  summary.push(`${book}: ${publicLessons.length} lessons, ${publicLessons.reduce((n, l) => n + l.questions.length, 0)} questions, ${publicLessons.reduce((n, l) => n + l.tasks.length, 0)} tasks, ${schedule.length} weeks`);
}

if (errors.length) {
  console.error(`\n✖ Content validation failed (${errors.length} problem${errors.length > 1 ? 's' : ''}):`);
  errors.slice(0, 60).forEach((e) => console.error('  - ' + e));
  process.exit(1);
}

const secret = sessionSecret();
if (!secret) {
  console.error('✖ ACADEMY_SESSION_SECRET is not set (in the environment or .env); it is needed to encrypt the answer keys.');
  process.exit(1);
}
mkdirSync(outServer, { recursive: true });
// AES-256-GCM: the answer keys can sit in a public repo, readable only by the server that has the secret.
const aesKey = createHash('sha256').update(`bba-answer-keys:${secret}`).digest();
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', aesKey, iv);
const data = Buffer.concat([cipher.update(JSON.stringify(serverBank), 'utf8'), cipher.final()]);
const sealed = { v: 2, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') };
writeFileSync(
  join(outServer, 'exam-bank.ts'),
  `// AUTO-GENERATED by scripts/build-content.mjs — encrypted answer keys (server only). Do not edit.\nconst sealed = ${JSON.stringify(sealed)};\nexport default sealed;\n`,
);
warnings.forEach((w) => console.warn('⚠ ' + w));
summary.forEach((s) => console.log('✔ ' + s));
