# Bethel Bible Academy — Exam Revision

**THE BETHEL CHURCH – VIJAYAWADA · Senior Sunday School**

This is the revision and mock-test website for the Sunday School workbooks of 2026, in **English and Telugu** (EN/తె switch on every page).

| Workbook | Who can open it (AMS `classType`) | Lessons | Mock test |
|---|---|---|---|
| **Senior Work Book 2026** (`senior`) | Secondary | 26 teaching lessons + 8 missionary stories | 25 marks per lesson (10 per story), 30 min |
| **Juniors Work Book 2026** (`junior`) | Primary | one per story lesson | 15 marks, 20 min |

Each student sees only their own class's workbook; the server refuses a lesson from the other book. Students enter only their **full name and Student ID**. They don't need a password, PIN, email or OTP. They can then read every lesson, practise the memory verse and take a timed 25-mark mock test for each lesson. Answers are graded on the server, and the student gets a scorecard straight away.

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts
- **Backend:** Vercel serverless functions (`/api`) using Firebase Admin
- **Database / Auth:** Cloud Firestore (project `the-bethel-ams`). Students get signed server sessions; teachers use their AMS Firebase accounts
- **Hosting:** Vercel

---

## Features

| Area | What's included |
| --- | --- |
| Student entry | Full name + Student ID → **Start Learning & Mock Tests**. The server checks the AMS `students` register (`classType` must be Secondary) and returns a signed session that persists on the student's browser. **Switch Student** ends it on shared devices. |
| Lessons | A reading page for every lesson: story, Bible readings, memory verse, key truths, workbook pages, a memory-verse activity and a scroll-progress bar. There is also a schedule view of all curriculum entries. |
| Mock tests | 25 questions per lesson (10 MCQ · 5 fill-in · 5 match · 3 Bible reference · 2 true/false). It includes instructions, a configurable timer, a question palette, previous/next buttons, mark-for-review, autosave (device + Firestore), interactive matching, a submit confirmation and auto-submit at time-out. |
| Grading | Done **server-side** in `api/exam/submit.ts`. Answer keys are never sent to the browser. Every attempt is saved separately and never overwritten. |
| Scorecard | Shows name, roll, lesson, attempt number, maximum and obtained marks, correct/incorrect/unanswered counts, %, grade, pass/revision status, time taken, category-wise marks and date. Buttons: **Download PDF, Print, View Answers, Retake, Next Lesson**. |
| Dashboard | Completed and pending lessons, attempts, highest marks, average %, a progress chart and scorecard history. |
| Teachers | Search by name or roll number. Verify or unverify identities and add a note. Review every attempt with full answers. Export CSV or PDF class reports. Profiles that share a roll number are flagged. |
| Admins | Set the exam timer, pass marks and which AMS classes may sign in (default: Secondary). |

## Identity model (important)

- Students **do not sign in to Firebase**. This keeps the existing AMS rules untouched, because those rules let any Firebase-signed-in user read AMS data.
- `POST /api/academy/login` looks up the Student ID in the AMS `students` collection. It checks that `classType` is an allowed class (Secondary) and that the typed name matches the registered `name`. Initials, letter case and word order are ignored.
- On success the server creates a **new private practice profile** and returns an HMAC-signed session (60 days). All student reads and writes go through `/api/academy/*` with the Admin SDK.
- A name and Student ID never reopen another session's records. Teachers see every profile and can **Verify** results.

---

## Setup

### 1. Firebase Console (project `the-bethel-ams`)

1. **No Anonymous sign-in is needed.** Leave it off.
2. **Deploy `firestore.rules`.** It is your existing AMS ruleset with every original line unchanged, plus one new section (*15. BETHEL BIBLE ACADEMY*) added at the end. That section is also in `firebase/bible-academy.rules.snippet`, so you can paste it into the TheBethel repo's rules.

   ```bash
   npx firebase-tools deploy --only firestore:rules --project the-bethel-ams
   ```
   > ⚠️ If you deploy rules from the **TheBethel** repo later, include section 15 there too.

3. **Project settings → Service accounts → Generate new private key.** Keep the JSON file private and never commit it.

### 2. Vercel

| Setting | Value |
| --- | --- |
| Repository | `MalajiGopiChand/exam-revision` |
| Framework preset | Vite |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js | 22.x |

**Environment variables** (Project → Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | The whole service-account JSON (server only, **no** `VITE_` prefix). Required — sign-in and grading use it. |
| `ACADEMY_SESSION_SECRET` | **Required.** Signs student sessions and decrypts the answer keys. Use exactly the value from your private `.env`. |

The public Firebase web config is built in. You can override it with the `VITE_FIREBASE_*` variables listed in `.env.example`.

### 3. Teachers and admins

Teachers sign in at **`/staff/login`** with their existing **Bethel AMS** email and password. Any teacher approved in AMS (`teachers/{uid}` with `approvalState: "approved"`) has access. Admins are the same accounts as in AMS (`gop1@gmail.com`, `premkumartenali@gmail.com` or an `admin` custom claim).

---

## Development

```bash
npm install
npm run dev            # frontend at http://localhost:5173
npx vercel dev         # frontend + /api together (student sign-in needs this), with FIREBASE_SERVICE_ACCOUNT_JSON in .env
npm test               # grading, per-book content integrity and full API-flow tests
npm run test:rules     # Firestore security-rules tests (starts the emulator; needs Java)
npm run build          # validates content, type-checks, builds to dist/
```

## Lesson content

The site contains **all 38 written lessons** of the *Sunday School Workbook Senior 2024* (SENIORS FINAL.pdf), with the full lesson text, Bible readings, memory verses, dates and workbook page numbers. Each lesson has **25 mock-test questions** (10 MCQ, 5 fill-in, 5 match, 3 Bible reference, 2 true/false), and every question has an explanation and a page number. That makes **950 questions** in all. `content/schedule.json` lists all 52 curriculum weeks, including activity days, exam weeks and Christmas.

### Keeping the answers secret (public repository)

- `content/<book>/lessons/*.json` (book = `senior` or `junior`) are the authored, bilingual lesson files; `content/<book>/schedule.json` is the 52-week plan. They contain the answers, so they are **git-ignored** and must be kept privately.
- `npm run build` (`scripts/build-content.mjs`) checks every lesson against the blueprint and writes two kinds of output:
  - `src/data/generated/` — lesson pages and questions **without answers**. These are committed.
  - `api/_lib/generated/exam-bank.ts` — the answer keys, **AES-256-GCM encrypted** with `ACADEMY_SESSION_SECRET`. Only the Vercel server can decrypt them. This file is also committed.
- If the private `content/<book>/lessons` folders are missing (as on Vercel), the build uses the committed output.
- **Vercel's `ACADEMY_SESSION_SECRET` must be the same value that was used to build.** If it doesn't match, grading reports a clear configuration error.

To edit questions: put the lesson-source files in `content/<book>/lessons/`, edit them, run `npm run build` (with `.env` present), then commit the regenerated files.

<details>
<summary>Lesson file format</summary>

```jsonc
{
  "id": "lesson-03", "number": 3, "title": "…", "theme": "…", "date": "January 21",
  "kind": "teaching",               // story | missionary | teaching
  "bibleReadings": ["1 Peter 1:15-16"], "memoryVerse": { "text": "…", "reference": "…" },
  "workbookPages": [5, 6, 7], "summary": "…", "sections": [{ "heading": "…", "paragraphs": ["…"] }],
  "keyTruths": ["…"], "matchOptions": [{ "id": "m1", "text": "…" }],
  "questions": [
    { "category": "mcq",   "prompt": "…", "options": ["…"], "answer": 1, "explanation": "…", "page": 5 },
    { "category": "fill",  "prompt": "… ____ …", "answer": ["accepted", "alternatives"], "explanation": "…" },
    { "category": "match", "prompt": "Left item", "answer": "m1", "explanation": "…" },
    { "category": "bible", "prompt": "…", "options": ["…"], "answer": 0, "explanation": "…", "reference": "…" },
    { "category": "tf",    "prompt": "…", "answer": true, "explanation": "…" }
  ]
}
```
</details>

## Firestore structure

```
bibleAcademyStudents/{sessionId}                       profile (AMS name, Student ID, class), stats, identityVerified
bibleAcademyStudents/{sessionId}/lessonProgress/{lessonId}
bibleAcademyStudents/{sessionId}/mockTests/{attemptId}  in_progress → submitted (locked)
bibleAcademyStudents/{sessionId}/scorecards/{attemptId} server-written only
bibleAcademyStudents/{sessionId}/activityResults/{activityId}
bibleAcademySettings/exam                              durationMinutes, passMarks, allowedClasses (admin)
bibleAcademyLessons/{lessonId}                   optional mirror
bibleAcademyQuestionBanks/{lessonId}/questions/{questionId}
bibleAcademyPrivateAnswerKeys/{lessonId}/answers/{questionId}   no client access
```

Existing Bethel AMS collections are untouched. The server only *reads* `students` to check the Student ID and class.
