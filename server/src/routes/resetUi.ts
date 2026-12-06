import type { FastifyInstance } from 'fastify';
import { hashPassword, hashResetToken } from '../lib/auth.js';
import { prisma } from '../lib/prisma.js';

const pageShell = (body: string) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>QEVION — Reset password</title>
  <style>
    body { font-family: Arial, sans-serif; background: #F3F5F7; margin: 0; padding: 24px; color: #121417; }
    .card { max-width: 420px; margin: 40px auto; background: #fff; border: 1px solid #D5DBE3; border-radius: 12px; padding: 24px; }
    h1 { color: #0B3A6E; font-size: 22px; margin: 0 0 8px; }
    p { color: #5B6470; line-height: 1.5; }
    label { display: block; font-size: 13px; font-weight: 600; margin: 14px 0 6px; }
    input { width: 100%; box-sizing: border-box; padding: 12px; border: 1px solid #D5DBE3; border-radius: 8px; font-size: 16px; }
    button { width: 100%; margin-top: 18px; background: #0B3A6E; color: #fff; border: 0; border-radius: 8px; padding: 14px; font-size: 16px; font-weight: 600; }
    .error { background: #FDECEA; color: #BA1A1A; padding: 12px; border-radius: 8px; margin-bottom: 12px; }
    .ok { color: #0B3A6E; font-weight: 600; }
  </style>
</head>
<body><div class="card">${body}</div></body>
</html>`;

export async function resetUiRoutes(app: FastifyInstance) {
  app.get('/auth/reset-ui', async (request, reply) => {
    const token = String((request.query as { token?: string }).token ?? '');
    if (!token) {
      return reply
        .type('text/html')
        .send(pageShell(`<h1>Invalid link</h1><p>This reset link is missing a token.</p>`));
    }

    return reply.type('text/html').send(
      pageShell(`
        <h1>Reset password</h1>
        <p>Choose a new password for your QEVION shop account.</p>
        <form method="POST" action="/auth/reset-ui">
          <input type="hidden" name="token" value="${token.replace(/"/g, '&quot;')}" />
          <label>New password</label>
          <input type="password" name="password" minlength="8" required placeholder="At least 8 characters" />
          <label>Confirm password</label>
          <input type="password" name="confirm" minlength="8" required placeholder="Re-enter password" />
          <button type="submit">Update password</button>
        </form>
      `),
    );
  });

  app.post('/auth/reset-ui', async (request, reply) => {
    const body = request.body as { token?: string; password?: string; confirm?: string };
    const token = String(body.token ?? '');
    const password = String(body.password ?? '');
    const confirm = String(body.confirm ?? '');

    if (!token || password.length < 8) {
      return reply.type('text/html').send(
        pageShell(`<div class="error">Password must be at least 8 characters.</div>
          <p><a href="/auth/reset-ui?token=${encodeURIComponent(token)}">Try again</a></p>`),
      );
    }
    if (password !== confirm) {
      return reply.type('text/html').send(
        pageShell(`<div class="error">Passwords do not match.</div>
          <p><a href="/auth/reset-ui?token=${encodeURIComponent(token)}">Try again</a></p>`),
      );
    }

    const tokenHash = hashResetToken(token);
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } });
    if (!reset || reset.usedAt || reset.expiresAt.getTime() < Date.now()) {
      return reply
        .type('text/html')
        .send(pageShell(`<h1>Link expired</h1><p>This reset link is invalid or has expired. Request a new one in the app.</p>`));
    }

    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({ where: { id: reset.userId }, data: { passwordHash } }),
      prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    ]);

    return reply.type('text/html').send(
      pageShell(`
        <h1 class="ok">Password updated</h1>
        <p>Your password was changed successfully. Open the QEVION app and sign in with your new password.</p>
      `),
    );
  });
}
