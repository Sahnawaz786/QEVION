import { createHash, randomInt } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  createResetToken,
  hashPassword,
  hashResetToken,
  signToken,
  verifyPassword,
} from '../lib/auth.js';
import {
  isMailConfigured,
  sendPasswordResetEmail,
  sendRegistrationOtpEmail,
} from '../lib/mail.js';
import { prisma } from '../lib/prisma.js';

const registerSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  shopName: z.string().trim().min(1).max(120).optional(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

const sendOtpSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
});

const verifyOtpSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

const loginSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
});

const resetSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

function publicUser(user: { id: string; email: string; shopName: string | null }) {
  return {
    id: user.id,
    email: user.email,
    shopName: user.shopName,
  };
}

function hashOtp(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

function createOtpCode() {
  return String(randomInt(100000, 1000000));
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/send-registration-otp', async (request, reply) => {
    const parsed = sendOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Enter a valid email address',
        details: parsed.error.flatten(),
      });
    }

    if (!isMailConfigured()) {
      return reply.code(503).send({
        error:
          'Email is not configured on the server. Add RESEND_API_KEY to server/.env',
      });
    }

    const { email } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.code(409).send({ error: 'An account with this email already exists' });
    }

    const code = createOtpCode();
    const codeHash = hashOtp(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.emailOtp.updateMany({
      where: { email, purpose: 'register', usedAt: null },
      data: { usedAt: new Date() },
    });

    await prisma.emailOtp.create({
      data: {
        email,
        codeHash,
        purpose: 'register',
        expiresAt,
      },
    });

    try {
      await sendRegistrationOtpEmail(email, code);
      app.log.info({ email }, 'Registration OTP email sent');
    } catch (error) {
      app.log.error(error, 'Failed to send registration OTP');
      const message = error instanceof Error ? error.message : 'Could not send verification email';
      return reply.code(502).send({ error: `Could not send verification email: ${message}` });
    }

    return {
      ok: true,
      message: 'Verification code sent. Check your email.',
    };
  });

  app.post('/auth/verify-registration-otp', async (request, reply) => {
    const parsed = verifyOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Enter the 6-digit verification code',
        details: parsed.error.flatten(),
      });
    }

    const { email, otp } = parsed.data;
    const otpRecord = await prisma.emailOtp.findFirst({
      where: {
        email,
        purpose: 'register',
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord || otpRecord.codeHash !== hashOtp(otp)) {
      return reply.code(400).send({
        ok: false,
        error: 'OTP is not correct. Check the code and try again.',
      });
    }

    return {
      ok: true,
      message: 'Verification code is correct',
    };
  });

  app.post('/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
    }

    const { email, password, shopName, otp } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.code(409).send({ error: 'An account with this email already exists' });
    }

    const otpRecord = await prisma.emailOtp.findFirst({
      where: {
        email,
        purpose: 'register',
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord || otpRecord.codeHash !== hashOtp(otp)) {
      return reply.code(400).send({ error: 'Invalid or expired verification code' });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.$transaction(async (tx) => {
      await tx.emailOtp.update({
        where: { id: otpRecord.id },
        data: { usedAt: new Date() },
      });
      return tx.user.create({
        data: {
          email,
          passwordHash,
          shopName: shopName ?? null,
        },
      });
    });

    const token = signToken({ sub: user.id, email: user.email });
    return reply.code(201).send({
      token,
      user: publicUser(user),
    });
  });

  app.post('/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return reply.code(401).send({ error: 'Invalid email or password' });
    }

    const token = signToken({ sub: user.id, email: user.email });
    return { token, user: publicUser(user) };
  });

  app.post('/auth/forgot-password', async (request, reply) => {
    const parsed = forgotSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
    }

    if (!isMailConfigured()) {
      return reply.code(503).send({
        error:
          'Email is not configured on the server. Add RESEND_API_KEY to server/.env (get a free key at resend.com)',
      });
    }

    const { email } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });

    const response: { ok: true; message: string } = {
      ok: true,
      message: 'If an account exists for that email, a reset link was sent.',
    };

    if (user) {
      await prisma.passwordReset.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      const { token, tokenHash } = createResetToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await prisma.passwordReset.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      try {
        const resetUrl = await sendPasswordResetEmail(email, token);
        app.log.info({ email, resetUrl }, 'Password reset email sent');
      } catch (error) {
        app.log.error(error, 'Failed to send password reset email');
        const message =
          error instanceof Error ? error.message : 'Could not send reset email';
        return reply.code(502).send({
          error: `Could not send reset email: ${message}`,
        });
      }
    }

    return response;
  });

  app.post('/auth/reset-password', async (request, reply) => {
    const parsed = resetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Validation failed',
        details: parsed.error.flatten(),
      });
    }

    const { token, password } = parsed.data;
    const tokenHash = hashResetToken(token);
    const reset = await prisma.passwordReset.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!reset || reset.usedAt || reset.expiresAt.getTime() < Date.now()) {
      return reply.code(400).send({ error: 'Invalid or expired reset token' });
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: reset.userId },
        data: { passwordHash },
      }),
      prisma.passwordReset.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return { ok: true, message: 'Password updated' };
  });

  app.get('/auth/me', async (request, reply) => {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return reply.code(401).send({ error: 'Unauthorized' });
    }

    try {
      const { verifyToken } = await import('../lib/auth.js');
      const payload = verifyToken(header.slice(7));
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user) {
        return reply.code(401).send({ error: 'Unauthorized' });
      }
      return { user: publicUser(user) };
    } catch {
      return reply.code(401).send({ error: 'Unauthorized' });
    }
  });
}
