import { Router } from 'express';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const issueToken = user => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicUser = user => ({ id: user._id, name: user.name, email: user.email });

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim(); const email = String(req.body.email || '').trim().toLowerCase(); const password = String(req.body.password || '');
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) return res.status(400).json({ message: 'Enter a name, valid email and password with at least 8 characters.' });
    if (await User.exists({ email })) return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({ name, email, passwordHash: await User.hashPassword(password) });
    res.status(201).json({ user: publicUser(user), token: issueToken(user) });
  } catch (err) { next(err); }
});
router.post('/login', async (req, res, next) => {
  try {
    const user = await User.findOne({ email: String(req.body.email || '').trim().toLowerCase() }).select('+passwordHash');
    if (!user || !await user.comparePassword(String(req.body.password || ''))) return res.status(401).json({ message: 'Email or password is incorrect.' });
    res.json({ user: publicUser(user), token: issueToken(user) });
  } catch (err) { next(err); }
});
router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase(); const user = await User.findOne({ email });
    // Always return the same response to avoid disclosing registered email addresses.
    if (!user) return res.json({ message: 'If an account exists, a reset link has been sent.' });
    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetTokenExpires = new Date(Date.now() + 1000 * 60 * 30); await user.save();
    if (!process.env.SMTP_HOST) return res.status(503).json({ message: 'Password reset email is not configured.' });
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: Number(process.env.SMTP_PORT) === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } });
    const link = `${process.env.FRONTEND_URL}/reset-password?token=${rawToken}`;
    await transport.sendMail({ from: process.env.EMAIL_FROM, to: email, subject: 'Reset your Nestara password', text: `Reset your password within 30 minutes: ${link}` });
    res.json({ message: 'If an account exists, a reset link has been sent.' });
  } catch (err) { next(err); }
});
router.post('/reset-password', async (req, res, next) => {
  try {
    const token = String(req.body.token || ''); const password = String(req.body.password || '');
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    const resetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ resetTokenHash, resetTokenExpires: { $gt: new Date() } }).select('+resetTokenHash +resetTokenExpires');
    if (!user) return res.status(400).json({ message: 'This password reset link is invalid or has expired.' });
    user.passwordHash = await User.hashPassword(password); user.resetTokenHash = undefined; user.resetTokenExpires = undefined; await user.save();
    res.json({ message: 'Password updated. You can now sign in.' });
  } catch (err) { next(err); }
});
export default router;
