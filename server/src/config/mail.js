import nodemailer from "nodemailer";

const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, EMAIL_FROM } =
  process.env;
const port = Number(SMTP_PORT || 587);
const secure = SMTP_SECURE === "true";
const hasCredentials = Boolean(SMTP_USER && SMTP_PASS);
const configured =
  Boolean(SMTP_HOST && EMAIL_FROM) &&
  Boolean(SMTP_USER) === Boolean(SMTP_PASS) &&
  Number.isInteger(port) &&
  port > 0 &&
  port <= 65535 &&
  [undefined, "true", "false"].includes(SMTP_SECURE);

export const mailTransport = configured
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure,
      requireTLS: process.env.NODE_ENV === "production" && !secure,
      auth: hasCredentials ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    })
  : null;

export const emailFrom = EMAIL_FROM;
