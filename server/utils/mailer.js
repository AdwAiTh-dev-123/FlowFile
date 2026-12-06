import nodemailer from 'nodemailer';

let customTransporter = null;

export function setMailerTransporter(transporter) {
  customTransporter = transporter;
}

function getSmtpTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    const err = new Error(
      'Email delivery is not configured (set BREVO_API_KEY, RESEND_API_KEY, or SMTP_USER/SMTP_PASS)'
    );
    err.status = 503;
    throw err;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

function parseFromField(fromValue) {
  const cleaned = String(fromValue || '').trim().replace(/^["']|["']$/g, '').trim();
  const match = cleaned.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    const name = match[1].replace(/^["']|["']$/g, '').trim();
    const email = match[2].trim();
    return name ? { name, email } : { email };
  }
  return { email: cleaned };
}

async function sendViaBrevo({ from, to, replyTo, subject, text, html }) {
  const sender = parseFromField(from);
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': process.env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      ...(replyTo ? { replyTo: { email: replyTo } } : {}),
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`Brevo email API failed (${res.status}): ${body.slice(0, 200)}`);
    err.status = 502;
    throw err;
  }
}

async function sendViaResend({ from, to, replyTo, subject, text, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.RESEND_API_KEY}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject,
      text,
      html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`Resend email API failed (${res.status}): ${body.slice(0, 200)}`);
    err.status = 502;
    throw err;
  }
}

async function dispatchEmail(payload) {
  if (customTransporter) {
    await customTransporter.sendMail(payload);
    return;
  }
  if (process.env.BREVO_API_KEY) {
    await sendViaBrevo(payload);
    return;
  }
  if (process.env.RESEND_API_KEY) {
    await sendViaResend(payload);
    return;
  }
  const transporter = getSmtpTransporter();
  await transporter.sendMail(payload);
}

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildOtpEmailHtml({ otp, username }) {
  const safeName = escapeHtml(username || 'there');
  const safeOtp = escapeHtml(otp);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FlowFile Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0f172a;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#162036;border:1px solid #2b3a5c;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="background-color:#202c48;padding:24px 32px;border-bottom:1px solid #2b3a5c;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:36px;height:28px;background-color:#fbbf24;border-radius:6px;text-align:center;vertical-align:middle;font-weight:800;color:#162036;font-size:15px;">
                    FF
                  </td>
                  <td style="padding-left:12px;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">
                    Flow<span style="color:#94a3b8;font-weight:600;">File</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px;font-size:22px;font-weight:700;color:#ffffff;">
                Verify your email address
              </h1>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#94a3b8;">
                Hi <strong style="color:#e2e8f0;">${safeName}</strong>, use the verification code below to finish creating your FlowFile account.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px;background-color:#202c48;border:1px solid #3b82f6;border-radius:12px;">
                <tr>
                  <td align="center" style="padding:22px 16px;">
                    <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.12em;color:#60a5fa;margin-bottom:8px;">
                      One-Time Passcode
                    </div>
                    <div style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:800;letter-spacing:0.28em;color:#ffffff;">
                      ${safeOtp}
                    </div>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#94a3b8;">
                This code expires in <strong style="color:#e2e8f0;">10 minutes</strong>.
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                If you didn&apos;t request this email, you can safely ignore it.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#131b2e;padding:18px 32px;border-top:1px solid #2b3a5c;text-align:center;font-size:12px;color:#64748b;">
              FlowFile &middot; Cloud Storage Made Simple
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function resolveSenderAddress() {
  return (
    process.env.EMAIL_FROM ||
    process.env.SMTP_FROM ||
    process.env.SMTP_USER ||
    process.env.SUPPORT_EMAIL ||
    'no-reply@flowfile.local'
  );
}

export async function sendOtpEmail({ to, otp, username }) {
  const from = resolveSenderAddress();

  await dispatchEmail({
    from,
    to,
    subject: `${otp} is your FlowFile verification code`,
    text: `Hi ${username || 'there'},\n\nYour FlowFile verification code is: ${otp}\n\nThis code expires in 10 minutes.\n`,
    html: buildOtpEmailHtml({ otp, username }),
  });
}

function stripHeaderBreaks(value = '') {
  return String(value).replace(/[\r\n]+/g, ' ').trim();
}

const SUPPORT_LABELS = {
  bug: 'Bug Report',
  feature: 'Feature Suggestion',
  other: 'General Feedback',
};

export async function sendSupportEmail({ category = 'other', subject, message, replyToEmail, user }) {
  const recipient = process.env.SUPPORT_EMAIL || process.env.SMTP_USER;

  if (!recipient && !customTransporter) {
    const err = new Error('Support recipient email (SUPPORT_EMAIL or SMTP_USER) is not configured');
    err.status = 503;
    throw err;
  }

  const label = SUPPORT_LABELS[category] || SUPPORT_LABELS.other;
  const cleanSubject = stripHeaderBreaks(subject);
  const cleanReplyTo = replyToEmail ? stripHeaderBreaks(replyToEmail) : undefined;
  const from = resolveSenderAddress();
  const senderLabel = user
    ? `${user.username} (${user.isGuest ? 'Guest' : user.email || 'Registered'})`
    : 'Anonymous visitor';

  const safeLabel = escapeHtml(label);
  const safeSubject = escapeHtml(cleanSubject);
  const safeMessage = escapeHtml(message).replaceAll('\n', '<br />');
  const safeSender = escapeHtml(senderLabel);
  const safeReplyTo = escapeHtml(cleanReplyTo || 'Not provided');

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><title>FlowFile Support</title></head>
<body style="margin:0;padding:24px;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#162036;border:1px solid #2b3a5c;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="background-color:#202c48;padding:20px 24px;border-bottom:1px solid #2b3a5c;">
        <span style="display:inline-block;padding:4px 10px;border-radius:6px;background-color:#065f46;color:#6ee7b7;font-size:12px;font-weight:700;">${safeLabel}</span>
        <h2 style="margin:10px 0 0;font-size:18px;color:#ffffff;">${safeSubject}</h2>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:14px;line-height:1.65;color:#cbd5e1;">
        <p style="margin:0 0 16px;">${safeMessage}</p>
        <hr style="border:none;border-top:1px solid #2b3a5c;margin:20px 0;" />
        <p style="margin:0;font-size:12px;color:#94a3b8;">
          <strong>Account:</strong> ${safeSender}<br />
          <strong>Reply-To:</strong> ${safeReplyTo}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await dispatchEmail({
    from,
    to: recipient || 'support@flowfile.local',
    ...(cleanReplyTo ? { replyTo: cleanReplyTo } : {}),
    subject: `[FlowFile ${label}] ${cleanSubject}`,
    text: `Category: ${label}\nSubject: ${cleanSubject}\nAccount: ${senderLabel}\nReply-To: ${cleanReplyTo || 'Not provided'}\n\n${message}\n`,
    html,
  });
}
