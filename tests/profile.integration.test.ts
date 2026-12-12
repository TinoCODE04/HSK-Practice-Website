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
  "profile updates preserve ownership, verify both mailboxes and revoke old password sessions",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 60000 },
  async () => {
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
      max: 3,
    });
    const suffix = randomBytes(6).toString("hex"),
      base = "http://127.0.0.1:3000",
      mails: AuthMail[] = [],
      ids: string[] = [];
    const auth = createAppAuth(
      pool,
      {
        BETTER_AUTH_URL: base,
        BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      },
      async (m) => {
        mails.push(m);
      },
    );
    const request = (path: string, body?: unknown, cookie?: string) =>
      auth.handler(
        new Request(`${base}/api/auth/${path}`, {
          method: body ? "POST" : "GET",
          headers: {
            Origin: base,
            "Content-Type": "application/json",
            "x-forwarded-for": `10.30.${parseInt(suffix.slice(0, 2), 16)}.3`,
            ...(cookie ? { Cookie: cookie } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
      );
    const pass = "Profile-password-1234",
      nextPass = "Changed-password-1234";
    let cookie = "";
    const signIn = async (username: string, email: string, password: string) =>
      request("sign-in/email", { username, email, password });
    try {
      for (const tag of ["a", "b"]) {
        const name = `profile_${suffix}_${tag}`,
          email = `profile-${suffix}-${tag}@example.com`;
        const response = await request("sign-up/email", {
          name,
          username: name,
          email,
          password: pass,
        });
        assert.equal(response.status, 200);
        ids.push((await response.json()).user.id);
        await auth.handler(new Request(mails.find((m) => m.to === email)!.url));
      }
    const bypass = await request("sign-up/email", {name:`bypass_${suffix}`,username:`bypass_${suffix}`,email:`profile-${suffix}-bypass@example.com`,password:pass,image:"data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="});
    if(bypass.ok)ids.push((await bypass.json()).user.id);
    assert.equal(bypass.status,400);
    const email = `profile-${suffix}-a@example.com`,
        oldName = `profile_${suffix}_a`,
        newName = `renamed_${suffix}`;
      const login = await signIn(oldName, email, pass);
      assert.equal(login.status, 200);
      cookie = login.headers.get("set-cookie")!.split(";")[0];
      const progress = await readAccountProgress(pool, ids[0]);
      progress.document.records.word = {
        mastery: "mastered",
        favorite: true,
        note: "资料更改后仍属于同一账号",
        updatedAt: new Date().toISOString(),
      };
      await writeAccountProgress(pool, ids[0], 0, progress.document);
      assert.equal(
        (
          await request(
            "update-user",
            { username: newName, name: newName },
            cookie,
          )
        ).status,
        200,
      );
      const duplicate = await request(
        "update-user",
        { username: `profile_${suffix}_b` },
        cookie,
      );
      assert.ok([400, 422].includes(duplicate.status));
      assert.equal((await signIn(oldName, email, pass)).status, 401);
      assert.equal((await signIn(newName, email, pass)).status, 200);
      assert.equal(
        (await readAccountProgress(pool, ids[0])).document.records.word.note,
        "资料更改后仍属于同一账号",
      );
      assert.ok(
        (
          await request(
            "update-user",
            { image: "data:text/html;base64,PHNjcmlwdD4=" },
            cookie,
          )
        ).status >= 400,
      );
      assert.ok(
        (await request("update-user", { email: "other@example.com" }, cookie))
          .status >= 400,
      );
      const wrong = await request(
        "change-password",
        {
          currentPassword: "incorrect-password",
          newPassword: nextPass,
          revokeOtherSessions: true,
        },
        cookie,
      );
      assert.ok(wrong.status >= 400);
      const newEmail = `profile-${suffix}-new@example.com`;
      const change = await request(
        "change-email",
        { newEmail, callbackURL: `${base}/account?email=updated` },
        cookie,
      );
      assert.equal(change.status, 200);
      assert.equal(
        (await (await request("get-session", undefined, cookie)).json()).user
          .email,
        email,
      );
      const confirmation = mails.find((m) => m.kind === "email-change")!;
      assert.ok(confirmation);
      assert.equal(confirmation.to, email);
      await auth.handler(
        new Request(confirmation.url, { headers: { Cookie: cookie } }),
      );
      assert.equal(
        (await (await request("get-session", undefined, cookie)).json()).user
          .email,
        email,
      );
      const verify = mails.find((m) => m.to === newEmail)!;
      assert.ok(verify);
      await auth.handler(
        new Request(verify.url, { headers: { Cookie: cookie } }),
      );
      const verified = (
        await (await request("get-session", undefined, cookie)).json()
      ).user;
      assert.equal(verified.email, newEmail);
      assert.equal(verified.emailVerified, true);
      assert.equal(verified.id, ids[0]);
      const changedPass = await request(
        "change-password",
        {
          currentPassword: pass,
          newPassword: nextPass,
          revokeOtherSessions: true,
        },
        cookie,
      );
      assert.equal(changedPass.status, 200);
      assert.equal(
        await (await request("get-session", undefined, cookie)).json(),
        null,
      );
      assert.equal((await signIn(newName, newEmail, pass)).status, 401);
      assert.equal((await signIn(newName, newEmail, nextPass)).status, 200);
    } finally {
      if (ids.length)
        await pool.query("DELETE FROM hsk_user WHERE id=ANY($1::text[])", [
          ids,
        ]);
      await pool.end();
    }
  },
);
