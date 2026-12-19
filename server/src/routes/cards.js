const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../prisma');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { record } = require('../utils/activity');
const { requireRole, fromCardParam } = require('../middleware/rbac');

router.use(auth);

const updateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(2000).nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(20)).max(10).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  assigneeId: z.number().int().nullable().optional(),
});
const moveSchema = z.object({ listId: z.number().int(), position: z.number().int().min(0) });
const commentSchema = z.object({ text: z.string().trim().min(1).max(1000) });

router.get('/:id', requireRole(fromCardParam), async (req, res) => {
  const card = await prisma.card.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      assignee: { select: { id: true, name: true } },
      comments: { orderBy: { createdAt: 'asc' }, include: { user: { select: { id: true, name: true } } } },
    },
  });
  res.json(card);
});

router.patch('/:id', requireRole(fromCardParam), validate(updateSchema), async (req, res) => {
  const { dueDate, assigneeId, ...rest } = req.body;
  if (assigneeId) {
    const member = await prisma.boardMember.findUnique({
      where: { userId_boardId: { userId: assigneeId, boardId: req.boardId } },
    });
    if (!member) throw new HttpError(400, 'Assignee must be a board member');
  }
  const card = await prisma.card.update({
    where: { id: Number(req.params.id) },
    data: {
      ...rest,
      ...(dueDate !== undefined && { dueDate: dueDate ? new Date(dueDate) : null }),
      ...(assigneeId !== undefined && { assigneeId }),
    },
  });
  await record(req.boardId, req.user.id, `updated card "${card.title}"`);
  res.json(card);
});

// Moves a card to (listId, position) and renumbers the affected lists.
router.patch('/:id/move', requireRole(fromCardParam), validate(moveSchema), async (req, res) => {
  const cardId = Number(req.params.id);
  const { listId, position } = req.body;

  const target = await prisma.list.findUnique({ where: { id: listId } });
  if (!target || target.boardId !== req.boardId) throw new HttpError(400, 'Target list is not on this board');

  const card = await prisma.$transaction(async (tx) => {
    const current = await tx.card.findUnique({ where: { id: cardId } });
    const siblings = await tx.card.findMany({
      where: { listId, id: { not: cardId } },
      orderBy: { position: 'asc' },
      select: { id: true },
    });
    const index = Math.min(position, siblings.length);
    const ordered = [...siblings.map((c) => c.id)];
    ordered.splice(index, 0, cardId);

    await tx.card.update({ where: { id: cardId }, data: { listId } });
    for (let i = 0; i < ordered.length; i++) {
      await tx.card.update({ where: { id: ordered[i] }, data: { position: i } });
    }
    if (current.listId !== listId) {
      const left = await tx.card.findMany({ where: { listId: current.listId }, orderBy: { position: 'asc' } });
      for (let i = 0; i < left.length; i++) {
        await tx.card.update({ where: { id: left[i].id }, data: { position: i } });
      }
    }
    return tx.card.findUnique({ where: { id: cardId } });
  });

  await record(req.boardId, req.user.id, `moved card "${card.title}" to "${target.title}"`);
  res.json(card);
});

router.delete('/:id', requireRole(fromCardParam), async (req, res) => {
  const card = await prisma.card.delete({ where: { id: Number(req.params.id) } });
  await record(req.boardId, req.user.id, `deleted card "${card.title}"`);
  res.status(204).end();
});

router.post('/:id/comments', requireRole(fromCardParam), validate(commentSchema), async (req, res) => {
  const comment = await prisma.comment.create({
    data: { text: req.body.text, cardId: Number(req.params.id), userId: req.user.id },
    include: { user: { select: { id: true, name: true } } },
  });
  await record(req.boardId, req.user.id, 'commented on a card');
  res.status(201).json(comment);
});

module.exports = router;
