import nodemailer from "nodemailer";
import type { AuthEnvironment, AuthMail } from "./auth-config";
export function mailConfigured(env: AuthEnvironment): boolean {
  return !!(
    env.SMTP_HOST &&
    env.SMTP_PORT &&
    env.SMTP_USER &&
    env.SMTP_PASS &&
    env.MAIL_FROM
  );
}
export async function sendAuthMail(
  env: AuthEnvironment,
  mail: AuthMail,
): Promise<void> {
  if (!mailConfigured(env))
    throw new Error("邮件服务尚未配置，请稍后重试或使用 Google 登录。");
  const port = Number(env.SMTP_PORT);
  if (![465, 587].includes(port))
    throw new Error("SMTP_PORT 请使用 465 或 587。");
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10000,
    socketTimeout: 15000,
  });
  const reset = mail.kind === "reset";
  const change = mail.kind === "email-change";
  await transport.sendMail({
    from: env.MAIL_FROM,
    to: mail.to,
    subject: change
      ? "确认更改你的 HSK 学习室邮箱"
      : reset
        ? "重置你的 HSK 学习室密码"
        : "验证你的 HSK 学习室邮箱",
    text: `${change ? `你申请将 HSK 账号邮箱更改为 ${mail.newEmail}。请打开以下链接确认；确认后还需在新邮箱完成验证` : reset ? "请打开以下链接重置密码" : "请打开以下链接验证你的 HSK 学习室邮箱"}：\n\n${mail.url}\n\n链接有时效，请尽快操作。如果不是你本人发起，请忽略这封邮件。\nHSK 学习室`,
  });
}
