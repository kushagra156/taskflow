const prisma = require('../prisma');
const { emitBoard } = require('../sockets');

// Logs an action and tells everyone viewing the board to refresh.
async function record(boardId, userId, action) {
  await prisma.activity.create({ data: { boardId, userId, action } });
  emitBoard(boardId, { action, userId });
}

module.exports = { record };
