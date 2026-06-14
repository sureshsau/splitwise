// src/sockets/chat.socket.js
const { verifyAccessToken } = require('../utils/jwt');
const prisma = require('../config/database');
const logger = require('../utils/logger');

const setupChatSocket = (io) => {
  // Auth middleware for sockets
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers['authorization']?.split(' ')[1];
      if (!token) return next(new Error('Authentication required'));

      const decoded = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, name: true, avatarUrl: true },
      });

      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.user.name} (${socket.id})`);

    // ─── Join Group Room ──────────────────────────────────────────
    socket.on('join_group', async ({ groupId }) => {
      try {
        const membership = await prisma.groupMember.findUnique({
          where: { groupId_userId: { groupId, userId: socket.user.id } },
        });
        if (!membership || membership.leftAt) {
          socket.emit('error', { message: 'Not a member of this group' });
          return;
        }
        socket.join(`group:${groupId}`);
        socket.emit('joined_group', { groupId });
        logger.debug(`${socket.user.name} joined group room: ${groupId}`);
      } catch (err) {
        socket.emit('error', { message: 'Failed to join group' });
      }
    });

    // ─── Leave Group Room ─────────────────────────────────────────
    socket.on('leave_group', ({ groupId }) => {
      socket.leave(`group:${groupId}`);
    });

    // ─── Send Message ─────────────────────────────────────────────
    socket.on('send_message', async ({ groupId, content, type = 'TEXT', referenceId, replyToId }) => {
      try {
        if (!content?.trim()) return;

        const room = await prisma.chatRoom.findUnique({ where: { groupId } });
        if (!room) return socket.emit('error', { message: 'Chat room not found' });

        const message = await prisma.chatMessage.create({
          data: {
            roomId: room.id,
            senderId: socket.user.id,
            content: content.trim(),
            type,
            referenceId,
            replyToId,
          },
          include: {
            sender: { select: { id: true, name: true, avatarUrl: true } },
            replyTo: {
              include: { sender: { select: { id: true, name: true } } },
            },
          },
        });

        // Broadcast to all in group room including sender
        io.to(`group:${groupId}`).emit('new_message', message);
        logger.debug(`Message sent in group ${groupId} by ${socket.user.name}`);
      } catch (err) {
        logger.error('send_message error:', err.message);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // ─── Typing Indicator ─────────────────────────────────────────
    socket.on('typing_start', ({ groupId }) => {
      socket.to(`group:${groupId}`).emit('user_typing', {
        userId: socket.user.id,
        name: socket.user.name,
      });
    });

    socket.on('typing_stop', ({ groupId }) => {
      socket.to(`group:${groupId}`).emit('user_stopped_typing', {
        userId: socket.user.id,
      });
    });

    // ─── Read Receipt ─────────────────────────────────────────────
    socket.on('mark_read', async ({ messageIds, groupId }) => {
      try {
        await prisma.messageRead.createMany({
          data: messageIds.map((id) => ({ messageId: id, userId: socket.user.id })),
          skipDuplicates: true,
        });
        io.to(`group:${groupId}`).emit('messages_read', {
          userId: socket.user.id,
          messageIds,
        });
      } catch (err) {
        logger.error('mark_read error:', err.message);
      }
    });

    // ─── Live Balance Update ──────────────────────────────────────
    // Emitted server-side after expense create/update
    socket.on('request_balances', async ({ groupId }) => {
      socket.to(`group:${groupId}`).emit('balances_refresh', { groupId });
    });

    // ─── Disconnect ───────────────────────────────────────────────
    socket.on('disconnect', () => {
      logger.debug(`Socket disconnected: ${socket.user?.name} (${socket.id})`);
    });
  });
};

// Emit to group room from outside (used by controllers)
const emitToGroup = (io, groupId, event, data) => {
  io.to(`group:${groupId}`).emit(event, data);
};

module.exports = { setupChatSocket, emitToGroup };
