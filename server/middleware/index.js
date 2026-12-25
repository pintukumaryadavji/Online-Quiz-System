import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

export const fail = (status, message) => Object.assign(new Error(message), { status });

export async function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  let id;
  try { ({ id } = jwt.verify(token, process.env.JWT_SECRET)); } catch { throw fail(401, 'Please log in again'); }
  req.user = await User.findById(id);
  if (!req.user) throw fail(401, 'Account not found');
  next();
}

export function admin(req, res, next) {
  if (req.user.role !== 'admin') throw fail(403, 'Admin access only');
  next();
}

export function errorHandler(err, req, res, next) {
  if (err.code === 11000) return res.status(409).json({ message: err.keyPattern?.email ? 'That email is already registered' : 'Already submitted' });
  const status = err.status || (['ValidationError', 'CastError'].includes(err.name) ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? 'Something went wrong on the server' : err.message });
}
