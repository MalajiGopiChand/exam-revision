#!/usr/bin/env node
// Compiles the authored lesson files in content/ into:
//   src/data/generated/catalog.json         – schedule + lesson summaries (public)
//   src/data/generated/lessons/<id>.json    – full lesson + questions WITHOUT answers (public)
//   api/_lib/generated/exam-bank.ts         – questions + answer keys, AES-encrypted (server only)
// The build fails if any lesson breaks the 25-question blueprint.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'content');
const lessonsDir = join(contentDir, 'lessons');
const outPublic = join(root, 'src', 'data', 'generated');
const outPublicLessons = join(outPublic, 'lessons');
const outServer = join(root, 'api', '_lib', 'generated');

const BLUEPRINT = { mcq: 10, fill: 5, match: 5, bible: 3, tf: 2 };
const errors = [];
const fail = (msg) => errors.push(msg);

// Deterministic shuffle so match options don't reveal the answer order.
function seededShuffle(items, seedText) {
  let seed = 0;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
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

// The authored lesson files contain the answers, so they are kept out of the public repository.
// Without them (e.g. on Vercel) the committed, already-built output is used as-is.
if (!existsSync(lessonsDir) || !readdirSync(lessonsDir).some((f) => f.endsWith('.json'))) {
  if (existsSync(join(outPublic, 'catalog.json')) && existsSync(join(outServer, 'exam-bank.ts'))) {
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

const schedule = existsSync(join(contentDir, 'schedule.json')) ? readJson(join(contentDir, 'schedule.json')) : [];
const files = existsSync(lessonsDir) ? readdirSync(lessonsDir).filter((f) => f.endsWith('.json')).sort() : [];

const publicLessons = [];
const serverBank = {};
const ids = new Set();

for (const file of files) {
  const L = readJson(join(lessonsDir, file));
  if (!L) continue;
  const where = `${file} (${L.id})`;
  for (const field of ['id', 'number', 'title', 'kind', 'summary', 'sections', 'questions', 'matchOptions']) {
    if (L[field] === undefined) fail(`${where}: missing "${field}"`);
  }
  if (ids.has(L.id)) fail(`${where}: duplicate lesson id`);
  ids.add(L.id);
  if (!Array.isArray(L.sections) || L.sections.length === 0) fail(`${where}: lesson has no reading sections`);

  const counts = { mcq: 0, fill: 0, match: 0, bible: 0, tf: 0 };
  const optionIds = new Set((L.matchOptions ?? []).map((o) => o.id));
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

    let display;
    switch (q.category) {
      case 'mcq':
      case 'bible':
        if (!Array.isArray(q.options) || q.options.length < 3) fail(`${qw}: needs at least 3 options`);
        if (!Number.isInteger(q.answer) || !q.options?.[q.answer]) fail(`${qw}: answer must be a valid option index`);
        if (new Set(q.options ?? []).size !== (q.options ?? []).length) fail(`${qw}: duplicate options`);
        display = q.options?.[q.answer];
        publicQuestions.push({ id: qid, category: q.category, prompt: q.prompt, options: q.options });
        break;
      case 'tf':
        if (typeof q.answer !== 'boolean') fail(`${qw}: true/false answer must be boolean`);
        display = q.answer ? 'True' : 'False';
        publicQuestions.push({ id: qid, category: 'tf', prompt: q.prompt });
        break;
      case 'fill': {
        const acc = Array.isArray(q.answer) ? q.answer : [q.answer];
        if (!acc.length || acc.some((a) => typeof a !== 'string' || !a.trim())) fail(`${qw}: fill answer must be text`);
        if (!q.prompt?.includes('____')) fail(`${qw}: fill prompt must contain ____`);
        display = acc[0];
        publicQuestions.push({ id: qid, category: 'fill', prompt: q.prompt });
        break;
      }
      case 'match':
        if (!optionIds.has(q.answer)) fail(`${qw}: match answer "${q.answer}" not in matchOptions`);
        if (usedMatch.has(q.answer)) fail(`${qw}: match option used twice`);
        usedMatch.add(q.answer);
        display = L.matchOptions?.find((o) => o.id === q.answer)?.text;
        publicQuestions.push({ id: qid, category: 'match', prompt: q.prompt });
        break;
    }
    key[qid] = {
      answer: q.answer,
      display: String(display ?? ''),
      explanation: q.explanation ?? '',
      ...(q.reference ? { reference: q.reference } : {}),
      ...(q.page !== undefined ? { page: q.page } : {}),
    };
  });

  for (const [cat, n] of Object.entries(BLUEPRINT)) {
    if (counts[cat] !== n) fail(`${where}: expected ${n} "${cat}" questions, found ${counts[cat]}`);
  }

  // Keep the blueprint order: MCQ, fill, match, bible, true/false.
  const order = ['mcq', 'fill', 'match', 'bible', 'tf'];
  publicQuestions.sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
  const matchOptions = seededShuffle(L.matchOptions ?? [], L.id);

  const { questions: _q, ...rest } = L;
  publicLessons.push({ ...rest, matchOptions, questions: publicQuestions });
  serverBank[L.id] = {
    number: L.number,
    title: L.title,
    questions: publicQuestions,
    matchOptions,
    key,
  };
}

if (Array.isArray(schedule)) {
  schedule.forEach((s) => {
    if (s.lessonId && !ids.has(s.lessonId)) fail(`schedule week ${s.week}: unknown lessonId ${s.lessonId}`);
  });
}

if (errors.length) {
  console.error(`\n✖ Content validation failed (${errors.length} problem${errors.length > 1 ? 's' : ''}):`);
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}

publicLessons.sort((a, b) => a.number - b.number);
rmSync(outPublicLessons, { recursive: true, force: true });
mkdirSync(outPublicLessons, { recursive: true });
mkdirSync(outServer, { recursive: true });

for (const l of publicLessons) writeFileSync(join(outPublicLessons, `${l.id}.json`), JSON.stringify(l));
const summaries = publicLessons.map(({ id, number, title, theme, date, kind, bibleReadings, summary, workbookPages }) => ({
  id, number, title, theme, date, kind, bibleReadings, summary, workbookPages,
}));
writeFileSync(join(outPublic, 'catalog.json'), JSON.stringify({ schedule, lessons: summaries }, null, 1));
const secret = sessionSecret();
if (!secret) {
  console.error('✖ ACADEMY_SESSION_SECRET is not set (in the environment or .env); it is needed to encrypt the answer keys.');
  process.exit(1);
}
// AES-256-GCM: the answer keys can sit in a public repo, readable only by the server that has the secret.
const key = createHash('sha256').update(`bba-answer-keys:${secret}`).digest();
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, iv);
const data = Buffer.concat([cipher.update(JSON.stringify(serverBank), 'utf8'), cipher.final()]);
const sealed = { v: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') };
writeFileSync(
  join(outServer, 'exam-bank.ts'),
  `// AUTO-GENERATED by scripts/build-content.mjs — encrypted answer keys (server only). Do not edit.\nconst sealed = ${JSON.stringify(sealed)};\nexport default sealed;\n`,
);

const totalQ = publicLessons.reduce((n, l) => n + l.questions.length, 0);
console.log(`✔ Content built: ${publicLessons.length} lessons, ${totalQ} questions, ${schedule.length} schedule entries`);
