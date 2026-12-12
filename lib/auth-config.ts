import { betterAuth } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { username } from "better-auth/plugins";
import type { Pool } from "pg";
import { randomBytes } from "node:crypto";
import { normalizeUsername, validUsername } from "./account-policy";
import { mailConfigured, sendAuthMail } from "./auth-mail";

export type AuthEnvironment = Record<string, string | undefined>;
export type AuthMail = {
  to: string;
  url: string;
  kind: "verify" | "reset" | "email-change";
  newEmail?: string;
};
export function createAppAuth(
  pool: Pool,
  env: AuthEnvironment,
  deliver?: (mail: AuthMail) => Promise<void>,
) {
  if (!env.BETTER_AUTH_SECRET || env.BETTER_AUTH_SECRET.length < 32)
    throw new Error("请配置至少 32 字符的 BETTER_AUTH_SECRET。");
  const baseURL = env.BETTER_AUTH_URL || "http://127.0.0.1:3000";
  const send = deliver || ((mail: AuthMail) => sendAuthMail(env, mail));
  const emailReady = !!deliver || mailConfigured(env);
  return betterAuth({
    appName: "HSK 学习室",
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    database: pool,
    disabledPaths: ["/sign-in/username"],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/unlink-account") {
          const session = await getSessionFromCtx(ctx);
          if (!session)
            throw new APIError("UNAUTHORIZED", {
              code: "UNAUTHORIZED",
              message: "Please sign in again.",
            });
          const target = await pool.query(
            'SELECT id FROM hsk_account WHERE id=$1 AND "userId"=$2 AND "providerId"=$3',
            [ctx.body?.accountId, session.user.id, "google"],
          );
          if (!target.rowCount)
            throw new APIError("BAD_REQUEST", {
              code: "ACCOUNT_NOT_FOUND",
              message: "Linked Google account not found.",
            });
          if (!emailReady)
            throw new APIError("BAD_REQUEST", {
              code: "EMAIL_SIGN_IN_UNAVAILABLE",
              message:
                "Email sign-in must be available before unlinking Google.",
            });
          const credential = await pool.query(
            'SELECT a.password FROM hsk_account a JOIN hsk_user u ON u.id=a."userId" WHERE a."userId"=$1 AND a."providerId"=$2 AND u."emailVerified"=true',
            [session.user.id, "credential"],
          );
          const hash = credential.rows[0]?.password;
          if (!hash)
            throw new APIError("BAD_REQUEST", {
              code: "SET_PASSWORD_FIRST",
              message:
                "Set a password and verify your email before unlinking Google.",
            });
          const password = ctx.body?.password;
          if (
            typeof password !== "string" ||
            password.length > 128 ||
            !password.length ||
            !(await ctx.context.password.verify({ hash, password }))
          ) {
            throw new APIError("BAD_REQUEST", {
              code: "INVALID_CURRENT_PASSWORD",
              message: "Incorrect current password.",
            });
          }
          // Better Auth still enforces fresh session, ownership and last-account
          // protection. Credential unlinking is never exposed by this application.
        }
        if (
          (ctx.path === "/update-user" || ctx.path === "/sign-up/email") &&
          ctx.body &&
          "image" in ctx.body
        )
          throw new APIError("BAD_REQUEST", {
            code: "USE_AVATAR_UPLOAD",
            message: "Please use the avatar upload endpoint.",
          });
        if (ctx.path !== "/sign-in/email" || !emailReady) return;
        const body = ctx.body || {};
        const email =
          typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        const requestedName =
          typeof body.username === "string"
            ? normalizeUsername(body.username)
            : "";
        const password = typeof body.password === "string" ? body.password : "";
        const invalid = () =>
          new APIError("UNAUTHORIZED", {
            code: "INVALID_EMAIL_OR_PASSWORD",
            message: "Incorrect username, email or password.",
          });
        if (
          !validUsername(requestedName) ||
          !email ||
          email.length > 254 ||
          !password ||
          password.length > 128
        )
          throw invalid();
        // All three fields must identify the same account before a session is issued.
        // Password checking, email verification and cookies remain with Better Auth.
        const match = await pool.query(
          "SELECT 1 FROM hsk_user WHERE email=$1 AND username=$2",
          [email, requestedName],
        );
        if (!match.rowCount) {
          // Match the password work on failed sign-ins without revealing which field failed.
          await ctx.context.password.hash(password);
          throw invalid();
        }
        return { context: { ...ctx, body: { ...body, email } } };
      }),
    },
    user: {
      modelName: "hsk_user",
      changeEmail: {
        enabled: emailReady,
        updateEmailWithoutVerification: false,
        sendChangeEmailConfirmation: async ({ user, newEmail, url }) =>
          send({ to: user.email, url, kind: "email-change", newEmail }),
      },
    },
    session: {
      modelName: "hsk_session",
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    account: {
      modelName: "hsk_account",
      accountLinking: { enabled: true, disableImplicitLinking: true },
    },
    verification: { modelName: "hsk_verification" },
    emailAndPassword: {
      enabled: emailReady,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        send({ to: user.email, url, kind: "reset" }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url }) =>
        send({ to: user.email, url, kind: "verify" }),
    },
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          }
        : {},
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "hsk_rate_limit",
      window: 60,
      max: 30,
      customRules: {
        "/is-username-available": { window: 60, max: 60 },
        "/sign-in/email": { window: 60, max: 8 },
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
        "/send-verification-email": { window: 60, max: 3 },
        "/change-email": { window: 60, max: 3 },
        "/change-password": { window: 60, max: 5 },
        "/unlink-account": { window: 60, max: 5 },
        "/update-user": { window: 60, max: 10 },
      },
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 24,
        usernameNormalization: normalizeUsername,
        usernameValidator: validUsername,
      }),
    ],
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const requested =
              "username" in user && typeof user.username === "string"
                ? user.username
                : "";
            return {
              data: {
                ...user,
                username: requested
                  ? normalizeUsername(requested)
                  : `learner_${randomBytes(8).toString("hex")}`,
              },
            };
          },
        },
      },
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: env.VERCEL
          ? ["x-vercel-forwarded-for"]
          : ["x-forwarded-for"],
      },
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: baseURL.startsWith("https://"),
      },
    },
  });
}
