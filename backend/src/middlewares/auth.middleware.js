// src/middlewares/auth.middleware.js
const { verifyAccessToken } = require('../utils/jwt');
const ApiResponse = require('../utils/apiResponse');
const prisma = require('../config/database');

// Verify JWT and attach user to request
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.unauthorized(res, 'No token provided');
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        isVerified: true,
        isActive: true,
      },
    });

    if (!user) return ApiResponse.unauthorized(res, 'User not found');
    if (!user.isActive) return ApiResponse.unauthorized(res, 'Account deactivated');

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return ApiResponse.unauthorized(res, 'Token expired');
    }
    return ApiResponse.unauthorized(res, 'Invalid token');
  }
};

// Check email verification
const requireVerified = (req, res, next) => {
  if (!req.user.isVerified) {
    return ApiResponse.forbidden(res, 'Please verify your email first');
  }
  next();
};

// Check if user is a member of the group
const requireGroupMember = async (req, res, next) => {
  try {
    const groupId = req.params.groupId || req.params.gid;
    const userId = req.user.id;

    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });

    if (!membership || membership.leftAt) {
      return ApiResponse.forbidden(res, 'You are not a member of this group');
    }

    req.membership = membership;
    next();
  } catch (error) {
    next(error);
  }
};

// Check if user has minimum role in group
const requireRole = (...roles) => {
  return async (req, res, next) => {
    try {
      const groupId = req.params.groupId || req.params.gid;
      const userId = req.user.id;

      const membership = await prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId, userId } },
      });

      if (!membership || membership.leftAt) {
        return ApiResponse.forbidden(res, 'You are not a member of this group');
      }

      const roleHierarchy = { OWNER: 4, ADMIN: 3, MEMBER: 2, VIEWER: 1 };
      const userLevel = roleHierarchy[membership.role] || 0;
      const requiredLevel = Math.min(...roles.map((r) => roleHierarchy[r] || 0));

      if (userLevel < requiredLevel) {
        return ApiResponse.forbidden(res, `Requires ${roles.join(' or ')} role`);
      }

      req.membership = membership;
      next();
    } catch (error) {
      next(error);
    }
  };
};

module.exports = { authenticate, requireVerified, requireGroupMember, requireRole };
