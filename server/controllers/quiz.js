import { Quiz, Attempt } from '../models/index.js';
import { fail } from '../middleware/index.js';
import { QUIZ_SIZE } from '../utils/pick.js';

const summary = ({ _id, title, category, difficulty, timeLimit, questions }) =>
  ({ id: _id, title, category, difficulty, timeLimit, total: Math.min(questions.length, QUIZ_SIZE), bank: questions.length });

export async function list(req, res) {
  res.json((await Quiz.find().select('title category difficulty timeLimit questions._id').lean()).map(summary));
}

const paging = (query, size) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit) || size));
  return { page, limit, skip: (page - 1) * limit };
};

export async function mine(req, res) {
  const { page, limit, skip } = paging(req.query, 10);
  const filter = { user: req.user._id };
  const [items, count] = await Promise.all([
    Attempt.find(filter).select('quizTitle percentage points correct wrong unattempted timeTaken createdAt warnings autoSubmitted').sort('-createdAt').skip(skip).limit(limit).lean(),
    Attempt.countDocuments(filter),
  ]);
  res.json({ items, page, pages: Math.max(1, Math.ceil(count / limit)) });
}

export async function allAttempts(req, res) {
  const { page, limit, skip } = paging(req.query, 10);
  const [items, count] = await Promise.all([
    Attempt.find().select('user quizTitle percentage warnings autoSubmitted createdAt').populate('user', 'name email').sort('-createdAt').skip(skip).limit(limit).lean(),
    Attempt.countDocuments(),
  ]);
  res.json({ items, page, pages: Math.max(1, Math.ceil(count / limit)) });
}

// Longest and current run of consecutive play days (India time)
function dayStreaks(dates) {
  const day = (d) => Math.floor((+d + 19800000) / 86400000);
  let run = 0, longest = 0, previous;
  for (const d of [...new Set(dates.map(day))].sort((a, b) => a - b)) {
    run = d === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = d;
  }
  return { current: day(Date.now()) - previous <= 1 ? run : 0, longest };
}

export async function stats(req, res) {
  const [list, quizzes, ranking] = await Promise.all([
    Attempt.find({ user: req.user._id }).select('quiz percentage points createdAt').sort('createdAt').lean(),
    Quiz.find().select('category').lean(),
    Attempt.aggregate([
      { $group: { _id: '$user', points: { $sum: '$points' }, average: { $avg: '$percentage' } } },
      { $sort: { points: -1, average: -1, _id: 1 } },
    ]),
  ]);
  const category = new Map(quizzes.map((q) => [String(q._id), q.category]));
  const bestBy = {};
  for (const a of list) {
    const name = category.get(String(a.quiz));
    if (name) bestBy[name] = Math.max(bestBy[name] ?? 0, a.percentage);
  }
  const points = list.reduce((n, a) => n + a.points, 0);
  const best = Math.max(0, ...list.map((a) => a.percentage));
  const streak = dayStreaks(list.map((a) => a.createdAt));
  res.json({
    count: list.length, points, best, bestBy, streak: streak.current,
    average: list.length ? Math.round(list.reduce((n, a) => n + a.percentage, 0) / list.length) : 0,
    rank: ranking.findIndex((r) => r._id.equals(req.user._id)) + 1,
    last7: list.slice(-7).map(({ _id, percentage }) => ({ id: _id, percentage })),
    badges: { 'First Quiz': list.length > 0, '100 Points': points >= 100, '7 Day Streak': streak.longest >= 7, 'Perfect Score': best === 100 },
  });
}

export async function attempt(req, res) {
  const found = await Attempt.findOne({ _id: req.params.id, user: req.user._id }).select('-user -nonce -updatedAt -__v');
  if (!found) throw fail(404, 'Result not found');
  res.json({ ...found.toObject(), canReplay: Boolean(found.quiz && await Quiz.exists({ _id: found.quiz })) });
}

export async function leaderboard(req, res) {
  const { page, limit, skip } = paging(req.query, 10);
  const [{ items, total }] = await Attempt.aggregate([
    { $group: { _id: '$user', points: { $sum: '$points' }, played: { $sum: 1 }, average: { $avg: '$percentage' } } },
    { $sort: { points: -1, average: -1, _id: 1 } },
    { $facet: {
      total: [{ $count: 'n' }],
      items: [
        { $skip: skip }, { $limit: limit },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
        { $unwind: '$u' },
        { $project: { points: 1, played: 1, average: { $round: ['$average', 0] }, name: '$u.name' } },
      ],
    } },
  ]);
  res.json({ items, page, pages: Math.max(1, Math.ceil((total[0]?.n ?? 0) / limit)) });
}

const fields = ({ title, category, difficulty, timeLimit, questions }) =>
  ({ title, category, difficulty, timeLimit, questions });
const findQuiz = async (id) => {
  const quiz = await Quiz.findById(id);
  if (!quiz) throw fail(404, 'Quiz not found');
  return quiz;
};

export const getFull = async (req, res) => res.json(await findQuiz(req.params.id));
export const create = async (req, res) => res.status(201).json(await Quiz.create(fields(req.body)));
export async function update(req, res) {
  const quiz = await findQuiz(req.params.id);
  res.json(await quiz.set(fields(req.body)).save());
}
export async function remove(req, res) {
  await (await findQuiz(req.params.id)).deleteOne();
  res.json({ message: 'Quiz deleted' });
}
