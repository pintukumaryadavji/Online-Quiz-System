import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true, maxlength: 50 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, { timestamps: true }));

const question = new Schema({
  text: { type: String, required: true },
  options: { type: [String], validate: (v) => v.length === 4 && v.every((o) => o?.trim()) },
  answer: { type: Number, required: true, min: 0, max: 3 },
  explanation: String,
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Easy' },
});

export const Quiz = model('Quiz', new Schema({
  title: { type: String, required: true },
  category: { type: String, required: true },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], required: true },
  timeLimit: { type: Number, required: true, min: 30 }, // seconds
  questions: { type: [question], validate: [(v) => v.length > 0, 'Add at least one question'] },
}, { timestamps: true }));

const warning = new Schema({ reason: { type: String, maxlength: 60 }, at: { type: Date, default: Date.now } }, { _id: false });

const attempt = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  quiz: { type: Schema.Types.ObjectId, ref: 'Quiz' },
  quizTitle: String,
  correct: Number, wrong: Number, unattempted: Number,
  percentage: Number, points: Number, timeTaken: Number,
  bestStreak: Number, combo: Number, warnings: [warning], autoSubmitted: Boolean, daily: String, nonce: String,
  // Snapshot, so reviews stay accurate if a quiz changes later
  review: [{ questionId: Schema.Types.ObjectId, text: String, options: [String], answer: Number, selected: Number, explanation: String }],
}, { timestamps: true });
attempt.index({ user: 1, quiz: 1, createdAt: -1 });

attempt.index({ nonce: 1 }, { unique: true, sparse: true });
attempt.index({ user: 1, daily: 1 }, { unique: true, partialFilterExpression: { daily: { $type: 'string' } } });

// Server-side state of a running exam, keyed by the token nonce
export const Session = model('Session', new Schema({ _id: String, fifty: Boolean, warnings: [warning], at: { type: Date, default: Date.now, expires: 86400 } }));
export const Attempt = model('Attempt', attempt);
