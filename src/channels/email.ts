// ── Email Channel ────────────────────────────────────────────────
// Send emails via SMTP using nodemailer.
// Supports Gmail (with App Password), Outlook, or any SMTP provider.

import nodemailer from "nodemailer";
import { logActivity } from "../dashboard/activity-log.js";
import type { ChatCompletionTool } from "groq-sdk/resources/chat/completions.js";

// ── SMTP Configuration (from env vars) ───────────────────────────

function getTransporter() {
  const host = process.env.SMTP_HOST ?? "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER ?? "";
  const pass = process.env.SMTP_PASS ?? "";

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

// ── Tool: send_email ─────────────────────────────────────────────

export const sendEmailDefinition: ChatCompletionTool = {
  type: "function",
  function: {
    name: "send_email",
    description: "Send an email from the configured SMTP account. Use this to communicate via email, send reports, or share information.",
    parameters: {
      type: "object",
      properties: {
        to: {
          type: "string",
          description: "Recipient email address",
        },
        subject: {
          type: "string",
          description: "Email subject line",
        },
        body: {
          type: "string",
          description: "Email body text (supports plain text or HTML)",
        },
        html: {
          type: "boolean",
          description: "If true, body is treated as HTML. Default: false (plain text)",
        },
      },
      required: ["to", "subject", "body"],
    },
  },
};

export async function sendEmail(args: Record<string, unknown>): Promise<string> {
  const to = String(args.to ?? "").trim();
  const subject = String(args.subject ?? "").trim();
  const body = String(args.body ?? "").trim();
  const isHtml = Boolean(args.html);

  if (!to) return "Error: No recipient email address provided.";
  if (!subject) return "Error: No subject provided.";
  if (!body) return "Error: No email body provided.";

  const transporter = getTransporter();
  if (!transporter) {
    return "❌ Email not configured. Set these environment variables:\n" +
      "• SMTP_HOST (default: smtp.gmail.com)\n" +
      "• SMTP_PORT (default: 587)\n" +
      "• SMTP_USER (your email address)\n" +
      "• SMTP_PASS (app password — NOT your regular password)\n\n" +
      "For Gmail: Enable 2FA, then create an App Password at myaccount.google.com → Security → App Passwords.";
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_USER,
      to,
      subject,
      ...(isHtml ? { html: body } : { text: body }),
    });

    console.log(`  📧 Email sent to ${to}: "${subject}" (${info.messageId})`);
    logActivity("message", "outbound", `[Email → ${to}] ${subject}`, { channel: "email", to, subject });

    return `✅ Email sent to ${to}\nSubject: ${subject}\nMessage ID: ${info.messageId}`;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`  ❌ Email failed: ${msg}`);
    logActivity("error", "internal", `Email failed: ${msg}`);
    return `❌ Failed to send email: ${msg}`;
  }
}
