export const QUIZ_SIZE = 10;
const MIX = { Easy: 4, Medium: 4, Hard: 2 };

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** recent: question ids per past attempt, newest first. Unseen questions win, then the longest unseen. */
export function pickQuestions(bank, recent) {
  const seen = new Map();
  recent.forEach((ids, age) => ids.forEach((id) => { if (!seen.has(id)) seen.set(id, age); }));
  const rank = (q) => seen.get(String(q._id)) ?? Infinity;
  const pool = shuffle(bank).sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) > rank(b) ? -1 : 1));

  const picked = Object.entries(MIX).flatMap(([level, n]) => pool.filter((q) => q.difficulty === level).slice(0, n));
  // Small or one-level banks (e.g. admin quizzes): fill the gap from what is left
  picked.push(...pool.filter((q) => !picked.includes(q)).slice(0, QUIZ_SIZE - picked.length));
  return shuffle(picked);
}
