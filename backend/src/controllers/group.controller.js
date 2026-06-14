// src/controllers/group.controller.js
const groupService = require('../services/group.service');
const ApiResponse = require('../utils/apiResponse');
const { getFileUrl } = require('../middlewares/upload.middleware');

const createGroup = async (req, res) => {
  const { name, description, defaultCurrency } = req.body;
  const group = await groupService.createGroup({
    name, description, defaultCurrency, userId: req.user.id,
  });
  return ApiResponse.created(res, group, 'Group created successfully');
};

const getUserGroups = async (req, res) => {
  const groups = await groupService.getUserGroups(req.user.id);
  return ApiResponse.success(res, groups);
};

const getGroupById = async (req, res) => {
  const group = await groupService.getGroupById(req.params.groupId, req.user.id);
  return ApiResponse.success(res, group);
};

const updateGroup = async (req, res) => {
  const { name, description, defaultCurrency } = req.body;
  const group = await groupService.updateGroup({
    groupId: req.params.groupId,
    userId: req.user.id,
    data: { name, description, defaultCurrency },
  });
  return ApiResponse.success(res, group, 'Group updated');
};

const updateGroupAvatar = async (req, res) => {
  if (!req.file) return ApiResponse.error(res, 'No file uploaded', 400);
  const avatarUrl = getFileUrl('avatars', req.file.filename);
  const group = await groupService.updateGroup({
    groupId: req.params.groupId,
    userId: req.user.id,
    data: { avatarUrl },
  });
  return ApiResponse.success(res, { avatarUrl: group.avatarUrl }, 'Avatar updated');
};

const deleteGroup = async (req, res) => {
  await groupService.deleteGroup({ groupId: req.params.groupId, userId: req.user.id });
  return ApiResponse.success(res, null, 'Group deleted');
};

const inviteMember = async (req, res) => {
  const { email, role } = req.body;
  const invitation = await groupService.inviteMember({
    groupId: req.params.groupId,
    email, role,
    invitedBy: req.user.id,
  });
  return ApiResponse.created(res, invitation, 'Invitation sent');
};

const acceptInvitation = async (req, res) => {
  const { token } = req.params;
  const group = await groupService.acceptInvitation({ token, userId: req.user.id });
  return ApiResponse.success(res, group, 'Joined group successfully');
};

const changeMemberRole = async (req, res) => {
  const { role } = req.body;
  const updated = await groupService.changeMemberRole({
    groupId: req.params.groupId,
    userId: req.user.id,
    targetUserId: req.params.userId,
    newRole: role,
    changedBy: req.user.id,
  });
  return ApiResponse.success(res, updated, 'Role updated');
};

const removeMember = async (req, res) => {
  await groupService.removeMember({
    groupId: req.params.groupId,
    targetUserId: req.params.userId,
    removedBy: req.user.id,
  });
  return ApiResponse.success(res, null, 'Member removed');
};

const getGroupBalances = async (req, res) => {
  const balances = await groupService.getGroupBalances(req.params.groupId);
  return ApiResponse.success(res, balances);
};

module.exports = {
  createGroup, getUserGroups, getGroupById, updateGroup, updateGroupAvatar,
  deleteGroup, inviteMember, acceptInvitation, changeMemberRole, removeMember,
  getGroupBalances,
};
