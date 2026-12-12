import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { createAppAuth, type AuthMail } from "../lib/auth-config";
import {
  readAccountProgress,
  writeAccountProgress,
} from "../lib/account-progress";

test(
  "real PostgreSQL accounts: verification, unique names, cookies, reset, isolation and revision conflicts",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 60000 },
  async () => {
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
      max: 3,
    });
    const mails: AuthMail[] = [],
      suffix = randomBytes(6).toString("hex"),
      users: string[] = [];
    const auth = createAppAuth(
      pool,
      {
        BETTER_AUTH_URL: "http://127.0.0.1:3000",
        BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
        GOOGLE_CLIENT_ID: "test-client",
        GOOGLE_CLIENT_SECRET: "test-secret",
      },
      async (mail) => {
        mails.push(mail);
      },
    );
    let clientIp = 1;
    const request = (path: string, body?: unknown, cookie?: string) =>
      auth.handler(
        new Request(`http://127.0.0.1:3000/api/auth/${path}`, {
          method: body ? "POST" : "GET",
          headers: {
            Origin: "http://127.0.0.1:3000",
            "Content-Type": "application/json",
            "x-forwarded-for": `10.${parseInt(suffix.slice(0, 2), 16)}.${parseInt(suffix.slice(2, 4), 16)}.${clientIp}`,
            ...(cookie ? { Cookie: cookie } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
      );
    const password = "Study-password-2468";
    try {
      for (const tag of ["a", "b"]) {
        const email = `qa-${suffix}-${tag}@example.com`,
          name = `qa_${suffix}_${tag}`;
        const response = await request("sign-up/email", {
          email,
          password,
          name,
          username: name,
        });
        assert.equal(response.status, 200, await response.clone().text());
        const data = await response.json();
        users.push(data.user.id);
        const unverified = await request("sign-in/email", {
          username: name,
          email,
          password,
        });
        assert.equal(unverified.status, 403);
        const mail = mails.find((m) => m.to === email && m.kind === "verify")!;
        assert.ok(mail?.url);
        await auth.handler(new Request(mail.url));
      }
      const duplicate = await request("sign-up/email", {
        email: `qa-${suffix}-duplicate@example.com`,
        password,
        name: "duplicate",
        username: `QA_${suffix}_A`,
      });
      assert.ok([400, 422].includes(duplicate.status));
      assert.match((await duplicate.json()).code, /USERNAME.*TAKEN/);
      for (const body of [
        { email: `qa-${suffix}-a@example.com`, password },
        { username: `qa_${suffix}_a`, password },
        {
          username: `qa_${suffix}_b`,
          email: `qa-${suffix}-a@example.com`,
          password,
        },
        {
          username: `qa_${suffix}_a`,
          email: `qa-${suffix}-b@example.com`,
          password,
        },
      ]) {
        const mismatch = await request("sign-in/email", body);
        assert.equal(mismatch.status, 401);
        assert.equal((await mismatch.json()).code, "INVALID_EMAIL_OR_PASSWORD");
        assert.equal(mismatch.headers.has("set-cookie"), false);
      }
      const failed = await request("sign-in/email", {
        username: `qa_${suffix}_a`,
        email: `qa-${suffix}-a@example.com`,
        password: "wrong-password",
      });
      assert.equal(failed.status, 401);
      const signIn = await request("sign-in/email", {
        username: `QA_${suffix}_A`,
        email: `qa-${suffix}-a@example.com`,
        password,
      });
      assert.equal(signIn.status, 200);
      const setCookie = signIn.headers.get("set-cookie")!;
      const bypass = await request("sign-in/username", {
        username: `qa_${suffix}_a`,
        password,
      });
      assert.equal(bypass.status, 404);
      assert.equal(bypass.headers.has("set-cookie"), false);
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=Lax/i);
      const cookie = setCookie.split(";")[0];
      const session = await request("get-session", undefined, cookie);
      assert.equal((await session.json()).user.id, users[0]);
      const credentials = await pool.query(
        'SELECT password FROM hsk_account WHERE "userId"=$1 AND "providerId"=$2',
        [users[0], "credential"],
      );
      assert.notEqual(credentials.rows[0].password, password);
      assert.ok(credentials.rows[0].password.length > 80);
      const first = await readAccountProgress(pool, users[0]);
      first.document.records["vocab-stable-id"] = {
        mastery: "mastered",
        favorite: true,
        note: "我的笔记",
        updatedAt: new Date().toISOString(),
      };
      first.document.drafts.task = {
        taskId: "task",
        level: 5,
        text: "今天练习写作。",
        elapsed: 23,
        updatedAt: new Date().toISOString(),
      };
      assert.equal(
        (await writeAccountProgress(pool, users[0], 0, first.document))
          ?.revision,
        1,
      );
      assert.equal(
        await writeAccountProgress(pool, users[0], 0, first.document),
        null,
      );
      assert.equal(
        Object.keys(
          (await readAccountProgress(pool, users[1])).document.records,
        ).length,
        0,
      );
      assert.equal(
        (await readAccountProgress(pool, users[0])).document.records[
          "vocab-stable-id"
        ].note,
        "我的笔记",
      );
      await assert.rejects(() =>
        writeAccountProgress(pool, users[0], 1, { schemaVersion: 999 }),
      );
      const resetResponse = await request("request-password-reset", {
        email: `qa-${suffix}-a@example.com`,
        redirectTo: "http://127.0.0.1:3000/reset-password",
      });
      assert.equal(resetResponse.status, 200);
      const reset = mails.find((m) => m.kind === "reset")!;
      assert.ok(reset?.url);
      const redirect = await auth.handler(new Request(reset.url));
      const token = new URL(redirect.headers.get("location")!).searchParams.get(
        "token",
      );
      assert.ok(token);
      assert.equal(
        (
          await request("reset-password", {
            token,
            newPassword: "New-password-2468",
          })
        ).status,
        200,
      );
      assert.equal(
        await (await request("get-session", undefined, cookie)).json(),
        null,
      );
      clientIp = 2;
      assert.equal(
        (
          await request("sign-in/email", {
            username: `qa_${suffix}_a`,
            email: `qa-${suffix}-a@example.com`,
            password,
          })
        ).status,
        401,
      );
      const again = await request("sign-in/email", {
        username: `qa_${suffix}_a`,
        email: `qa-${suffix}-a@example.com`,
        password: "New-password-2468",
      });
      const secondCookie = again.headers.get("set-cookie")!.split(";")[0];
      assert.equal((await request("sign-out", {}, secondCookie)).status, 200);
      assert.equal(
        await (await request("get-session", undefined, secondCookie)).json(),
        null,
      );
      const google = await request("sign-in/social", {
        provider: "google",
        callbackURL: "/",
      });
      assert.equal(google.status, 200);
      assert.match((await google.json()).url, /accounts\.google\.com/);
    } finally {
      await pool.query("DELETE FROM hsk_user WHERE email LIKE $1", [
        `qa-${suffix}-%@example.com`,
      ]);
      await pool.end();
    }
  },
);
