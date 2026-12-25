import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { fail } from '../middleware/index.js';

const publicUser = ({ _id, name, email, role, createdAt }) => ({ id: _id, name, email, role, createdAt });
const session = (user) => ({
  token: jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' }),
  user: publicUser(user),
});

export async function signup(req, res) {
  const { name, email, password } = req.body;
  if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 6)
    throw fail(400, 'Enter a name, a valid email and a password of 6+ characters');
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json(session(user));
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  if (!user || !(await bcrypt.compare(String(password), user.password))) throw fail(401, 'Incorrect email or password');
  res.json(session(user));
}

export const profile = (req, res) => res.json(publicUser(req.user));

export async function updateProfile(req, res) {
  const name = String(req.body.name ?? '').trim();
  if (!name) throw fail(400, 'Name cannot be empty');
  req.user.name = name;
  await req.user.save();
  res.json(publicUser(req.user));
}

// 400, not 401: a wrong old password must not end the session
export async function changePassword(req, res) {
  const { oldPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(String(oldPassword), user.password))) throw fail(400, 'Old password is incorrect');
  if (typeof newPassword !== 'string' || newPassword.length < 6) throw fail(400, 'New password needs 6+ characters');
  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ message: 'Password changed' });
}
