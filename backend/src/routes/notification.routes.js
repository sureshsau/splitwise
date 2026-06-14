// src/routes/notification.routes.js
const router = require('express').Router();
const prisma = require('../config/database');
const { authenticate } = require('../middlewares/auth.middleware');
const ApiResponse = require('../utils/apiResponse');

router.use(authenticate);

router.get('/', async (req, res) => {
  const { page = 1, limit = 20, unread } = req.query;
  const where = { userId: req.user.id };
  if (unread === 'true') where.isRead = false;

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [notifications, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where, skip, take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
  ]);

  return res.json({
    success: true,
    data: notifications,
    pagination: { page: parseInt(page), limit: parseInt(limit), total },
    unreadCount,
  });
});

router.patch('/:id/read', async (req, res) => {
  await prisma.notification.update({
    where: { id: req.params.id },
    data: { isRead: true },
  });
  return ApiResponse.success(res, null, 'Marked as read');
});

router.patch('/read-all', async (req, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.user.id, isRead: false },
    data: { isRead: true },
  });
  return ApiResponse.success(res, null, 'All notifications marked as read');
});

module.exports = router;
