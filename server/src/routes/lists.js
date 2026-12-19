const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../prisma');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { record } = require('../utils/activity');
const { requireRole, fromListParam } = require('../middleware/rbac');

router.use(auth);

const titleSchema = z.object({ title: z.string().trim().min(1).max(80) });
const cardSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().max(2000).optional(),
});

router.patch('/:id', requireRole(fromListParam, 'ADMIN'), validate(titleSchema), async (req, res) => {
  const list = await prisma.list.update({ where: { id: Number(req.params.id) }, data: { title: req.body.title } });
  await record(req.boardId, req.user.id, `renamed list to "${list.title}"`);
  res.json(list);
});

router.delete('/:id', requireRole(fromListParam, 'ADMIN'), async (req, res) => {
  const list = await prisma.list.delete({ where: { id: Number(req.params.id) } });
  await record(req.boardId, req.user.id, `deleted list "${list.title}"`);
  res.status(204).end();
});

router.post('/:id/cards', requireRole(fromListParam), validate(cardSchema), async (req, res) => {
  const listId = Number(req.params.id);
  const position = await prisma.card.count({ where: { listId } });
  const card = await prisma.card.create({ data: { ...req.body, listId, position } });
  await record(req.boardId, req.user.id, `added card "${card.title}"`);
  res.status(201).json(card);
});

module.exports = router;
