const prisma = require('../prisma');
const HttpError = require('../utils/httpError');

const RANK = { MEMBER: 1, ADMIN: 2, OWNER: 3 };

function parseId(raw, label) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, `${label} not found`);
  return id;
}

// Resolvers turn a request into the board id that it touches.
const fromBoardParam = (req) => parseId(req.params.id, 'Board');
const fromListParam = async (req) => {
  const list = await prisma.list.findUnique({ where: { id: parseId(req.params.id, 'List') } });
  if (!list) throw new HttpError(404, 'List not found');
  return list.boardId;
};
const fromCardParam = async (req) => {
  const card = await prisma.card.findUnique({
    where: { id: parseId(req.params.id, 'Card') },
    include: { list: true },
  });
  if (!card) throw new HttpError(404, 'Card not found');
  return card.list.boardId;
};

// requireRole(resolver, 'ADMIN') -> user must hold at least that role on the board.
function requireRole(resolver, minRole = 'MEMBER') {
  return async (req, _res, next) => {
    const boardId = await resolver(req);
    const membership = await prisma.boardMember.findUnique({
      where: { userId_boardId: { userId: req.user.id, boardId } },
    });
    if (!membership) throw new HttpError(404, 'Board not found');
    if (RANK[membership.role] < RANK[minRole]) throw new HttpError(403, 'Insufficient permissions');
    req.boardId = boardId;
    req.role = membership.role;
    next();
  };
}

module.exports = { requireRole, fromBoardParam, fromListParam, fromCardParam, RANK };
