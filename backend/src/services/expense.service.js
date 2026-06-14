// src/services/expense.service.js
const prisma = require('../config/database');
const { getFileUrl } = require('../middlewares/upload.middleware');

// ─── Split Calculator ──────────────────────────────────────────────────
const calculateSplits = ({ splitType, totalAmount, members }) => {
  const splits = [];

  switch (splitType) {
    case 'EQUAL': {
      const each = parseFloat((totalAmount / members.length).toFixed(2));
      const remainder = parseFloat((totalAmount - each * members.length).toFixed(2));
      members.forEach((m, i) => {
        splits.push({ userId: m.userId, amount: i === 0 ? each + remainder : each });
      });
      break;
    }

    case 'EXACT': {
      const total = members.reduce((sum, m) => sum + m.amount, 0);
      if (Math.abs(total - totalAmount) > 0.01) {
        const error = new Error(`Exact split amounts (${total}) must equal total (${totalAmount})`);
        error.statusCode = 400;
        throw error;
      }
      members.forEach((m) => splits.push({ userId: m.userId, amount: m.amount }));
      break;
    }

    case 'PERCENTAGE': {
      const totalPct = members.reduce((sum, m) => sum + m.percentage, 0);
      if (Math.abs(totalPct - 100) > 0.01) {
        const error = new Error(`Percentages must sum to 100 (got ${totalPct})`);
        error.statusCode = 400;
        throw error;
      }
      members.forEach((m) => {
        const amount = parseFloat(((m.percentage / 100) * totalAmount).toFixed(2));
        splits.push({ userId: m.userId, amount, percentage: m.percentage });
      });
      break;
    }

    case 'SHARES': {
      const totalShares = members.reduce((sum, m) => sum + m.shares, 0);
      if (totalShares <= 0) {
        const error = new Error('Total shares must be greater than 0');
        error.statusCode = 400;
        throw error;
      }
      members.forEach((m) => {
        const amount = parseFloat(((m.shares / totalShares) * totalAmount).toFixed(2));
        splits.push({ userId: m.userId, amount, shares: m.shares });
      });
      break;
    }

    default:
      throw new Error(`Unknown split type: ${splitType}`);
  }

  return splits;
};

// ─── Create Expense ───────────────────────────────────────────────────
const createExpense = async ({
  groupId, userId, title, description, amount, currencyId,
  category, date, splitType, members, isSettlement = false,
}) => {
  // Validate members are in group
  const groupMembers = await prisma.groupMember.findMany({
    where: { groupId, leftAt: null },
    select: { userId: true },
  });
  const groupMemberIds = groupMembers.map((m) => m.userId);

  const invalidMembers = members.filter((m) => !groupMemberIds.includes(m.userId));
  if (invalidMembers.length > 0) {
    const error = new Error('Some members are not in this group');
    error.statusCode = 400;
    throw error;
  }

  const splits = calculateSplits({ splitType, totalAmount: parseFloat(amount), members });

  const expense = await prisma.$transaction(async (tx) => {
    const newExpense = await tx.expense.create({
      data: {
        groupId, paidBy: userId, createdBy: userId,
        title, description, amount, currencyId,
        category: category || 'OTHER',
        date: new Date(date),
        splitType, isSettlement,
        splits: { create: splits },
      },
      include: {
        payer: { select: { id: true, name: true, avatarUrl: true } },
        currency: true,
        splits: {
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        groupId, userId,
        action: 'EXPENSE_CREATED',
        entityType: 'Expense',
        entityId: newExpense.id,
        newValue: { title, amount, splitType, category },
      },
    });

    // Notify other members
    const otherMembers = groupMemberIds.filter((id) => id !== userId);
    if (otherMembers.length > 0) {
      await tx.notification.createMany({
        data: otherMembers.map((memberId) => ({
          userId: memberId,
          groupId,
          type: 'NEW_EXPENSE',
          title: 'New Expense Added',
          body: `${newExpense.payer.name} added "${title}" of ${amount}`,
          data: { expenseId: newExpense.id, amount, groupId },
        })),
      });
    }

    return newExpense;
  });

  return expense;
};

// ─── List Expenses ────────────────────────────────────────────────────
const listExpenses = async ({ groupId, filters = {}, page = 1, limit = 20 }) => {
  const skip = (page - 1) * limit;
  const where = { groupId, ...filters };

  const [expenses, total] = await Promise.all([
    prisma.expense.findMany({
      where,
      include: {
        payer: { select: { id: true, name: true, avatarUrl: true } },
        currency: { select: { code: true, symbol: true } },
        splits: {
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        },
        attachments: true,
        _count: { select: { splits: true } },
      },
      orderBy: { date: 'desc' },
      skip,
      take: limit,
    }),
    prisma.expense.count({ where }),
  ]);

  return {
    data: expenses,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
};

// ─── Get Expense by ID ─────────────────────────────────────────────────
const getExpenseById = async (expenseId) => {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    include: {
      payer: { select: { id: true, name: true, avatarUrl: true } },
      creator: { select: { id: true, name: true, avatarUrl: true } },
      currency: true,
      splits: {
        include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      },
      attachments: true,
      dispute: true,
      receipt: true,
    },
  });

  if (!expense) {
    const error = new Error('Expense not found');
    error.statusCode = 404;
    throw error;
  }

  return expense;
};

// ─── Update Expense ───────────────────────────────────────────────────
const updateExpense = async ({ expenseId, userId, data, members }) => {
  const old = await prisma.expense.findUnique({ where: { id: expenseId } });
  if (!old) {
    const error = new Error('Expense not found');
    error.statusCode = 404;
    throw error;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const newAmount = data.amount || old.amount;
    const newSplitType = data.splitType || old.splitType;

    // Recalculate splits if members or amount changed
    let splitsData = null;
    if (members && members.length > 0) {
      splitsData = calculateSplits({
        splitType: newSplitType,
        totalAmount: parseFloat(newAmount),
        members,
      });
    }

    const updatedExpense = await tx.expense.update({
      where: { id: expenseId },
      data: {
        ...data,
        date: data.date ? new Date(data.date) : old.date,
        ...(splitsData && {
          splits: {
            deleteMany: {},
            create: splitsData,
          },
        }),
      },
      include: {
        payer: { select: { id: true, name: true, avatarUrl: true } },
        currency: true,
        splits: {
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        groupId: old.groupId, userId,
        action: 'EXPENSE_UPDATED',
        entityType: 'Expense',
        entityId: expenseId,
        oldValue: { title: old.title, amount: old.amount },
        newValue: data,
      },
    });

    return updatedExpense;
  });

  return updated;
};

// ─── Add Attachment ────────────────────────────────────────────────────
const addAttachment = async ({ expenseId, file, folder }) => {
  const url = getFileUrl(folder, file.filename);
  return prisma.expenseAttachment.create({
    data: {
      expenseId,
      url,
      type: file.mimetype,
      filename: file.originalname,
      size: file.size,
    },
  });
};

// ─── Raise Dispute ─────────────────────────────────────────────────────
const raiseDispute = async ({ expenseId, userId, reason }) => {
  const expense = await prisma.expense.findUnique({ where: { id: expenseId } });
  if (!expense) {
    const error = new Error('Expense not found');
    error.statusCode = 404;
    throw error;
  }

  const existingDispute = await prisma.dispute.findUnique({ where: { expenseId } });
  if (existingDispute) {
    const error = new Error('A dispute already exists for this expense');
    error.statusCode = 409;
    throw error;
  }

  const [dispute] = await prisma.$transaction([
    prisma.dispute.create({
      data: { expenseId, raisedBy: userId, reason },
      include: {
        raiser: { select: { id: true, name: true } },
        expense: { select: { title: true, groupId: true } },
      },
    }),
    prisma.expense.update({
      where: { id: expenseId },
      data: { status: 'DISPUTED' },
    }),
    prisma.auditLog.create({
      data: {
        groupId: expense.groupId, userId,
        action: 'DISPUTE_RAISED',
        entityType: 'Dispute',
        entityId: expenseId,
        newValue: { reason },
      },
    }),
  ]);

  return dispute;
};

// ─── Get My Balance Explanation ────────────────────────────────────────
const explainBalance = async ({ groupId, userId }) => {
  const splits = await prisma.expenseSplit.findMany({
    where: {
      userId,
      expense: { groupId, status: { not: 'SETTLED' }, paidBy: { not: userId } },
    },
    include: {
      expense: {
        select: {
          id: true, title: true, amount: true, date: true,
          payer: { select: { id: true, name: true } },
          currency: { select: { code: true, symbol: true } },
        },
      },
    },
    orderBy: { expense: { date: 'desc' } },
  });

  const breakdown = splits.map((s) => ({
    expenseId: s.expense.id,
    title: s.expense.title,
    date: s.expense.date,
    paidBy: s.expense.payer.name,
    youOwe: parseFloat(s.amount),
    currency: s.expense.currency.symbol,
  }));

  const totalOwed = breakdown.reduce((sum, b) => sum + b.youOwe, 0);

  return { breakdown, totalOwed };
};

module.exports = {
  createExpense,
  listExpenses,
  getExpenseById,
  updateExpense,
  addAttachment,
  raiseDispute,
  explainBalance,
  calculateSplits,
};
