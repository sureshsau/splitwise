// src/routes/chat.routes.js
const router = require('express').Router({ mergeParams: true });
const prisma = require('../config/database');
const { authenticate, requireVerified, requireGroupMember } = require('../middlewares/auth.middleware');
const ApiResponse = require('../utils/apiResponse');

router.use(authenticate, requireVerified, requireGroupMember);

// GET paginated messages
router.get('/messages', async (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const room = await prisma.chatRoom.findUnique({ where: { groupId: req.params.groupId } });
  if (!room) return ApiResponse.notFound(res, 'Chat room not found');

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [messages, total] = await Promise.all([
    prisma.chatMessage.findMany({
      where: { roomId: room.id, isDeleted: false },
      include: {
        sender: { select: { id: true, name: true, avatarUrl: true } },
        replyTo: {
          include: { sender: { select: { id: true, name: true } } },
        },
        reads: { select: { userId: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip, take: parseInt(limit),
    }),
    prisma.chatMessage.count({ where: { roomId: room.id, isDeleted: false } }),
  ]);

  return ApiResponse.paginated(res, messages.reverse(), {
    page: parseInt(page), limit: parseInt(limit), total,
    pages: Math.ceil(total / parseInt(limit)),
  });
});

// POST send message (REST fallback — socket is primary)
router.post('/messages', async (req, res) => {
  const { content, type = 'TEXT', referenceId, replyToId } = req.body;
  if (!content?.trim()) return ApiResponse.error(res, 'Message content required', 400);

  const room = await prisma.chatRoom.findUnique({ where: { groupId: req.params.groupId } });
  if (!room) return ApiResponse.notFound(res, 'Chat room not found');

  const message = await prisma.chatMessage.create({
    data: {
      roomId: room.id,
      senderId: req.user.id,
      content: content.trim(),
      type, referenceId, replyToId,
    },
    include: {
      sender: { select: { id: true, name: true, avatarUrl: true } },
    },
  });

  return ApiResponse.created(res, message);
});

// Mark messages as read
router.post('/messages/read', async (req, res) => {
  const { messageIds } = req.body;
  if (!messageIds?.length) return ApiResponse.error(res, 'No message IDs provided', 400);

  await prisma.messageRead.createMany({
    data: messageIds.map((id) => ({ messageId: id, userId: req.user.id })),
    skipDuplicates: true,
  });

  return ApiResponse.success(res, null, 'Messages marked as read');
});

module.exports = router;
