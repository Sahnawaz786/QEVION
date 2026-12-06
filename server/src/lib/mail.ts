import { Resend } from 'resend';

export function isMailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error('Email is not configured. Set RESEND_API_KEY in server/.env');
  }
  return new Resend(apiKey);
}

function fromAddress() {
  return process.env.RESEND_FROM ?? 'QEVION <onboarding@resend.dev>';
}

export function buildResetUrl(token: string) {
  const publicApiUrl = (
    process.env.PUBLIC_API_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3001}`
  ).replace(/\/$/, '');
  return `${publicApiUrl}/auth/reset-ui?token=${encodeURIComponent(token)}`;
}

export async function sendPasswordResetEmail(to: string, token: string) {
  const resend = getResend();
  const resetUrl = buildResetUrl(token);

  const { error } = await resend.emails.send({
    from: fromAddress(),
    to: [to],
    subject: 'QEVION — Reset your password',
    text: [
      'Reset your QEVION shop password',
      '',
      'Open this link on your phone (expires in 1 hour):',
      resetUrl,
      '',
      'If you did not request this, you can ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #121417;">
        <h2 style="color: #0B3A6E; margin-bottom: 8px;">QEVION</h2>
        <p style="margin: 0 0 16px;">Reset your shop password</p>
        <p style="line-height: 1.5;">
          We received a request to reset the password for <strong>${to}</strong>.
          This link expires in <strong>1 hour</strong>.
        </p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}"
             style="background:#0B3A6E;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block;font-weight:600;">
            Reset password
          </a>
        </p>
        <p style="font-size: 13px; color: #5B6470; line-height: 1.5;">
          If the button does not work, copy and paste this URL into your browser:<br/>
          <a href="${resetUrl}" style="color:#0B3A6E;word-break:break-all;">${resetUrl}</a>
        </p>
        <p style="font-size: 13px; color: #5B6470;">If you did not request this, ignore this email.</p>
      </div>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }

  return resetUrl;
}

export async function sendRegistrationOtpEmail(to: string, code: string) {
  const resend = getResend();

  const { error } = await resend.emails.send({
    from: fromAddress(),
    to: [to],
    subject: 'QEVION — Your verification code',
    text: [
      'Verify your email for QEVION',
      '',
      `Your verification code is: ${code}`,
      '',
      'This code expires in 10 minutes.',
      'If you did not request this, ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #121417;">
        <h2 style="color: #0B3A6E; margin-bottom: 8px;">QEVION</h2>
        <p style="margin: 0 0 16px;">Verify your email</p>
        <p style="line-height: 1.5;">
          Use this code to finish creating your shop account for <strong>${to}</strong>.
        </p>
        <p style="font-size: 32px; letter-spacing: 8px; font-weight: 700; color: #0B3A6E; margin: 24px 0;">
          ${code}
        </p>
        <p style="font-size: 13px; color: #5B6470;">This code expires in 10 minutes.</p>
        <p style="font-size: 13px; color: #5B6470;">If you did not request this, ignore this email.</p>
      </div>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }
}
