const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { z } = require('zod');
const prisma = require('../prisma');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { jwtSecret, accessTtl, refreshTtlMs } = require('../config');

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name });

async function issueTokens(user) {
  const accessToken = jwt.sign({ id: user.id, email: user.email }, jwtSecret, { expiresIn: accessTtl });
  const refreshToken = crypto.randomBytes(40).toString('hex');
  await prisma.refreshToken.create({
    data: { tokenHash: hash(refreshToken), userId: user.id, expiresAt: new Date(Date.now() + refreshTtlMs) },
  });
  return { accessToken, refreshToken };
}

const registerSchema = z.object({
  email: z.string().email().toLowerCase(),
  name: z.string().trim().min(1).max(60),
  password: z.string().min(8).max(100),
});
const loginSchema = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(1) });
const tokenSchema = z.object({ refreshToken: z.string().min(1) });

router.post('/register', validate(registerSchema), async (req, res) => {
  const { email, name, password } = req.body;
  if (await prisma.user.findUnique({ where: { email } })) throw new HttpError(409, 'Email already registered');
  const user = await prisma.user.create({ data: { email, name, password: await bcrypt.hash(password, 10) } });
  res.status(201).json({ user: publicUser(user), ...(await issueTokens(user)) });
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    throw new HttpError(401, 'Invalid email or password');
  }
  res.json({ user: publicUser(user), ...(await issueTokens(user)) });
});

// Refresh-token rotation: every refresh token works once and is swapped for a new one.
router.post('/refresh', validate(tokenSchema), async (req, res) => {
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash: hash(req.body.refreshToken) },
    include: { user: true },
  });
  if (!record || record.expiresAt < new Date()) {
    if (record) await prisma.refreshToken.delete({ where: { id: record.id } });
    throw new HttpError(401, 'Invalid refresh token');
  }
  await prisma.refreshToken.delete({ where: { id: record.id } });
  res.json({ user: publicUser(record.user), ...(await issueTokens(record.user)) });
});

router.post('/logout', validate(tokenSchema), async (req, res) => {
  await prisma.refreshToken.deleteMany({ where: { tokenHash: hash(req.body.refreshToken) } });
  res.status(204).end();
});

router.get('/me', auth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) throw new HttpError(401, 'User no longer exists');
  res.json({ user: publicUser(user) });
});

module.exports = router;
