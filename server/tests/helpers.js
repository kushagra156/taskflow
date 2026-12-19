const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/prisma');

async function resetDb() {
  await prisma.activity.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.card.deleteMany();
  await prisma.list.deleteMany();
  await prisma.boardMember.deleteMany();
  await prisma.board.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}

async function register(name) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: `${name}@test.dev`, name, password: 'password123' });
  return { ...res.body, auth: { Authorization: `Bearer ${res.body.accessToken}` } };
}

module.exports = { app, prisma, request, resetDb, register };
