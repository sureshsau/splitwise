// src/services/group.service.js
const { addDays } = require('date-fns');
const { v4: uuidv4 } = require('uuid');
const prisma = require('../config/database');
const { sendEmail } = require('../utils/email');

const GROUP_SELECT = {
  id: true,
  name: true,
  description: true,
  avatarUrl: true,
  defaultCurrency: true,
  isActive: true,
  createdAt: true,
  creator: { select: { id: true, name: true, avatarUrl: true } },
  _count: { select: { members: true, expenses: true } },
};

// ─── Create Group ─────────────────────────────────────────────────────
const createGroup = async ({ name, description, defaultCurrency, userId }) => {
  const group = await prisma.$transaction(async (tx) => {
    const newGroup = await tx.group.create({
      data: {
        name,
        description,
        defaultCurrency: defaultCurrency || 'INR',
        createdBy: userId,
      },
    });

    // Auto-add creator as OWNER
    await tx.groupMember.create({
      data: { groupId: newGroup.id, userId, role: 'OWNER' },
    });

    // Create chat room for the group
    await tx.chatRoom.create({ data: { groupId: newGroup.id } });

    // Audit log
    await tx.auditLog.create({
      data: {
        groupId: newGroup.id,
        userId,
        action: 'GROUP_CREATED',
        entityType: 'Group',
        entityId: newGroup.id,
        newValue: { name, defaultCurrency },
      },
    });

    return newGroup;
  });

  return prisma.group.findUnique({ where: { id: group.id }, select: GROUP_SELECT });
};

// ─── Get User's Groups ─────────────────────────────────────────────────
const getUserGroups = async (userId) => {
  const memberships = await prisma.groupMember.findMany({
    where: { userId, leftAt: null },
    include: {
      group: {
        select: {
          ...GROUP_SELECT,
          members: {
            where: { leftAt: null },
            take: 4,
            include: { user: { select: { id: true, name: true, avatarUrl: true } } },
          },
        },
      },
    },
    orderBy: { joinedAt: 'desc' },
  });

  return memberships.map((m) => ({
    ...m.group,
    myRole: m.role,
    joinedAt: m.joinedAt,
  }));
};

// ─── Get Single Group ──────────────────────────────────────────────────
const getGroupById = async (groupId, userId) => {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      creator: { select: { id: true, name: true, avatarUrl: true } },
      members: {
        where: { leftAt: null },
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        orderBy: { joinedAt: 'asc' },
      },
      _count: { select: { expenses: true, settlements: true } },
    },
  });

  if (!group) {
    const error = new Error('Group not found');
    error.statusCode = 404;
    throw error;
  }

  const myMembership = group.members.find((m) => m.userId === userId);
  return { ...group, myRole: myMembership?.role };
};

// ─── Update Group ──────────────────────────────────────────────────────
const updateGroup = async ({ groupId, userId, data }) => {
  const old = await prisma.group.findUnique({ where: { id: groupId } });
  const updated = await prisma.group.update({ where: { id: groupId }, data });

  await prisma.auditLog.create({
    data: {
      groupId,
      userId,
      action: 'GROUP_UPDATED',
      entityType: 'Group',
      entityId: groupId,
      oldValue: old,
      newValue: data,
    },
  });

  return updated;
};

// ─── Delete Group (Owner only) ─────────────────────────────────────────
const deleteGroup = async ({ groupId, userId }) => {
  await prisma.group.update({
    where: { id: groupId },
    data: { isActive: false },
  });

  await prisma.auditLog.create({
    data: {
      groupId,
      userId,
      action: 'GROUP_UPDATED',
      entityType: 'Group',
      entityId: groupId,
      newValue: { isActive: false, deletedBy: userId },
    },
  });
};

// ─── Invite Member ─────────────────────────────────────────────────────
const inviteMember = async ({ groupId, email, role, invitedBy }) => {
  // Check if user already a member
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    const existingMember = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: existingUser.id } },
    });
    if (existingMember && !existingMember.leftAt) {
      const error = new Error('User is already a member of this group');
      error.statusCode = 409;
      throw error;
    }
  }

  // Revoke any pending invitations for this email in this group
  await prisma.groupInvitation.updateMany({
    where: { groupId, email, status: 'PENDING' },
    data: { status: 'REVOKED' },
  });

  const token = uuidv4();
  const inviter = await prisma.user.findUnique({
    where: { id: invitedBy },
    select: { name: true },
  });
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { name: true },
  });

  const invitation = await prisma.groupInvitation.create({
    data: {
      groupId,
      email,
      role: role || 'MEMBER',
      token,
      invitedBy,
      expiresAt: addDays(new Date(), 7),
    },
  });

  const inviteUrl = `${process.env.CLIENT_URL}/invite/accept?token=${token}`;
  sendEmail({
    to: email,
    template: 'groupInvitation',
    data: {
      inviterName: inviter.name,
      groupName: group.name,
      role: role || 'MEMBER',
      inviteUrl,
    },
  });

  await prisma.auditLog.create({
    data: {
      groupId,
      userId: invitedBy,
      action: 'MEMBER_INVITED',
      entityType: 'GroupInvitation',
      entityId: invitation.id,
      newValue: { email, role },
    },
  });

  return invitation;
};

// ─── Accept Invitation ─────────────────────────────────────────────────
const acceptInvitation = async ({ token, userId }) => {
  const invitation = await prisma.groupInvitation.findUnique({ where: { token } });

  if (!invitation) {
    const error = new Error('Invitation not found');
    error.statusCode = 404;
    throw error;
  }
  if (invitation.status !== 'PENDING') {
    const error = new Error(`Invitation is ${invitation.status.toLowerCase()}`);
    error.statusCode = 400;
    throw error;
  }
  if (invitation.expiresAt < new Date()) {
    await prisma.groupInvitation.update({
      where: { id: invitation.id },
      data: { status: 'EXPIRED' },
    });
    const error = new Error('Invitation has expired');
    error.statusCode = 400;
    throw error;
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (invitation.email !== user.email) {
    const error = new Error('This invitation was sent to a different email');
    error.statusCode = 403;
    throw error;
  }

  await prisma.$transaction([
    prisma.groupMember.upsert({
      where: { groupId_userId: { groupId: invitation.groupId, userId } },
      update: { role: invitation.role, leftAt: null, joinedAt: new Date() },
      create: {
        groupId: invitation.groupId,
        userId,
        role: invitation.role,
        invitedBy: invitation.invitedBy,
      },
    }),
    prisma.groupInvitation.update({
      where: { id: invitation.id },
      data: { status: 'ACCEPTED', acceptedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        groupId: invitation.groupId,
        userId,
        action: 'MEMBER_JOINED',
        entityType: 'GroupMember',
        entityId: invitation.groupId,
        newValue: { userId, role: invitation.role },
      },
    }),
  ]);

  return prisma.group.findUnique({
    where: { id: invitation.groupId },
    select: { id: true, name: true },
  });
};

// ─── Change Member Role ────────────────────────────────────────────────
const changeMemberRole = async ({ groupId, userId, targetUserId, newRole, changedBy }) => {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId: targetUserId } },
  });

  if (!membership) {
    const error = new Error('Member not found in group');
    error.statusCode = 404;
    throw error;
  }

  // Cannot demote owner
  if (membership.role === 'OWNER') {
    const error = new Error('Cannot change the role of the group owner');
    error.statusCode = 403;
    throw error;
  }

  const updated = await prisma.groupMember.update({
    where: { groupId_userId: { groupId, userId: targetUserId } },
    data: { role: newRole },
  });

  await prisma.auditLog.create({
    data: {
      groupId,
      userId: changedBy,
      action: 'MEMBER_ROLE_CHANGED',
      entityType: 'GroupMember',
      entityId: targetUserId,
      oldValue: { role: membership.role },
      newValue: { role: newRole },
    },
  });

  return updated;
};

// ─── Remove Member ─────────────────────────────────────────────────────
const removeMember = async ({ groupId, targetUserId, removedBy }) => {
  const membership = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId: targetUserId } },
  });

  if (!membership || membership.leftAt) {
    const error = new Error('Member not found in group');
    error.statusCode = 404;
    throw error;
  }

  if (membership.role === 'OWNER') {
    const error = new Error('Cannot remove the group owner');
    error.statusCode = 403;
    throw error;
  }

  await prisma.groupMember.update({
    where: { groupId_userId: { groupId, userId: targetUserId } },
    data: { leftAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      groupId,
      userId: removedBy,
      action: 'MEMBER_LEFT',
      entityType: 'GroupMember',
      entityId: targetUserId,
      newValue: { removedBy, targetUserId },
    },
  });
};

// ─── Get Group Balance Summary ─────────────────────────────────────────
const getGroupBalances = async (groupId) => {
  const members = await prisma.groupMember.findMany({
    where: { groupId, leftAt: null },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });

  const splits = await prisma.expenseSplit.findMany({
    where: {
      expense: { groupId, status: { not: 'SETTLED' } },
    },
    include: {
      expense: { select: { paidBy: true, amount: true, currencyId: true, status: true } },
    },
  });

  // Build balance map: userId → net balance (positive = owed to them)
  const balances = {};
  members.forEach((m) => {
    balances[m.userId] = { user: m.user, owes: {}, isOwed: {} };
  });

  splits.forEach((split) => {
    const payerId = split.expense.paidBy;
    const splitUserId = split.userId;
    const amount = parseFloat(split.amount);

    if (payerId !== splitUserId) {
      // splitUser owes payer
      if (!balances[splitUserId]) return;
      if (!balances[splitUserId].owes[payerId]) balances[splitUserId].owes[payerId] = 0;
      balances[splitUserId].owes[payerId] += amount;

      if (!balances[payerId]) return;
      if (!balances[payerId].isOwed[splitUserId]) balances[payerId].isOwed[splitUserId] = 0;
      balances[payerId].isOwed[splitUserId] += amount;
    }
  });

  return Object.values(balances);
};

module.exports = {
  createGroup,
  getUserGroups,
  getGroupById,
  updateGroup,
  deleteGroup,
  inviteMember,
  acceptInvitation,
  changeMemberRole,
  removeMember,
  getGroupBalances,
};
