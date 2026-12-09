import { Router } from 'express';
import { env } from '../../config/env.js';
import { created, ok } from '../../lib/response.js';
import { AppError, unauthorized } from '../../lib/errors.js';
import { passwordResetAvailable } from '../../mail/index.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { getValid, validate } from '../../middleware/validate.js';
import { clearRefreshCookie, readRefreshCookie, setRefreshCookie } from './cookies.js';
import { forgotPasswordSchemas, googleLoginSchemas, loginSchemas, registerSchemas, resetPasswordSchemas } from './schemas.js';
import * as service from './service.js';

export const authRouter = Router();

const authLimiter = createRateLimiter({ limit: env.AUTH_RATE_LIMIT_PER_MINUTE });
const resetLimiter = createRateLimiter({ limit: env.PASSWORD_RESET_RATE_LIMIT, windowMs: 15 * 60_000 });

authRouter.post('/register', authLimiter, validate(registerSchemas), async (req, res) => {
  const { body } = getValid(req, registerSchemas);
  const { session, refreshToken } = await service.register(body);
  setRefreshCookie(res, refreshToken);
  created(res, session, 'Registrasi berhasil');
});

authRouter.post('/login', authLimiter, validate(loginSchemas), async (req, res) => {
  const { body } = getValid(req, loginSchemas);
  const { session, refreshToken } = await service.login(body);
  setRefreshCookie(res, refreshToken);
  ok(res, session, 'Login berhasil');
});

authRouter.post('/google', authLimiter, validate(googleLoginSchemas), async (req, res) => {
  const { body } = getValid(req, googleLoginSchemas);
  const { session, refreshToken } = await service.loginWithGoogle(body.credential);
  setRefreshCookie(res, refreshToken);
  ok(res, session, 'Login berhasil');
});

authRouter.get('/password-reset-availability', (_req, res) => {
  ok(res, { enabled: passwordResetAvailable() });
});

authRouter.post('/forgot-password', resetLimiter, validate(forgotPasswordSchemas), async (req, res) => {
  if (!passwordResetAvailable()) throw new AppError('MAIL_UNAVAILABLE', 'Atur ulang kata sandi belum tersedia.');
  const { body } = getValid(req, forgotPasswordSchemas);
  await service.requestPasswordReset(body.email, req.ip);
  ok(res, { sent: true }, 'Jika email terdaftar, tautan atur ulang kata sandi telah dikirim');
});

authRouter.post('/reset-password', authLimiter, validate(resetPasswordSchemas), async (req, res) => {
  if (!passwordResetAvailable()) throw new AppError('MAIL_UNAVAILABLE', 'Atur ulang kata sandi belum tersedia.');
  const { body } = getValid(req, resetPasswordSchemas);
  await service.consumePasswordReset(body.token, body.new_password);
  ok(res, { reset: true }, 'Kata sandi berhasil diperbarui, silakan masuk');
});

authRouter.post('/refresh', async (req, res) => {
  const presented = readRefreshCookie(req);
  if (!presented) throw unauthorized('Sesi tidak ditemukan, silakan masuk kembali');
  try {
    const { session, refreshToken } = await service.refresh(presented);
    setRefreshCookie(res, refreshToken);
    ok(res, session, 'Token diperbarui');
  } catch (err) {
    clearRefreshCookie(res);
    throw err;
  }
});

authRouter.post('/logout', async (req, res) => {
  await service.logout(readRefreshCookie(req));
  clearRefreshCookie(res);
  ok(res, { logged_out: true }, 'Logout berhasil');
});
