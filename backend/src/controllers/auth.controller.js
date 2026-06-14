// src/controllers/auth.controller.js
const authService = require('../services/auth.service');
const ApiResponse = require('../utils/apiResponse');

const register = async (req, res) => {
  const { name, email, password } = req.body;
  const user = await authService.register({ name, email, password });
  return ApiResponse.created(res, user, 'Account created. Please verify your email.');
};

const verifyEmail = async (req, res) => {
  const { token } = req.query;
  const result = await authService.verifyEmail(token);
  return ApiResponse.success(res, null, result.message);
};

const login = async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login({
    email,
    password,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });
  // Set refresh token as httpOnly cookie
  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
  return ApiResponse.success(res, {
    accessToken: result.accessToken,
    user: result.user,
  }, 'Login successful');
};

const refresh = async (req, res) => {
  const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
  if (!refreshToken) return ApiResponse.unauthorized(res, 'No refresh token');
  const result = await authService.refreshAccessToken(refreshToken);
  return ApiResponse.success(res, result, 'Token refreshed');
};

const logout = async (req, res) => {
  const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
  await authService.logout(refreshToken);
  res.clearCookie('refreshToken');
  return ApiResponse.success(res, null, 'Logged out successfully');
};

const forgotPassword = async (req, res) => {
  const { email } = req.body;
  const result = await authService.forgotPassword(email);
  return ApiResponse.success(res, null, result.message);
};

const resetPassword = async (req, res) => {
  const { token, password } = req.body;
  const result = await authService.resetPassword({ token, password });
  return ApiResponse.success(res, null, result.message);
};

const me = async (req, res) => {
  return ApiResponse.success(res, req.user);
};

module.exports = { register, verifyEmail, login, refresh, logout, forgotPassword, resetPassword, me };
