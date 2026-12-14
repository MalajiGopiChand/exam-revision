# Bethel Bible Academy — Exam Revision

**THE BETHEL CHURCH – VIJAYAWADA · Senior Sunday School**

This is the revision and mock-test website for the Senior Sunday School. Students enter only their **full name and roll number**. They don't need a password, PIN, email or OTP. They can then read every lesson, practise the memory verse and take a timed 25-mark mock test for each lesson. Answers are graded on the server, and the student gets a scorecard straight away.

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts
- **Backend:** Vercel serverless functions (`/api`) using Firebase Admin
- **Database / Auth:** Cloud Firestore and Firebase Anonymous Auth (project `the-bethel-ams`)
- **Hosting:** Vercel

---

## Features

| Area | What's included |
| --- | --- |
| Student entry | Full name + roll number → **Start Learning & Mock Tests**. Anonymous Firebase auth runs in the background. The session persists on the student's own browser. **Switch Student** signs the previous session out on shared devices. |
| Lessons | A reading page for every lesson: story, Bible readings, memory verse, key truths, workbook pages, a memory-verse activity and a scroll-progress bar. There is also a schedule view of all curriculum entries. |
| Mock tests | 25 questions per lesson (10 MCQ · 5 fill-in · 5 match · 3 Bible reference · 2 true/false). It includes instructions, a configurable timer, a question palette, previous/next buttons, mark-for-review, autosave (device + Firestore), interactive matching, a submit confirmation and auto-submit at time-out. |
| Grading | Done **server-side** in `api/exam/submit.ts`. Answer keys are never sent to the browser. Every attempt is saved separately and never overwritten. |
| Scorecard | Shows name, roll, lesson, attempt number, maximum and obtained marks, correct/incorrect/unanswered counts, %, grade, pass/revision status, time taken, category-wise marks and date. Buttons: **Download PDF, Print, View Answers, Retake, Next Lesson**. |
| Dashboard | Completed and pending lessons, attempts, highest marks, average %, a progress chart and scorecard history. |
| Teachers | Search by name or roll number. Verify or unverify identities and add a note. Review every attempt with full answers. Export CSV or PDF class reports. Profiles that share a roll number are flagged. |
| Admins | Set the exam timer and pass marks. Import or remove students on the private roster (CSV). |

## Identity model (important)

- Each student session is a separate **anonymous Firebase UID**. Names and roll numbers are **never** used as credentials. Typing someone else's name and roll number creates a *new* practice profile. It never opens the other student's records.
- Profiles start as **practice profiles** (`identityVerified: false`). Only teachers can verify them.
- The roster check (`/api/student/roster-check`) runs on the server. It stores only a `rosterMatched` true/false flag. The roster itself is never sent to students.
- Without a password, a student can't recover their profile on another device. Their scorecards remain visible to teachers.

---

## Setup

### 1. Firebase Console (project `the-bethel-ams`)

1. **Authentication → Sign-in method → Anonymous → Enable.**
2. **Deploy the merged Firestore rules in `firestore.rules`.** Firestore has one ruleset per project, so this file is the full Bethel AMS ruleset with two changes:
   - Bible Academy collections are added.
   - `isAuthenticated()` / `isOwner()` now exclude anonymous sign-ins. **Without this change, enabling Anonymous Auth would let any student read AMS chats, homeworks and students.**

   ```bash
   npx firebase-tools deploy --only firestore:rules --project the-bethel-ams
   ```
   > ⚠️ Copy this same `firestore.rules` into the **TheBethel** repo too. Otherwise a later rules deploy from that repo would remove the Bible Academy rules and the anonymous-user protection.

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
| `FIREBASE_SERVICE_ACCOUNT_JSON` | The whole service-account JSON (server only, **no** `VITE_` prefix) |

The public Firebase web config is built in. You can override it with the `VITE_FIREBASE_*` variables listed in `.env.example`.

### 3. Teachers and admins

Teachers sign in at **`/staff/login`** with their existing **Bethel AMS** email and password. Any teacher approved in AMS (`teachers/{uid}` with `approvalState: "approved"`) has access. Admins are the same accounts as in AMS (`gop1@gmail.com`, `premkumartenali@gmail.com` or an `admin` custom claim).

---

## Development

```bash
npm install
npm run dev            # frontend at http://localhost:5173
npx vercel dev         # (optional) frontend + /api together, needs FIREBASE_SERVICE_ACCOUNT_JSON in .env
npm test               # grading + content-integrity tests
npm run test:rules     # Firestore security-rules tests (starts the emulator; needs Java)
npm run build          # validates content, type-checks, builds to dist/
```

## Lesson content

Lessons are authored as JSON in `content/lessons/NN.json`. The year's curriculum is in `content/schedule.json`. `npm run build` runs `scripts/build-content.mjs`, which **fails the build** if any lesson breaks the blueprint (exact category counts, valid answers, explanations present, etc.). It produces:

- `src/data/generated/` — the public lesson pages and questions, with **no answers**
- `api/_lib/generated/exam-bank.ts` — answer keys, imported only by the server function

<details>
<summary>Lesson file format</summary>

```jsonc
{
  "id": "lesson-01",
  "number": 1,
  "title": "…",
  "theme": "…",
  "date": "2027-01-03",
  "kind": "story",                  // story | missionary | teaching
  "bibleReadings": ["Genesis 6:9-22"],
  "memoryVerse": { "text": "…", "reference": "…" },
  "workbookPages": [4, 5],
  "summary": "One or two sentences.",
  "sections": [{ "heading": "…", "paragraphs": ["…"] }],
  "keyTruths": ["…"],
  "matchOptions": [{ "id": "m1", "text": "…" }],      // shuffled at build time
  "questions": [
    { "category": "mcq",   "prompt": "…", "options": ["…","…","…","…"], "answer": 1, "explanation": "…", "reference": "…", "page": 4 },
    { "category": "fill",  "prompt": "… ____ …", "answer": ["accepted", "alternatives"], "explanation": "…" },
    { "category": "match", "prompt": "Left item", "answer": "m1", "explanation": "…" },
    { "category": "bible", "prompt": "…", "options": ["…"], "answer": 0, "explanation": "…", "reference": "…" },
    { "category": "tf",    "prompt": "…", "answer": true, "explanation": "…" }
  ]
}
```
</details>

`npm run seed:firestore` optionally mirrors the lessons into `bibleAcademyLessons`, `bibleAcademyQuestionBanks` and `bibleAcademyPrivateAnswerKeys`, so you can browse them in the Firebase Console.

> Answer keys sit in this repository's `content/` folder. **Keep the GitHub repository private** so students can't read them.

## Firestore structure

```
bibleAcademyStudents/{uid}                       profile, stats, identityVerified, rosterMatched
bibleAcademyStudents/{uid}/lessonProgress/{lessonId}
bibleAcademyStudents/{uid}/mockTests/{attemptId}  in_progress → submitted (locked)
bibleAcademyStudents/{uid}/scorecards/{attemptId} server-written only
bibleAcademyStudents/{uid}/activityResults/{activityId}
bibleAcademyRoster/{ROLL}                        private roster (staff only)
bibleAcademySettings/exam                        durationMinutes, passMarks (admin)
bibleAcademyLessons/{lessonId}                   optional mirror
bibleAcademyQuestionBanks/{lessonId}/questions/{questionId}
bibleAcademyPrivateAnswerKeys/{lessonId}/answers/{questionId}   no client access
```

Existing Bethel AMS collections are untouched.
