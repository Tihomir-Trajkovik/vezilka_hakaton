# EduAI

## Integrated language and mentor update

`main` combines `jazik-update` and `vezilka-mentor`: Macedonian, Albanian, and English language selection and profile controls; estimated grades and exam-readiness indicators; course-grounded tutor conversations; four-way peer/teacher networking; saved chats and floating direct messages. Top breadcrumbs have been removed while retaining the sidebar and mobile navigation.

The merged regression suite checks all three content languages, server-side grading, teacher/student networking, networking opt-out, conversation isolation, and unread messages. Readiness grades are estimates based on quiz history, not certified exam predictions. Live AI still requires server credentials.

A bilingual educational application for Macedonian and Albanian classrooms. React + TypeScript frontend, Express API, persistent SQLite database, and a server-side Qwen integration through an OpenAI-compatible endpoint.

## Run locally

Requires **Node.js 24 or newer** (the database uses `node:sqlite`).

```sh
npm install
npm run build
npm start
```

Open **http://localhost:3001**. Choose **Explore as teacher** or **I am a student** on the landing page. The actual buttons follow your selected language. No credentials are required for the shared demo accounts. You can also register separate teacher or student accounts.

On this Windows workspace, a portable Node.js runtime is available. Run:

```powershell
.\start.ps1
```

The script builds when `dist` is absent and starts the app. Stop it with Ctrl+C. It uses an installed Node.js when available, otherwise the workspace's portable runtime.

For frontend development, run these in separate terminals:

```sh
npm run server
npm run dev
```

Vite proxies `/api` to port 3001. In production-style local mode, Express serves the built frontend and API together. The server binds to loopback by default.

## Enable Qwen

Copy `.env.example` to `.env` and configure:

```dotenv
LITELLM_BASE_URL=https://your-provider.example/v1
LITELLM_API_KEY=your-secret-key
QWEN_MODEL=your-qwen-model-id
```

Restart the server. `LITELLM_BASE_URL` must be the API root, including `/v1` if your provider needs it; the application appends `/chat/completions`. The endpoint must support chat completions and JSON-object response mode. API credentials are read only by the server and never sent to the browser.

Without credentials, or if the upstream request times out, fails, or returns an invalid structure, EduAI uses **explicitly labeled demo content**. These are authored subject examples, not AI-generated adaptations of arbitrary topics. The demo covers quadratic equations, Python loops, photosynthesis, and the Industrial Revolution in both languages. Configured AI receives the selected topic, education level, year, duration, difficulty, curriculum, and additional instructions. Live provider calls require your own credentials and have not been verified with a real provider.

## Demonstration walkthrough

1. Enter the teacher demo. The three seeded courses each have Macedonian and Albanian materials. Dashboard statistics reflect actual stored data; initial quiz history is empty.
2. Open **AI Teaching Assistant**, choose a course and language, enter a topic, and generate a package. New packages are saved as private drafts.
3. Review the lesson, exercises, quiz, and study notes. Edit text and quiz answers, save changes, or regenerate a section. Share the package with the course.
4. Use Settings to log out. Enter the student demo, which is enrolled in the three seeded courses. Shared materials are now visible; drafts are not.
5. Complete a quiz or the short practice exercise. The server grades responses, returns explanations, and records score, time, answers, and difficulty.
6. Open **My learning path**. Personalized practice uses the last five results for that course: below 60% → beginner; 60–84% → intermediate; at least two results averaging 85% or higher → advanced. Demo practice varies the question set and homework; live AI receives the difficulty and recent performance summary.
7. Switch the language or theme. Register another student to test course enrollment and isolated progress.

## Features

- Responsive teacher/student dashboards, mobile navigation, dark mode, language selection, and course search.
- Salted scrypt password hashes, expiring opaque server-side sessions, HttpOnly cookies, same-origin mutation checks, rate limits, and server-enforced role/ownership checks.
- Bilingual course creation and editing; student enrollment and withdrawal.
- Curriculum paste and UTF-8 `.txt` / `.md` uploads (up to 100 KB, first 16,000 characters). PDF/DOCX import is not implemented.
- Structured lesson plans, exercises with teacher solutions, mixed-format quizzes, study notes, editing, individual section regeneration, and course sharing.
- PDF export through the browser's **Print → Save as PDF** dialog; exports the currently selected section. The print view omits application controls.
- Server-side weighted quiz grading and short exercise submissions; teacher analytics, progress charts, course mastery indicators, repeated-error counts, and adaptive recommendations.
- Private personalized practice packages are accessible only to the assigned student and course owner.
- Role-aware chat with guided hints and bilingual, labeled demo fallback.
- Teachers can pause/reactivate students enrolled in their courses; pausing invalidates existing sessions.
- Profile and language preferences, local theme preference, validation, loading, empty, and error states.

## Architecture

```text
src/App.tsx           Application shell, authentication, and dashboard
src/pages/           Teaching, courses, personalized learning, and analytics
src/components/      Shared UI components and visual building blocks
src/types.ts          Shared frontend models and API client
src/styles.css        Responsive design system and print styles
server/app.mjs        HTTP routes, authorization, grading, and validation
server/db.mjs         SQLite schema, seed data, password and progress helpers
server/ai.mjs         Provider integration, schema validation, and fallback
server/demo.mjs       Authored bilingual educational examples
tests/app.test.mjs    Integration and security regression tests
```

The database is created automatically at `data/eduai.sqlite`. Set `DATABASE_PATH` to change its location. SQLite WAL mode and prepared SQL statements are used. Stop the server before backing up the database and its companion WAL/SHM files. PostgreSQL/Supabase were suggested in the brief; SQLite was chosen to make the hackathon prototype run without a separate service.

## Verification

```sh
npm run build
npm test
```

Tests use an isolated in-memory database and cover the teacher-to-student lifecycle, authentication, enrollment, data isolation, grading, recommendations, and bilingual fallback. They do not require API keys.

## Prototype boundaries

- The brief says three roles but defines two. EduAI implements **Teacher** and **Student**, with user management assigned to teachers.
- Public teacher registration and shared demo accounts are intentional for local demonstration. Before public deployment, disable demo endpoints, require teacher invitations, add email verification/recovery, and use HTTPS with `COOKIE_SECURE=true`.
- Recommendations use transparent rules and course-level recent performance, not a trained learner model. The seeded courses each demonstrate one topic. Short answers use normalized exact matching, suitable for numbers or single terms; free-form essay grading is not supported. Timing is client-reported and not suitable for high-stakes assessment.
- The app provides generated content, not curriculum certification. Teachers should review materials before sharing. Demo responses have a visible explanation of their limits.
- No external email, school roster integrations, or cloud deployment are configured.

Implementation references: [Node SQLite API](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html), [Vite setup](https://vite.dev/guide/).
