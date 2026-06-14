// src/services/statement.service.js
const prisma = require('../config/database');

const createStatement = async ({ groupId, title, description, amount, currencyId, proofUrl, createdBy }) => {
  const statement = await prisma.$transaction(async (tx) => {
    const s = await tx.statement.create({
      data: {
        groupId,
        createdBy,
        title,
        description,
        amount,
        currencyId,
        proofUrl,
        status: 'DRAFT',
      },
      include: {
        creator: { select: { id: true, name: true } },
        currency: true,
      },
    });

    await tx.auditLog.create({
      data: {
        groupId,
        userId: createdBy,
        action: 'STATEMENT_CREATED',
        entityType: 'Statement',
        entityId: s.id,
        newValue: { title, amount },
      },
    });

    return s;
  });

  return statement;
};

const getGroupStatements = async (groupId) => {
  return prisma.statement.findMany({
    where: { groupId },
    include: {
      creator: { select: { id: true, name: true, avatarUrl: true } },
      currency: true,
      approvals: { include: { user: { select: { id: true, name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });
};

const getStatementById = async (statementId) => {
  const statement = await prisma.statement.findUnique({
    where: { id: statementId },
    include: {
      creator: { select: { id: true, name: true, avatarUrl: true } },
      currency: true,
      approvals: { include: { user: { select: { id: true, name: true } } } },
    },
  });

  if (!statement) {
    const error = new Error('Statement not found');
    error.statusCode = 404;
    throw error;
  }

  return statement;
};

const voteOnStatement = async ({ statementId, userId, action, comment }) => {
  const statement = await prisma.statement.findUnique({
    where: { id: statementId },
    include: {
      group: { include: { members: { where: { leftAt: null } } } },
    },
  });

  if (!statement) {
    const error = new Error('Statement not found');
    error.statusCode = 404;
    throw error;
  }

  if (statement.status === 'COMMITTED') {
    const error = new Error('Cannot vote on a committed statement');
    error.statusCode = 400;
    throw error;
  }

  // Record vote
  await prisma.statementApproval.upsert({
    where: { statementId_userId: { statementId, userId } },
    update: { action, comment },
    create: { statementId, userId, action, comment },
  });

  // Calculate new status
  const totalMembers = statement.group.members.length;
  const approvals = await prisma.statementApproval.findMany({
    where: { statementId },
  });

  const approveCount = approvals.filter((a) => a.action === 'APPROVE').length;
  const rejectCount = approvals.filter((a) => a.action === 'REJECT').length;

  let newStatus = 'PENDING_REVIEW';
  if (approveCount === totalMembers) {
    newStatus = 'FULLY_APPROVED';
  } else if (approveCount > 0) {
    newStatus = 'PARTIALLY_APPROVED';
  }
  if (rejectCount > 0) {
    newStatus = 'REJECTED';
  }

  const updated = await prisma.statement.update({
    where: { id: statementId },
    data: { status: newStatus },
    include: {
      creator: { select: { id: true, name: true } },
      currency: true,
      approvals: { include: { user: { select: { id: true, name: true } } } },
    },
  });

  return { ...updated, approveCount, totalMembers };
};

const commitStatement = async ({ statementId, userId }) => {
  const statement = await prisma.statement.findUnique({
    where: { id: statementId },
    include: {
      group: { include: { members: { where: { leftAt: null } } } },
      creator: { select: { id: true, name: true } },
    },
  });

  if (!statement) {
    const error = new Error('Statement not found');
    error.statusCode = 404;
    throw error;
  }

  if (statement.status === 'COMMITTED') {
    const error = new Error('Statement is already committed');
    error.statusCode = 400;
    throw error;
  }

  const committed = await prisma.$transaction(async (tx) => {
    // 1. Create a regular split expense for this statement amount
    const members = statement.group.members;
    const splitAmount = parseFloat((parseFloat(statement.amount) / members.length).toFixed(2));
    
    const expense = await tx.expense.create({
      data: {
        groupId: statement.groupId,
        paidBy: statement.createdBy,
        createdBy: userId,
        title: `[Statement] ${statement.title}`,
        description: statement.description || 'Generated from approved statement',
        amount: statement.amount,
        currencyId: statement.currencyId,
        category: 'OTHER',
        date: new Date(),
        splitType: 'EQUAL',
        status: 'ACTIVE',
        splits: {
          create: members.map((m) => ({
            userId: m.userId,
            amount: splitAmount,
          })),
        },
      },
    });

    // 2. Update Statement Status
    const updatedStatement = await tx.statement.update({
      where: { id: statementId },
      data: { status: 'COMMITTED' },
    });

    // 3. Log audit action
    await tx.auditLog.create({
      data: {
        groupId: statement.groupId,
        userId,
        action: 'STATEMENT_COMMITTED',
        entityType: 'Statement',
        entityId: statementId,
        newValue: { status: 'COMMITTED', expenseId: expense.id },
      },
    });

    // 4. Notify members
    await tx.notification.createMany({
      data: members.map((m) => ({
        userId: m.userId,
        groupId: statement.groupId,
        type: 'STATEMENT_APPROVED',
        title: 'Statement Committed',
        body: `Statement "${statement.title}" was committed as a shared expense of ${statement.amount}`,
        data: { statementId, expenseId: expense.id },
      })),
    });

    return updatedStatement;
  });

  return committed;
};

module.exports = {
  createStatement,
  getGroupStatements,
  getStatementById,
  voteOnStatement,
  commitStatement,
};
