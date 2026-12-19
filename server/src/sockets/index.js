const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { jwtSecret, clientUrl } = require('../config');
const prisma = require('../prisma');

let io = null;

function initSockets(httpServer) {
  io = new Server(httpServer, { cors: { origin: clientUrl } });

  io.use((socket, next) => {
    try {
      socket.user = jwt.verify(socket.handshake.auth.token, jwtSecret);
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('board:join', async (boardId) => {
      const member = await prisma.boardMember.findUnique({
        where: { userId_boardId: { userId: socket.user.id, boardId: Number(boardId) } },
      });
      if (member) socket.join(`board:${boardId}`);
    });
    socket.on('board:leave', (boardId) => socket.leave(`board:${boardId}`));
  });

  return io;
}

// Safe to call even when sockets are not initialised (e.g. in tests).
function emitBoard(boardId, payload) {
  if (io) io.to(`board:${boardId}`).emit('board:changed', { boardId, ...payload });
}

module.exports = { initSockets, emitBoard };
