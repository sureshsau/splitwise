// src/services/auth.service.js
const bcrypt = require('bcryptjs');
const { addDays, addHours } = require('date-fns');
const prisma = require('../config/database');
const { generateTokenPair, verifyRefreshToken } = require('../utils/jwt');
const { generateVerificationToken } = require('../utils/crypto');
const { sendEmail } = require('../utils/email');
const logger = require('../utils/logger');

// ─── Register ────────────────────────────────────────────────────────
const register = async ({ name, email, password }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const error = new Error('Email already registered');
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const verificationToken = generateVerificationToken();
  const verificationExpiry = addHours(new Date(), 24);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      verificationToken,
      verificationExpiry,
    },
    select: { id: true, name: true, email: true, isVerified: true, createdAt: true },
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user.id,
      newValue: { email, name },
    },
  });

  // Send verification email (non-blocking)
  const verificationUrl = `${process.env.CLIENT_URL}/verify-email?token=${verificationToken}`;
  sendEmail({
    to: email,
    template: 'verifyEmail',
    data: { name, verificationUrl },
  });

  return user;
};

// ─── Verify Email ────────────────────────────────────────────────────
const verifyEmail = async (token) => {
  const user = await prisma.user.findFirst({
    where: {
      verificationToken: token,
      verificationExpiry: { gt: new Date() },
    },
  });

  if (!user) {
    const error = new Error('Invalid or expired verification token');
    error.statusCode = 400;
    throw error;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      isVerified: true,
      verificationToken: null,
      verificationExpiry: null,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'USER_VERIFIED',
      entityType: 'User',
      entityId: user.id,
    },
  });

  return { message: 'Email verified successfully' };
};

// ─── Login ───────────────────────────────────────────────────────────
const login = async ({ email, password, ipAddress, userAgent }) => {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  if (!user.isActive) {
    const error = new Error('Account is deactivated');
    error.statusCode = 403;
    throw error;
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  const { accessToken, refreshToken } = generateTokenPair({ userId: user.id });

  // Save refresh token
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      token: refreshToken,
      expiresAt: addDays(new Date(), 7),
    },
  });

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      isVerified: user.isVerified,
    },
  };
};

// ─── Refresh Token ───────────────────────────────────────────────────
const refreshAccessToken = async (refreshToken) => {
  const decoded = verifyRefreshToken(refreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
    include: { user: true },
  });

  if (!storedToken || storedToken.revokedAt || storedToken.expiresAt < new Date()) {
    const error = new Error('Invalid or expired refresh token');
    error.statusCode = 401;
    throw error;
  }

  const { accessToken } = generateTokenPair({ userId: decoded.userId });
  return { accessToken };
};

// ─── Logout ──────────────────────────────────────────────────────────
const logout = async (refreshToken) => {
  if (refreshToken) {
    await prisma.refreshToken.updateMany({
      where: { token: refreshToken },
      data: { revokedAt: new Date() },
    });
  }
  return { message: 'Logged out successfully' };
};

// ─── Forgot Password ─────────────────────────────────────────────────
const forgotPassword = async (email) => {
  const user = await prisma.user.findUnique({ where: { email } });

  // Always return success (security: don't reveal if email exists)
  if (!user) return { message: 'If this email exists, a reset link has been sent' };

  const resetToken = generateVerificationToken();
  const resetTokenExpiry = addHours(new Date(), 1);

  await prisma.user.update({
    where: { id: user.id },
    data: { resetToken, resetTokenExpiry },
  });

  const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}`;
  sendEmail({
    to: email,
    template: 'resetPassword',
    data: { name: user.name, resetUrl },
  });

  return { message: 'If this email exists, a reset link has been sent' };
};

// ─── Reset Password ──────────────────────────────────────────────────
const resetPassword = async ({ token, password }) => {
  const user = await prisma.user.findFirst({
    where: {
      resetToken: token,
      resetTokenExpiry: { gt: new Date() },
    },
  });

  if (!user) {
    const error = new Error('Invalid or expired reset token');
    error.statusCode = 400;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      resetToken: null,
      resetTokenExpiry: null,
    },
  });

  // Revoke all refresh tokens on password reset
  await prisma.refreshToken.updateMany({
    where: { userId: user.id },
    data: { revokedAt: new Date() },
  });

  return { message: 'Password reset successfully' };
};

module.exports = {
  register,
  verifyEmail,
  login,
  refreshAccessToken,
  logout,
  forgotPassword,
  resetPassword,
};
