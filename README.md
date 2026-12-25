# QuizVerse

React (Vite) + Express + MongoDB quiz app with JWT auth and server-side scoring.

## Run
Requires Node 20+ and MongoDB (local or Atlas).

1. `cd server && npm install`
2. Copy `.env.example` to `.env`, then set `MONGO_URI` and `JWT_SECRET`
3. `npm run seed` (replaces all quizzes, creates the demo user)
4. `npm run dev` (API on port 5000)
5. In a second terminal: `cd client && npm install && npm run dev`
6. Open http://localhost:5173

Demo user: `demo@quizverse.dev` / `Demo@123`

Admin: `admin@quizverse.dev` / `Admin@123`

Levels: one level per 100 points.

Each attempt draws 10 questions (4 Easy, 4 Medium, 2 Hard) from a bank of 30 per category, unseen ones first. Re-run `npm run seed` after updating.

## Scoring
10 points per correct answer, plus up to 5 bonus points per correct answer for speed. Pass mark: 60%.

Daily Challenge: one scored attempt per day (India time), 20 points per correct answer. Three correct in a row earns +5 for each correct answer while the streak lasts.

## Features
Practice, Exam and Daily modes, 150 questions, admin panel, paginated history and leaderboard.

## Exam proctoring
Exam Mode and Daily Challenge use fullscreen and allow 3 warnings; the third auto submits. It is a browser-side deterrent: it cannot see a second device and can be bypassed by a technical user.
