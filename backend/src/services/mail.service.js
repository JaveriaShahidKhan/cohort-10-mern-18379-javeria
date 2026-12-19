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

  const text = [
    `Hi ${name || "there"},`,
    "",
    `We received a request to reset your Notes password. Open this link within ${expiresInMinutes} minutes to choose a new one:`,
    "",
    resetUrl,
    "",
    "If you did not ask for this, you can ignore this email - your password stays the same.",
  ].join("\n");

  const html = [
    `<p>Hi ${safeName},</p>`,
    `<p>We received a request to reset your Notes password. Open this link within ${expiresInMinutes} minutes to choose a new one:</p>`,
    `<p><a href="${safeUrl}">${safeUrl}</a></p>`,
    "<p>If you did not ask for this, you can ignore this email - your password stays the same.</p>",
  ].join("\n");

  return {
    from: env.smtp ? env.smtp.from : "",
    to,
    subject: "Reset your Notes password",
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
