# EduAI — Trustworthy AI Curriculum Tutor, Exam Readiness & Academic Networking

**EduAI** is a trilingual (**Macedonian · Albanian · English**) AI education platform built for **AJ HACK · VEZILKA Hackathon 2026** (Theme 1: *AI in Education* + Bonus Theme 11: *Trustworthy and Responsible AI*).

It connects **Teachers** and **Students** through a curriculum-grounded AI learning assistant, transparent exam readiness grading, and an AI Networking "middleman" that builds a living, editable academic profile from tutor conversations to match peers and mentors.

---

## Core Capabilities

### 1. Teacher Studio → AI Assistant → Student Flow
- **Trilingual Curriculum Authoring (`МК` / `SQ` / `EN`)**: Teachers create courses, upload any curriculum/exam document (up to **50 MB** — `.pdf` parsed via `unpdf` with VEZILKA **`paddleocr-v8`** OCR fallback for scanned PDFs/images, plus `.txt`, `.md`, `.csv`, and other file types), and generate complete 4-part teaching packages (`lesson`, `exercises` with hidden teacher solutions, `notes`, and `quiz`) using **`qwen4-N`**.
- **Drafts & Answer Protection**: Packages start as private drafts (`shared = 0`) invisible to students until shared. When shared, quiz answers, explanations, and teacher solutions (`## Решенија за наставникот` / `## Zgjidhje për mësuesin` / `## Teacher Solutions`) are stripped server-side before reaching students.
- **Edit, Regenerate & Export**: Teachers can edit any section or quiz question, regenerate individual sections, and export cleanly via **Print → Save as PDF**.

### 2. Trustworthy Grounded AI Tutor
- **Adapts to Teacher Exam Material**: Retrieves the student's shared course materials — including uploaded PDF/text syllabi, lesson plans, study notes, and exam quiz question focus (without ever spoiling verbatim quiz answers) — plus the student's live exam readiness and recent mistakes.
- **Inline Source Citations & Trust Badges**: Every tutor response renders rich Markdown (bold, italics, lists, code blocks, math) alongside a grounding badge (*Grounded in Teacher Curriculum*, *Partially Grounded*, or *Beyond Curriculum · Advanced Mentorship Signal*) and expandable **Cited Teacher Sources**.
- **Socratic vs. Direct Mode**: Students can switch between step-by-step Socratic guidance and direct study explanations.
- **Saved Conversations Panel**: All AI tutor conversations persist in SQLite per user and appear in a right-side **Saved Conversations** sidebar for instant reload, continuation, or deletion.

### 3. Exam Readiness Meter & Server-Side Grading
- **Weighted Server-Side Grading**: Grades full quizzes and short exercises server-side using Unicode-normalized matching and weighted point totals, returning immediate per-question explanations.
- **Live Exam Readiness Gauge (`0–100%` + Grade `5–10`)**: Tracks the last 5 attempts per course to estimate exam readiness (`<50% = 5`, `50–59% = 6`, `60–69% = 7`, `70–79% = 8`, `80–89% = 9`, `90–100% = 10`, exam-ready at `>=65%`) and adapts personalized practice difficulty (`beginner` / `intermediate` / `advanced`).

### 4. AI Networking ("Middleman") & Floating Direct Messages
- **Living Personal Profile Summary**: During tutor chats, the assistant incrementally updates a concise, transparent `profile_summary`, plus `interests`, `help_needs`, and `beyond_curriculum` curiosity tags, and embeds the profile using VEZILKA's **`qwen3-embedding-0.6b`** (512-dim).
- **Theme 11 Privacy & Control**: Raw chat transcripts remain strictly private — only the brief summary and tags are used for matching, and users can view, edit, or opt out (`networking_opt_in`) anytime.
- **4-Way Smart Matchmaker**:
  1. **Peer Knowledge Exchange (`peer_help`)** — matches weak topics/courses with high-mastery peers (with **Mutual Swap** detection).
  2. **Shared Personal Interests (`shared_interest`)** — combines tag overlap and `qwen3-embedding-0.6b` profile similarity.
  3. **Teacher Support (`teacher_support`)** — connects struggling students with the course teacher for targeted pointers.
  4. **Teacher Advanced Mentorship (`teacher_advanced`)** — connects students seeking knowledge *beyond the curriculum* with mentoring teachers.
- **AI-Drafted Intros & Instagram-Style Floating Messages**: Generates warm contextual intro messages using both users' summaries and includes a bottom-right **Floating Messages Dock** with live unread counts, incoming message popups, and inline replies from any page.

---

## VEZILKA Models Used

| Model | Purpose | Reliability & Compliance |
|---|---|---|
| `qwen4-N` (e.g. `qwen4-8`) | Curriculum package generation, grounded Socratic tutoring, incremental living profile summary, AI intro drafting | Per-model 1-in-flight queue, `max_tokens: 32768`, `reasoning_effort: "low"`, `<think>` stripping, output normalization, labeled demo fallback |
| `qwen3-embedding-0.6b` | 512-dim semantic embeddings for student/teacher profile matching | Per-model queue + deterministic 512-dim local fallback |
| `paddleocr-v8` | OCR fallback (`POST /v1/ocr`) for scanned PDFs and uploaded images | Per-model queue + graceful fallback |

---

## Run Locally

Requires **Node.js 24+** (uses built-in `node:sqlite`).

```sh
cp .env.example .env
# Fill in LITELLM_BASE_URL, LITELLM_API_KEY, and QWEN_MODEL from your team Discord channel

npm install
npm run build
npm start
```

Open **`http://localhost:3001`** and click **Explore as teacher** or **I am a student** (1-click demo accounts require no password, or register new teacher/student accounts).

For hot-reload frontend development, run in two terminals:

```sh
npm run server
npm run dev
```

Windows shortcut:

```powershell
.\start.ps1
```

---

## Deploy on RepoRun

This repository includes RepoRun-compliant configuration for the `ajhak` workspace (`1.5 CPU`, `1536m RAM`, `access: type: team`, persistent SQLite in `./.stack-data:/app/data`):

- [Dockerfile](Dockerfile)
- [docker-compose.yml](docker-compose.yml)
- [stack.yml](stack.yml)

Steps:
1. Add your RepoRun stack's **SSH deploy key** (read-only) in GitHub repository settings.
2. Connect the repo via SSH URL (`git@github.com:Tihomir-Trajkovik/vezilka_hakaton.git`) on branch `main`.
3. Set `LITELLM_API_KEY`, `QWEN_MODEL`, and `LITELLM_BASE_URL` in **Stack → Environment**.
4. Click **Validate**, then **Deploy**, and verify `/api/health`.

---

## Architecture

```text
src/
  App.tsx                        Shell, auth, dashboard, trilingual UI (MK/SQ/EN), dark mode
  pages/Teaching.tsx             AI Teaching Assistant generator, 50MB file/PDF upload, editor, quiz
  pages/Learning.tsx             Grounded AI Tutor + saved chats sidebar, Learning Path, Analytics
  pages/Networking.tsx           Living AI profile summary editor, 4-way matchmaker, full inbox
  pages/Courses.tsx              Course management, enrollment, and shared material library
  components/ReadinessGauge.tsx  Radial SVG Exam Readiness Meter (0-100% & grade 5-10)
  components/FloatingMessages.tsx Bottom-right Instagram-style Messages dock & live unread popup
  components/ui.tsx              Rich Markdown renderer (<Formatted>) and shared UI primitives
  styles.css                     Responsive light/dark design system and print styles
server/
  index.mjs                      HTTP server entry point (HOST/PORT configurable)
  app.mjs                        Express 5 API, sessions/CSRF/rate limits, grading, uploads, chat, network
  db.mjs                         node:sqlite schema, migrations, trilingual seed data, mastery helpers
  ai.mjs                         LiteLLM client (qwen4-N, qwen3-embedding-0.6b, paddleocr-v8) & RAG
  network.mjs                    Living profile embeddings, readiness calculator, 4-way matchmaker
  demo.mjs                       Labeled trilingual demo fallbacks
tests/
  app.test.mjs                   20 automated integration, security, upload, grading & networking tests
```

---

## Verification

```sh
npm run build
npm test
```

Runs TypeScript checks, production Vite bundling, and **20 automated integration tests** (in-memory SQLite, zero external API keys required) covering authentication, CSRF/role isolation, trilingual workflows (`mk`/`sq`/`en`), PDF/image/CSV raw uploads, grounded curriculum + quiz-focus tutoring, living profile summaries, 4-way networking, saved chats, and unread direct messages.

---

## Prototype Notes

- Readiness grades (`5–10`) are estimates based on recent quiz history, not certified exam predictions.
- Demo accounts and public registration are enabled for hackathon evaluation; before production rollout, disable `/api/auth/demo`, enforce teacher invitations, and run behind HTTPS with `COOKIE_SECURE=true` (preconfigured in `docker-compose.yml`).
