/**
 * src/controllers/auth.controller.js
 */
const authService           = require('../services/auth.service');
const { successResponse }   = require('../utils/response');
const asyncHandler          = require('../utils/asyncHandler');

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return successResponse(res, { message: 'Registration successful', data: result, statusCode: 201 });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return successResponse(res, { message: 'Login successful', data: result });
});

const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  await authService.logout(token);
  res.clearCookie('refreshToken');
  return successResponse(res, { message: 'Logged out successfully' });
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!token) {
    return res.status(401).json({ success: false, error: 'Unauthorized', message: 'No refresh token' });
  }
  const result = await authService.refresh(token);
  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  return successResponse(res, { message: 'Token refreshed', data: result });
});

const forgotPassword = asyncHandler(async (req, res) => {
  // Placeholder — full email flow would need SMTP integration
  return successResponse(res, { message: 'If an account exists with that email, a reset link has been sent.' });
});

const resetPassword = asyncHandler(async (req, res) => {
  // Placeholder — full token verification would be implemented here
  return successResponse(res, { message: 'Password reset successfully.' });
});

module.exports = { register, login, logout, refresh, forgotPassword, resetPassword };
