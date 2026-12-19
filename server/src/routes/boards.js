const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../prisma');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { record } = require('../utils/activity');
const { requireRole, fromBoardParam } = require('../middleware/rbac');

router.use(auth);

const boardSchema = z.object({ title: z.string().trim().min(1).max(80) });
const listSchema = z.object({ title: z.string().trim().min(1).max(80) });
const memberSchema = z.object({
  email: z.string().email().toLowerCase(),
  role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER'),
});

router.get('/', async (req, res) => {
  const memberships = await prisma.boardMember.findMany({
    where: { userId: req.user.id },
    include: { board: true },
    orderBy: { board: { createdAt: 'desc' } },
  });
  res.json(memberships.map((m) => ({ id: m.board.id, title: m.board.title, role: m.role })));
});

router.post('/', validate(boardSchema), async (req, res) => {
  const board = await prisma.board.create({
    data: {
      title: req.body.title,
      members: { create: { userId: req.user.id, role: 'OWNER' } },
      lists: { create: ['To Do', 'In Progress', 'Done'].map((title, position) => ({ title, position })) },
    },
  });
  await record(board.id, req.user.id, `created board "${board.title}"`);
  res.status(201).json({ id: board.id, title: board.title, role: 'OWNER' });
});

router.get('/:id', requireRole(fromBoardParam), async (req, res) => {
  const board = await prisma.board.findUnique({
    where: { id: req.boardId },
    include: {
      lists: {
        orderBy: { position: 'asc' },
        include: {
          cards: {
            orderBy: { position: 'asc' },
            include: { assignee: { select: { id: true, name: true } }, _count: { select: { comments: true } } },
          },
        },
      },
      members: { include: { user: { select: { id: true, name: true, email: true } } } },
    },
  });
  res.json({
    id: board.id,
    title: board.title,
    role: req.role,
    lists: board.lists,
    members: board.members.map((m) => ({ ...m.user, role: m.role })),
  });
});

router.delete('/:id', requireRole(fromBoardParam, 'OWNER'), async (req, res) => {
  await prisma.board.delete({ where: { id: req.boardId } });
  res.status(204).end();
});

router.post('/:id/members', requireRole(fromBoardParam, 'ADMIN'), validate(memberSchema), async (req, res) => {
  const { email, role } = req.body;
  if (role === 'ADMIN' && req.role !== 'OWNER') throw new HttpError(403, 'Only the owner can add admins');
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new HttpError(404, 'No user with that email. Ask them to register first.');
  const exists = await prisma.boardMember.findUnique({
    where: { userId_boardId: { userId: user.id, boardId: req.boardId } },
  });
  if (exists) throw new HttpError(409, 'Already a member');
  await prisma.boardMember.create({ data: { userId: user.id, boardId: req.boardId, role } });
  await record(req.boardId, req.user.id, `added ${user.name} as ${role.toLowerCase()}`);
  res.status(201).json({ id: user.id, name: user.name, email: user.email, role });
});

router.delete('/:id/members/:userId', requireRole(fromBoardParam, 'ADMIN'), async (req, res) => {
  const userId = Number(req.params.userId);
  const target = await prisma.boardMember.findUnique({ where: { userId_boardId: { userId, boardId: req.boardId } } });
  if (!target) throw new HttpError(404, 'Member not found');
  if (target.role === 'OWNER') throw new HttpError(400, 'The owner cannot be removed');
  if (target.role === 'ADMIN' && req.role !== 'OWNER') throw new HttpError(403, 'Only the owner can remove admins');
  await prisma.boardMember.delete({ where: { userId_boardId: { userId, boardId: req.boardId } } });
  await record(req.boardId, req.user.id, 'removed a member');
  res.status(204).end();
});

router.post('/:id/lists', requireRole(fromBoardParam, 'ADMIN'), validate(listSchema), async (req, res) => {
  const position = await prisma.list.count({ where: { boardId: req.boardId } });
  const list = await prisma.list.create({ data: { title: req.body.title, boardId: req.boardId, position } });
  await record(req.boardId, req.user.id, `added list "${list.title}"`);
  res.status(201).json(list);
});

router.get('/:id/activity', requireRole(fromBoardParam), async (req, res) => {
  const items = await prisma.activity.findMany({
    where: { boardId: req.boardId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { user: { select: { name: true } } },
  });
  res.json(items.map((a) => ({ id: a.id, action: a.action, user: a.user.name, createdAt: a.createdAt })));
});

// Search by text and/or label: /api/boards/1/search?q=bug&label=urgent
router.get('/:id/search', requireRole(fromBoardParam), async (req, res) => {
  const { q, label } = req.query;
  const cards = await prisma.card.findMany({
    where: {
      list: { boardId: req.boardId },
      ...(q && {
        OR: [
          { title: { contains: String(q), mode: 'insensitive' } },
          { description: { contains: String(q), mode: 'insensitive' } },
        ],
      }),
      ...(label && { labels: { has: String(label) } }),
    },
    take: 50,
  });
  res.json(cards);
});

module.exports = router;
