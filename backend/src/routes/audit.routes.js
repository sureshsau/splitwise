// src/routes/audit.routes.js
const router = require('express').Router({ mergeParams: true });
const prisma = require('../config/database');
const { authenticate, requireVerified, requireGroupMember } = require('../middlewares/auth.middleware');
const ApiResponse = require('../utils/apiResponse');

router.use(authenticate, requireVerified, requireGroupMember);

router.get('/', async (req, res) => {
  const { page = 1, limit = 50, action, entityType } = req.query;
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const where = { groupId: req.params.groupId };
  if (action) where.action = action;
  if (entityType) where.entityType = entityType;

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where, skip, take: parseInt(limit),
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return ApiResponse.paginated(res, logs, {
    page: parseInt(page), limit: parseInt(limit), total,
    pages: Math.ceil(total / parseInt(limit)),
  });
});

module.exports = router;
