// src/routes/report.routes.js
const router = require('express').Router({ mergeParams: true });
const prisma = require('../config/database');
const { authenticate, requireVerified, requireGroupMember } = require('../middlewares/auth.middleware');
const ApiResponse = require('../utils/apiResponse');

router.use(authenticate, requireVerified, requireGroupMember);

// Group summary
router.get('/summary', async (req, res) => {
  const groupId = req.params.groupId;
  const [totalExpenses, totalAmount, memberCount, settlements] = await Promise.all([
    prisma.expense.count({ where: { groupId, status: 'ACTIVE' } }),
    prisma.expense.aggregate({ where: { groupId, status: 'ACTIVE' }, _sum: { amount: true } }),
    prisma.groupMember.count({ where: { groupId, leftAt: null } }),
    prisma.settlement.count({ where: { groupId, status: 'COMMITTED' } }),
  ]);

  return ApiResponse.success(res, {
    totalExpenses,
    totalAmount: totalAmount._sum.amount || 0,
    memberCount,
    settledCount: settlements,
  });
});

// Category breakdown
router.get('/category-wise', async (req, res) => {
  const data = await prisma.expense.groupBy({
    by: ['category'],
    where: { groupId: req.params.groupId, status: 'ACTIVE' },
    _sum: { amount: true },
    _count: { id: true },
    orderBy: { _sum: { amount: 'desc' } },
  });
  return ApiResponse.success(res, data.map((d) => ({
    category: d.category,
    total: d._sum.amount || 0,
    count: d._count.id,
  })));
});

// Monthly breakdown
router.get('/monthly', async (req, res) => {
  const expenses = await prisma.expense.findMany({
    where: { groupId: req.params.groupId, status: 'ACTIVE' },
    select: { amount: true, date: true, category: true },
    orderBy: { date: 'asc' },
  });

  const monthly = {};
  expenses.forEach((e) => {
    const key = `${new Date(e.date).getFullYear()}-${String(new Date(e.date).getMonth() + 1).padStart(2, '0')}`;
    if (!monthly[key]) monthly[key] = { month: key, total: 0, count: 0 };
    monthly[key].total += parseFloat(e.amount);
    monthly[key].count += 1;
  });

  return ApiResponse.success(res, Object.values(monthly));
});

// Member-wise breakdown
router.get('/member-wise', async (req, res) => {
  const splits = await prisma.expenseSplit.findMany({
    where: { expense: { groupId: req.params.groupId, status: 'ACTIVE' } },
    include: {
      user: { select: { id: true, name: true, avatarUrl: true } },
      expense: { select: { paidBy: true, amount: true } },
    },
  });

  const memberData = {};
  splits.forEach((s) => {
    const uid = s.userId;
    if (!memberData[uid]) {
      memberData[uid] = { user: s.user, totalOwed: 0, totalPaid: 0, netBalance: 0 };
    }
    memberData[uid].totalOwed += parseFloat(s.amount);
    if (s.expense.paidBy === uid) {
      memberData[uid].totalPaid += parseFloat(s.expense.amount);
    }
  });

  Object.values(memberData).forEach((m) => {
    m.netBalance = m.totalPaid - m.totalOwed;
  });

  return ApiResponse.success(res, Object.values(memberData));
});

module.exports = router;
