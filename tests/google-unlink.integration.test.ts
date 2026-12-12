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
  "Google unlink validates password, keeps a usable login and preserves the same account",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 60000 },
  async () => {
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
    });
    const suffix = randomBytes(5).toString("hex"),
      username = `unlink_${suffix}`,
      email = `${username}@example.com`,
      password = "Unlink-test-password-123";
    const mails: AuthMail[] = [],
      auth = createAppAuth(
        pool,
        {
          BETTER_AUTH_URL: "http://127.0.0.1:3000",
          BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
        },
        async (m) => {
          mails.push(m);
        },
      );
    let requestIndex = 0;
    const call = (
      path: string,
      body?: unknown,
      cookie?: string,
      origin = "http://127.0.0.1:3000",
    ) =>
      auth.handler(
        new Request(`http://127.0.0.1:3000/api/auth/${path}`, {
          method: body ? "POST" : "GET",
          headers: {
            Origin: origin,
            "Content-Type": "application/json",
            "x-forwarded-for": `10.64.${parseInt(suffix.slice(0, 2), 16)}.${++requestIndex}`,
            ...(cookie ? { Cookie: cookie } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
      );
    let userId = "";
    try {
      const registered = await call("sign-up/email", {
        name: username,
        username,
        email,
        password,
      });
      assert.equal(registered.status, 200);
      userId = (await registered.json()).user.id;
      await auth.handler(new Request(mails[0].url));
      const login = await call("sign-in/email", { username, email, password });
      assert.equal(login.status, 200);
      const cookie = login.headers.get("set-cookie")!.split(";")[0];
      const googleId = `google-unlink-${suffix}`;
      await pool.query(
        'INSERT INTO hsk_account(id,"accountId","providerId","userId","createdAt","updatedAt") VALUES($1,$1,$2,$3,now(),now())',
        [googleId, "google", userId],
      );
      const doc = await readAccountProgress(pool, userId);
      doc.document.records["unlink-note"] = {
        mastery: "mastered",
        favorite: true,
        note: "解绑后保留",
        updatedAt: new Date().toISOString(),
      };
      await writeAccountProgress(pool, userId, 0, doc.document);
      assert.equal(
        (await call("unlink-account", { accountId: googleId, password }))
          .status,
        401,
      );
      assert.equal(
        (
          await call(
            "unlink-account",
            { accountId: googleId, password },
            cookie,
            "https://evil.example",
          )
        ).status,
        403,
      );
      const wrong = await call(
        "unlink-account",
        { accountId: googleId, password: "wrong-password" },
        cookie,
      );
      assert.equal(wrong.status, 400);
      assert.equal((await wrong.json()).code, "INVALID_CURRENT_PASSWORD");
      const credential = (
        await pool.query(
          'SELECT * FROM hsk_account WHERE "userId"=$1 AND "providerId"=$2',
          [userId, "credential"],
        )
      ).rows[0];
      assert.equal(
        (
          await call(
            "unlink-account",
            { accountId: credential.id, password },
            cookie,
          )
        ).status,
        400,
      );
      const other = await call(
        "unlink-account",
        { accountId: "another-users-google", password },
        cookie,
      );
      assert.equal(other.status, 400);
      const unlinked = await call(
        "unlink-account",
        { accountId: googleId, password },
        cookie,
      );
      assert.equal(unlinked.status, 200, await unlinked.clone().text());
      assert.equal(
        (
          await pool.query(
            'SELECT 1 FROM hsk_account WHERE "userId"=$1 AND "providerId"=$2',
            [userId, "google"],
          )
        ).rowCount,
        0,
      );
      assert.equal(
        (await readAccountProgress(pool, userId)).document.records[
          "unlink-note"
        ].note,
        "解绑后保留",
      );
      assert.equal((await call("get-session", undefined, cookie)).status, 200);
      assert.equal(
        (await call("sign-in/email", { username, email, password })).status,
        200,
      );
      await pool.query(
        'INSERT INTO hsk_account(id,"accountId","providerId","userId","createdAt","updatedAt") VALUES($1,$1,$2,$3,now(),now())',
        [googleId, "google", userId],
      );
      await pool.query("DELETE FROM hsk_account WHERE id=$1", [credential.id]);
      const onlyGoogle = await call(
        "unlink-account",
        { accountId: googleId, password },
        cookie,
      );
      assert.equal(onlyGoogle.status, 400);
      assert.equal((await onlyGoogle.json()).code, "SET_PASSWORD_FIRST");
      assert.equal(
        (await pool.query("SELECT 1 FROM hsk_account WHERE id=$1", [googleId]))
          .rowCount,
        1,
      );
      await pool.query(
        'INSERT INTO hsk_account(id,"accountId","providerId","userId",password,"createdAt","updatedAt") VALUES($1,$2,$3,$4,$5,now(),now())',
        [
          credential.id,
          credential.accountId,
          "credential",
          userId,
          credential.password,
        ],
      );
      await pool.query(
        'UPDATE hsk_session SET "createdAt"=now()-interval \'3 days\' WHERE "userId"=$1',
        [userId],
      );
      const stale = await call(
        "unlink-account",
        { accountId: googleId, password },
        cookie,
      );
      assert.equal(stale.status, 403);
      assert.equal((await stale.json()).code, "SESSION_NOT_FRESH");
    } finally {
      if (userId)
        await pool.query("DELETE FROM hsk_user WHERE id=$1", [userId]);
      await pool.end();
    }
  },
);
