// Outgoing mail. The only transport so far is SMTP, configured through env.js.
// The transport is created lazily so tests can run without any SMTP settings.
const nodemailer = require("nodemailer");
const env = require("../config/env");
const logger = require("../config/logger");

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtp) return null;

  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    ...(env.smtp.user ? { auth: { user: env.smtp.user, pass: env.smtp.pass } } : {}),
  });
  return transporter;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Pure message builder, exported so the wording can be asserted without a transport.
function buildResetMessage({ to, name, resetUrl, expiresInMinutes }) {
  const safeName = escapeHtml(name || "there");
  const safeUrl = escapeHtml(resetUrl);
  const logoUrl = `${env.clientUrl.replace(/\/+$/, "")}/email-logo.png`;
  const safeLogoUrl = escapeHtml(logoUrl);

  const text = [
    "Notemind",
    "",
    `Hi ${name || "there"},`,
    "",
    `We received a request to reset your Notemind password. Open this link within ${expiresInMinutes} minutes to choose a new one:`,
    "",
    resetUrl,
    "",
    "If you did not ask for this, you can ignore this email - your password stays the same.",
  ].join("\n");

  // Image-blocking clients fall back to the Notemind alt text; the plain-text
  // part repeats the brand and the reset link in full.
  const html = [
    '<div style="max-width: 520px; margin: 0 auto; padding: 24px; font-family: Arial, Helvetica, sans-serif; color: #141414; line-height: 1.55;">',
    '<div style="padding-bottom: 16px; margin-bottom: 20px; border-bottom: 1px solid #E2D9C6;">',
    `<img src="${safeLogoUrl}" alt="Notemind" width="180" style="display: block; width: 180px; max-width: 100%; height: auto; border: 0;" />`,
    "</div>",
    `<p>Hi ${safeName},</p>`,
    `<p>We received a request to reset your Notemind password. Open this link within ${expiresInMinutes} minutes to choose a new one:</p>`,
    `<p><a href="${safeUrl}">${safeUrl}</a></p>`,
    "<p>If you did not ask for this, you can ignore this email - your password stays the same.</p>",
    "</div>",
  ].join("\n");

  return {
    from: env.smtp ? env.smtp.from : "",
    to,
    subject: "Reset your Notemind password",
    text,
    html,
  };
}

async function sendPasswordResetEmail({ to, name, resetUrl, expiresInMinutes }) {
  const transport = getTransporter();
  if (!transport) {
    // Compose always sets SMTP_HOST; a bare `npm run dev` may not.
    logger.error("smtp is not configured; password reset email was not sent");
    throw new Error("SMTP is not configured");
  }

  await transport.sendMail(buildResetMessage({ to, name, resetUrl, expiresInMinutes }));
  logger.info("password reset email sent");
}

// Test hook: dropping the cached transport keeps the next call reading env again.
function resetTransport() {
  transporter = null;
}

module.exports = { sendPasswordResetEmail, buildResetMessage, resetTransport };
