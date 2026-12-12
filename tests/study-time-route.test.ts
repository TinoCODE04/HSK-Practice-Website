import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { createAppAuth, type AuthMail } from "../lib/auth-config";
import { GET, POST, PUT, DELETE } from "../app/api/account/study-time/route";

test(
  "study-time API authenticates, checks origin and identity, validates input and keeps accounts separate",
  { skip: !process.env.HSK_ACCOUNT_TEST_DB, timeout: 30000 },
  async () => {
    const pool = new pg.Pool({
      connectionString: process.env.HSK_ACCOUNT_TEST_DB,
      max: 3,
    });
    const suffix = randomBytes(7).toString("hex"),
      base = "http://127.0.0.1:3000",
      secret = randomBytes(32).toString("hex"),
      mails: AuthMail[] = [],
      users: string[] = [];
    const ip = `10.73.${parseInt(suffix.slice(0, 2), 16)}.${parseInt(suffix.slice(2, 4), 16)}`;
    const prior = {
      database: process.env.DATABASE_URL,
      secret: process.env.BETTER_AUTH_SECRET,
      url: process.env.BETTER_AUTH_URL,
    };
    const globals = globalThis as typeof globalThis & { hskPool?: pg.Pool },
      oldPool = globals.hskPool;
    process.env.DATABASE_URL = process.env.HSK_ACCOUNT_TEST_DB;
    process.env.BETTER_AUTH_SECRET = secret;
    process.env.BETTER_AUTH_URL = base;
    globals.hskPool = pool;
    const auth = createAppAuth(
      pool,
      { BETTER_AUTH_URL: base, BETTER_AUTH_SECRET: secret },
      async (mail) => {
        mails.push(mail);
      },
    );
    const authRequest = (path: string, body: unknown) =>
      auth.handler(
        new Request(`${base}/api/auth/${path}`, {
          method: "POST",
          headers: {
            Origin: base,
            "Content-Type": "application/json",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify(body),
        }),
      );
    const cookies: string[] = [];
    try {
      for (const tag of ["a", "b"]) {
        const name = `time_${suffix}_${tag}`,
          email = `${name}@example.com`,
          password = "Study-time-test-123";
        const signup = await authRequest("sign-up/email", {
          name,
          username: name,
          email,
          password,
        });
        assert.equal(signup.status, 200);
        users.push((await signup.json()).user.id);
        const verify = mails.find(
          (mail) => mail.to === email && mail.kind === "verify",
        );
        assert.ok(verify?.url);
        await auth.handler(
          new Request(verify.url, { headers: { "x-forwarded-for": ip } }),
        );
        const signin = await authRequest("sign-in/email", {
          username: name,
          email,
          password,
        });
        assert.equal(signin.status, 200);
        cookies.push(signin.headers.get("set-cookie")!.split(";")[0]);
      }
      const request = (
        method: string,
        body?: unknown,
        options: {
          cookie?: string;
          origin?: string;
          query?: string;
          headers?: Record<string, string>;
          raw?: string;
        } = {},
      ) =>
        new Request(`${base}/api/account/study-time${options.query || ""}`, {
          method,
          headers: {
            Origin: options.origin ?? base,
            "x-forwarded-for": ip,
            ...(options.cookie === ""
              ? {}
              : { Cookie: options.cookie ?? cookies[0] }),
            ...(body !== undefined || options.raw
              ? { "Content-Type": "application/json" }
              : {}),
            ...options.headers,
          },
          ...(body !== undefined || options.raw
            ? { body: options.raw ?? JSON.stringify(body) }
            : {}),
        });
      assert.equal(
        (await GET(request("GET", undefined, { cookie: "" }))).status,
        401,
      );
      assert.equal(
        (
          await GET(
            request("GET", undefined, { cookie: "", query: "?generation=1" }),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await GET(
            request("GET", undefined, { origin: "https://elsewhere.example" }),
          )
        ).status,
        403,
      );
      const start = Date.now() - 60_000;
      const interval = {
        id: "route-session",
        module: "grammar",
        level: 4,
        startedAt: new Date(start).toISOString(),
        endedAt: new Date(start + 20_000).toISOString(),
      };
      const body = { ownerId: users[0], interval };
      const initialGeneration = await GET(
        request("GET", undefined, { query: "?generation=1" }),
      );
      assert.equal(initialGeneration.status, 200);
      assert.deepEqual(await initialGeneration.json(), {
        userId: users[0],
        generation: 0,
      });
      assert.equal(
        (
          await POST(
            request("POST", body, { origin: "https://elsewhere.example" }),
          )
        ).status,
        403,
      );
      assert.equal(
        (await POST(request("POST", { ...body, ownerId: users[1] }))).status,
        401,
      );
      assert.equal(
        (
          await POST(
            request("POST", body, {
              headers: { "Content-Type": "text/plain" },
            }),
          )
        ).status,
        415,
      );
      assert.equal(
        (await POST(request("POST", undefined, { raw: "{" }))).status,
        400,
      );
      assert.equal(
        (
          await POST(
            request("POST", body, { headers: { "Content-Length": "100000" } }),
          )
        ).status,
        413,
      );
      assert.equal(
        (await POST(request("POST", { ...body, extra: "x".repeat(5000) })))
          .status,
        413,
      );
      assert.equal(
        (
          await POST(
            request("POST", {
              ...body,
              interval: {
                ...interval,
                endedAt: new Date(Date.now() + 120_000).toISOString(),
              },
            }),
          )
        ).status,
        400,
      );
      for (const generation of [
        null,
        -1,
        0.5,
        "0",
        Number.MAX_SAFE_INTEGER + 1,
        {},
      ])
        assert.equal(
          (await POST(request("POST", { ...body, generation }))).status,
          400,
        );
      for (let index = 0; index < 2; index++) {
        const checkpoint = await POST(request("POST", body));
        assert.equal(checkpoint.status, 200);
        assert.deepEqual(await checkpoint.json(), {
          userId: users[0],
          generation: 0,
        });
      }
      assert.equal(
        (
          await POST(
            request("POST", {
              ...body,
              interval: { ...interval, module: "writing" },
            }),
          )
        ).status,
        409,
      );
      const overview = await GET(
        request("GET", undefined, {
          query: "?days=7&timeZone=Asia%2FShanghai&offset=0",
        }),
      );
      assert.equal(overview.status, 200);
      assert.match(overview.headers.get("cache-control")!, /no-store/);
      assert.equal((await overview.json()).totalSeconds, 20);
      for (const query of [
        "?days=8",
        "?offset=-1",
        "?offset=1e3",
        "?timeZone=No%2FZone",
        "?generation=0",
        "?generation=invalid",
      ])
        assert.equal(
          (await GET(request("GET", undefined, { query }))).status,
          400,
        );
      const other = await (
        await GET(
          request("GET", undefined, { cookie: cookies[1], query: "?export=1" }),
        )
      ).json();
      assert.equal(other.userId, users[1]);
      assert.equal(other.learningTime.intervals.length, 0);
      const backup = await (
        await GET(request("GET", undefined, { query: "?export=1" }))
      ).json();
      assert.equal(backup.learningTime.intervals.length, 1);
      const merge = await PUT(
        request("PUT", {
          ownerId: users[0],
          mode: "merge",
          learningTime: backup.learningTime,
        }),
      );
      assert.equal(merge.status, 200);
      assert.deepEqual(await merge.json(), { userId: users[0], generation: 0 });
      assert.equal(
        (await DELETE(request("DELETE", { ownerId: users[1] }))).status,
        401,
      );
      const reset = await DELETE(request("DELETE", { ownerId: users[0] }));
      assert.equal(reset.status, 200);
      assert.deepEqual(await reset.json(), { userId: users[0], generation: 1 });
      const lateCheckpoint = await POST(request("POST", body));
      assert.equal(lateCheckpoint.status, 409);
      assert.match(lateCheckpoint.headers.get("cache-control")!, /no-store/);
      const retired = await lateCheckpoint.json();
      assert.equal(retired.code, "STUDY_TIME_RESET");
      assert.equal(retired.generation, 1);
      const empty = await (
        await GET(request("GET", undefined, { query: "?export=1" }))
      ).json();
      assert.equal(empty.learningTime.intervals.length, 0);
      // Query parameters and body ownerId never grant access to another account's generation.
      assert.deepEqual(
        await (
          await GET(
            request("GET", undefined, {
              query: `?generation=1&userId=${users[1]}`,
            }),
          )
        ).json(),
        { userId: users[0], generation: 1 },
      );
      assert.deepEqual(
        await (
          await GET(
            request("GET", undefined, {
              cookie: cookies[1],
              query: `?generation=1&userId=${users[0]}`,
            }),
          )
        ).json(),
        { userId: users[1], generation: 0 },
      );
      assert.equal(
        (
          await POST(
            request(
              "POST",
              { ...body, ownerId: users[0], generation: 1 },
              { cookie: cookies[1] },
            ),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await GET(
            request("GET", undefined, {
              query: "?generation=1",
              origin: "https://elsewhere.example",
            }),
          )
        ).status,
        403,
      );
      const freshCheckpoint = await POST(
        request("POST", { ...body, generation: 1 }),
      );
      assert.equal(freshCheckpoint.status, 200);
      assert.deepEqual(await freshCheckpoint.json(), {
        userId: users[0],
        generation: 1,
      });
      const replacement = { ...interval, id: "replacement-session" };
      const replaced = await PUT(
        request("PUT", {
          ownerId: users[0],
          mode: "replace",
          learningTime: { version: 1, intervals: [replacement] },
        }),
      );
      assert.equal(replaced.status, 200);
      assert.deepEqual(await replaced.json(), {
        userId: users[0],
        generation: 2,
      });
      const staleAfterReplace = await POST(
        request("POST", { ...body, generation: 1 }),
      );
      assert.equal(staleAfterReplace.status, 409);
      assert.equal((await staleAfterReplace.json()).generation, 2);
      const afterReplace = await (
        await GET(request("GET", undefined, { query: "?export=1" }))
      ).json();
      assert.deepEqual(afterReplace.learningTime, {
        version: 1,
        intervals: [replacement],
      });
      assert.equal(
        (
          await PUT(
            request("PUT", {
              ownerId: users[0],
              mode: "replace",
              learningTime: {
                version: 1,
                intervals: [{ ...interval, endedAt: "invalid" }],
              },
            }),
          )
        ).status,
        400,
      );
      const mergedAgain = await PUT(
        request("PUT", {
          ownerId: users[0],
          mode: "merge",
          learningTime: backup.learningTime,
        }),
      );
      assert.equal(mergedAgain.status, 200);
      assert.deepEqual(await mergedAgain.json(), {
        userId: users[0],
        generation: 2,
      });
      assert.equal(
        (
          await (
            await GET(request("GET", undefined, { query: "?generation=1" }))
          ).json()
        ).generation,
        2,
      );
    } finally {
      await pool.query("DELETE FROM hsk_user WHERE id=ANY($1::text[])", [
        users,
      ]);
      globals.hskPool = oldPool;
      for (const [key, value] of [
        ["DATABASE_URL", prior.database],
        ["BETTER_AUTH_SECRET", prior.secret],
        ["BETTER_AUTH_URL", prior.url],
      ]) {
        if (value === undefined) delete process.env[key!];
        else process.env[key!] = value;
      }
      await pool.end();
    }
  },
);
