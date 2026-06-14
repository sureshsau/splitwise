// src/services/settlement.service.js
// Minimum Transaction Settlement Algorithm (Debt Simplification)
const prisma = require('../config/database');
const { sendEmail } = require('../utils/email');

// ─── Minimum Transactions Algorithm ────────────────────────────────────
// Uses a greedy approach: always pair the person who owes the most
// with the person who is owed the most
const calculateMinimumSettlements = (balances) => {
  // Build net balance map: userId → net amount (+ve = owed to them, -ve = owes)
  const net = {};

  balances.forEach(({ payerId, payeeId, amount }) => {
    net[payerId] = (net[payerId] || 0) - amount;
    net[payeeId] = (net[payeeId] || 0) + amount;
  });

  const creditors = []; // people who are owed money
  const debtors = [];   // people who owe money

  Object.entries(net).forEach(([userId, amount]) => {
    if (amount > 0.01) creditors.push({ userId, amount });
    else if (amount < -0.01) debtors.push({ userId, amount: -amount });
  });

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const transactions = [];

  while (creditors.length > 0 && debtors.length > 0) {
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);

    transactions.push({
      payerId: debtor.userId,
      payeeId: creditor.userId,
      amount: parseFloat(amount.toFixed(2)),
    });

    creditor.amount -= amount;
    debtor.amount -= amount;

    if (creditor.amount < 0.01) creditors.shift();
    if (debtor.amount < 0.01) debtors.shift();
  }

  return transactions;
};

// ─── Get/Compute Group Settlements ─────────────────────────────────────
const getGroupSettlements = async (groupId) => {
  // Get all active (non-settled) expense splits
  const splits = await prisma.expenseSplit.findMany({
    where: {
      expense: { groupId, status: 'ACTIVE', isSettlement: false },
      isPaid: false,
    },
    include: {
      expense: { select: { paidBy: true, amount: true } },
      user: { select: { id: true, name: true, avatarUrl: true } },
    },
  });

  // Build raw debts
  const rawDebts = [];
  splits.forEach((split) => {
    const payerId = split.expense.paidBy;
    const debtorId = split.userId;
    if (payerId !== debtorId) {
      rawDebts.push({
        payerId: debtorId, // debtor
        payeeId: payerId,  // creditor
        amount: parseFloat(split.amount),
      });
    }
  });

  const optimized = calculateMinimumSettlements(rawDebts);

  // Get user info for each transaction
  const userIds = [...new Set(optimized.flatMap((t) => [t.payerId, t.payeeId]))];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, avatarUrl: true },
  });
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  // Get group's default currency
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { defaultCurrency: true },
  });
  const currency = await prisma.currency.findUnique({
    where: { code: group.defaultCurrency },
  });

  return optimized.map((t) => ({
    payerId: t.payerId,
    payer: userMap[t.payerId],
    payeeId: t.payeeId,
    payee: userMap[t.payeeId],
    amount: t.amount,
    currency: currency?.symbol || '₹',
    currencyCode: group.defaultCurrency,
  }));
};

// ─── Record Settled Payment ─────────────────────────────────────────────
const recordSettlement = async ({ groupId, payerId, payeeId, amount, currencyId, note, createdBy }) => {
  const currency = await prisma.currency.findUnique({ where: { id: currencyId } });

  const settlement = await prisma.$transaction(async (tx) => {
    const s = await tx.settlement.create({
      data: {
        groupId, payerId, payeeId, amount, currencyId,
        status: 'PENDING', note,
      },
      include: {
        payer: { select: { id: true, name: true, email: true } },
        payee: { select: { id: true, name: true, email: true } },
        currency: true,
        group: { select: { name: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        groupId, userId: createdBy,
        action: 'SETTLEMENT_CREATED',
        entityType: 'Settlement',
        entityId: s.id,
        newValue: { payerId, payeeId, amount },
      },
    });

    // Notify payee
    await tx.notification.create({
      data: {
        userId: payeeId, groupId,
        type: 'SETTLEMENT_CREATED',
        title: 'Payment Recorded',
        body: `${s.payer.name} marked a payment of ${currency?.symbol}${amount} to you`,
        data: { settlementId: s.id },
      },
    });

    return s;
  });

  return settlement;
};

// ─── Vote on Settlement ─────────────────────────────────────────────────
const voteOnSettlement = async ({ settlementId, userId, action, comment }) => {
  const settlement = await prisma.settlement.findUnique({
    where: { id: settlementId },
    include: { group: { include: { members: { where: { leftAt: null } } } } },
  });

  if (!settlement) {
    const error = new Error('Settlement not found');
    error.statusCode = 404;
    throw error;
  }

  // Upsert vote
  await prisma.settlementApproval.upsert({
    where: { settlementId_userId: { settlementId, userId } },
    update: { action, comment },
    create: { settlementId, userId, action, comment },
  });

  // Check approval status
  const totalMembers = settlement.group.members.length;
  const approvals = await prisma.settlementApproval.findMany({
    where: { settlementId },
  });

  const approveCount = approvals.filter((a) => a.action === 'APPROVE').length;
  const rejectCount = approvals.filter((a) => a.action === 'REJECT').length;

  let newStatus = 'PENDING';
  if (approveCount === totalMembers) newStatus = 'FULLY_APPROVED';
  else if (approveCount > 0) newStatus = 'PARTIALLY_APPROVED';
  if (rejectCount > 0) newStatus = 'PENDING'; // Reset if anyone rejects

  const updated = await prisma.settlement.update({
    where: { id: settlementId },
    data: { status: newStatus },
    include: {
      payer: { select: { id: true, name: true } },
      payee: { select: { id: true, name: true } },
      currency: true,
      approvals: { include: { user: { select: { id: true, name: true } } } },
    },
  });

  return { ...updated, approveCount, totalMembers };
};

// ─── Commit Settlement ──────────────────────────────────────────────────
const commitSettlement = async ({ settlementId, userId }) => {
  const settlement = await prisma.settlement.findUnique({
    where: { id: settlementId },
    include: {
      payer: { select: { id: true, name: true, email: true } },
      payee: { select: { id: true, name: true, email: true } },
      currency: true,
      group: { select: { name: true } },
    },
  });

  if (!settlement) {
    const error = new Error('Settlement not found');
    error.statusCode = 404;
    throw error;
  }

  const committed = await prisma.$transaction(async (tx) => {
    const s = await tx.settlement.update({
      where: { id: settlementId },
      data: { status: 'COMMITTED', settledAt: new Date() },
    });

    await tx.auditLog.create({
      data: {
        groupId: settlement.groupId, userId,
        action: 'SETTLEMENT_COMMITTED',
        entityType: 'Settlement',
        entityId: settlementId,
        newValue: { status: 'COMMITTED' },
      },
    });

    await tx.notification.createMany({
      data: [
        {
          userId: settlement.payerId,
          groupId: settlement.groupId,
          type: 'SETTLEMENT_APPROVED',
          title: 'Settlement Committed ✅',
          body: `Your payment of ${settlement.currency.symbol}${settlement.amount} to ${settlement.payee.name} is confirmed`,
          data: { settlementId },
        },
        {
          userId: settlement.payeeId,
          groupId: settlement.groupId,
          type: 'SETTLEMENT_APPROVED',
          title: 'Payment Received ✅',
          body: `${settlement.payer.name} paid you ${settlement.currency.symbol}${settlement.amount}`,
          data: { settlementId },
        },
      ],
    });

    return s;
  });

  // Send emails (non-blocking)
  sendEmail({
    to: settlement.payer.email,
    template: 'settlementConfirmation',
    data: {
      payerName: settlement.payer.name,
      payeeName: settlement.payee.name,
      amount: settlement.amount,
      currency: settlement.currency.symbol,
      groupName: settlement.group.name,
    },
  });

  return committed;
};

const getRecordedSettlements = async (groupId) => {
  return prisma.settlement.findMany({
    where: { groupId },
    include: {
      payer: { select: { id: true, name: true, avatarUrl: true } },
      payee: { select: { id: true, name: true, avatarUrl: true } },
      currency: true,
      approvals: { include: { user: { select: { id: true, name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });
};

module.exports = {
  calculateMinimumSettlements,
  getGroupSettlements,
  recordSettlement,
  voteOnSettlement,
  commitSettlement,
  getRecordedSettlements,
};
