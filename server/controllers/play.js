import jwt from 'jsonwebtoken';
import { createHash, randomUUID } from 'node:crypto';
import { Quiz, Attempt, Session } from '../models/index.js';
import { fail } from '../middleware/index.js';
import { pickQuestions, shuffle } from '../utils/pick.js';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const dailyDone = (user, date) => Attempt.findOne({ user, daily: date }).select('_id').lean();
const allQuestions = async () => (await Quiz.find().select('questions').lean()).flatMap((q) => q.questions);

// Same date gives the same set for everyone
function dailySet(bank, date) {
  const key = (q) => createHash('sha256').update(date + q._id).digest('hex');
  const sorted = [...bank].sort((a, b) => key(a).localeCompare(key(b)));
  const picked = [['Easy', 4], ['Medium', 4], ['Hard', 2]].flatMap(([l, n]) => sorted.filter((q) => q.difficulty === l).slice(0, n));
  return [...picked, ...sorted.filter((q) => !picked.includes(q))].slice(0, 10);
}

export async function daily(req, res) {
  const date = today();
  res.json({ date, attempt: (await dailyDone(req.user._id, date))?._id ?? null });
}

export async function start(req, res) {
  const { id } = req.params;
  const kind = req.query.mode === 'practice' ? 'practice' : 'exam';
  const date = today();
  let quiz, picked;
  if (id === 'daily') {
    const done = await dailyDone(req.user._id, date);
    if (kind === 'exam' && done) throw fail(409, 'You already played today’s challenge');
    if (kind === 'practice' && !done) throw fail(403, 'Finish today’s challenge in Exam Mode first');
    quiz = { title: 'Daily Challenge', timeLimit: 300 };
    picked = dailySet(await allQuestions(), date);
  } else {
    quiz = await Quiz.findById(id).lean();
    if (!quiz) throw fail(404, 'Quiz not found');
    const past = await Attempt.find({ user: req.user._id, quiz: id }).sort('-createdAt').limit(20).select('review.questionId').lean();
    picked = pickQuestions(quiz.questions, past.map((a) => a.review.map((r) => String(r.questionId))));
  }
  const items = picked.map((q) => [String(q._id), shuffle([0, 1, 2, 3])]);
  const startToken = jwt.sign({ kind, quiz: id, date, items, user: req.user.id, nonce: randomUUID(), start: Date.now() },
    process.env.JWT_SECRET, { expiresIn: '1d' });
  res.json({
    title: quiz.title, timeLimit: quiz.timeLimit, total: picked.length, startToken,
    questions: picked.map((q, i) => ({ text: q.text, difficulty: q.difficulty, options: items[i][1].map((n) => q.options[n]) })),
  });
}

function session(req, kind) {
  let t;
  try { t = jwt.verify(req.body.startToken, process.env.JWT_SECRET); } catch { throw fail(400, 'Invalid quiz session'); }
  if (t.user !== req.user.id || t.kind !== kind) throw fail(400, 'Invalid quiz session');
  return t;
}

// Questions as this player saw them, with the answer index after shuffling
async function resolve(items) {
  const byId = new Map((await allQuestions()).map((q) => [String(q._id), q]));
  return items.map(([id, order]) => {
    const q = byId.get(id);
    if (!q) throw fail(409, 'This quiz was just edited. Start it again');
    return { questionId: id, text: q.text, explanation: q.explanation, options: order.map((n) => q.options[n]), answer: order.indexOf(q.answer) };
  });
}
const itemAt = (t, index) => {
  if (!t.items[index]) throw fail(400, 'Unknown question');
  return [t.items[index]];
};

export async function check(req, res) {
  const t = session(req, 'practice');
  const [{ answer, explanation }] = await resolve(itemAt(t, req.body.index));
  res.json({ answer, explanation });
}

export async function fifty(req, res) {
  const t = session(req, 'exam');
  const [{ answer }] = await resolve(itemAt(t, req.body.index));
  try { await Session.updateOne({ _id: t.nonce, fifty: { $ne: true } }, { fifty: true }, { upsert: true }); } catch { throw fail(409, '50:50 already used'); }
  res.json({ remove: shuffle([0, 1, 2, 3].filter((n) => n !== answer)).slice(0, 2) });
}

export async function warn(req, res) {
  const t = session(req, 'exam');
  const reason = String(req.body.reason || 'Rule violation');
  const s = await Session.findByIdAndUpdate(t.nonce, { $push: { warnings: { $each: [{ reason }], $slice: 3 } } }, { upsert: true, new: true });
  res.json({ count: s.warnings.length });
}

export async function submit(req, res) {
  const t = session(req, 'exam');
  const { answers } = req.body;
  if (!Array.isArray(answers)) throw fail(400, 'Invalid submission');
  const isDaily = t.quiz === 'daily';
  const quiz = isDaily ? { title: `Daily Challenge ${t.date}`, timeLimit: 300 } : await Quiz.findById(t.quiz);
  if (!quiz) throw fail(404, 'Quiz not found');
  const elapsed = Math.round((Date.now() - t.start) / 1000);
  if (elapsed > quiz.timeLimit + 15) throw fail(400, 'Time limit exceeded. Start the quiz again');
  const timeTaken = Math.min(elapsed, quiz.timeLimit);

  const review = (await resolve(t.items)).map((q, i) => ({ ...q, selected: [0, 1, 2, 3].includes(answers[i]) ? answers[i] : null }));
  let streak = 0, bestStreak = 0, combo = 0, correct = 0;
  for (const r of review) {
    streak = r.selected === r.answer ? streak + 1 : 0;
    if (streak) correct += 1;
    if (streak >= 3) combo += 5;
    bestStreak = Math.max(bestStreak, streak);
  }
  const unattempted = review.filter((r) => r.selected === null).length;
  const speed = Math.floor(correct * 5 * (1 - timeTaken / quiz.timeLimit));

  const warnings = (await Session.findById(t.nonce).lean())?.warnings ?? [];

  const attempt = await Attempt.create({
    warnings, autoSubmitted: warnings.length >= 3,
    user: req.user._id, quiz: isDaily ? undefined : quiz._id, daily: isDaily ? t.date : undefined, nonce: t.nonce,
    quizTitle: quiz.title, review, correct, unattempted, timeTaken, bestStreak, combo,
    wrong: review.length - correct - unattempted,
    percentage: Math.round((correct / review.length) * 100),
    points: correct * (isDaily ? 20 : 10) + speed + combo,
  });
  res.status(201).json({ id: attempt._id });
}
