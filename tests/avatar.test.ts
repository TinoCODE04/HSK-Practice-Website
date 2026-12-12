import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {
  MAX_AVATAR_BYTES,
  MAX_AVATAR_DATA_URL,
  normalizeAvatar,
} from "../lib/avatar";
import { handleAvatar } from "../lib/avatar-api";
const base = "http://127.0.0.1:3000";
const fixture = () =>
  sharp({
    create: { width: 640, height: 400, channels: 3, background: "#176344" },
  })
    .png()
    .toBuffer();
function upload(bytes: Uint8Array, type = "image/png", extra?: string) {
  const form = new FormData();
  form.set(
    "avatar",
    new File([new Uint8Array(bytes)], "profile.png", { type }),
  );
  if (extra) form.set("userId", extra);
  return new Request(`${base}/api/account/avatar`, {
    method: "POST",
    headers: { Origin: base },
    body: form,
  });
}
test("avatars are bounded metadata-free JPEGs and reject malformed or disguised files", async () => {
  const source = await fixture(),
    uri = await normalizeAvatar(source, "image/png");
  assert.ok(uri.startsWith("data:image/jpeg;base64,"));
  assert.ok(uri.length < MAX_AVATAR_DATA_URL);
  const meta = await sharp(Buffer.from(uri.split(",")[1], "base64")).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.width, 256);
  assert.equal(meta.height, 256);
  assert.equal(meta.exif, undefined);
  for (const [bytes, mime] of [
    [new Uint8Array(), "image/png"],
    [new Uint8Array(MAX_AVATAR_BYTES + 1), "image/jpeg"],
    [Buffer.from("<svg></svg>"), "image/svg+xml"],
    [Buffer.from("invalid"), "image/png"],
    [source, "image/jpeg"],
  ] as const)
    await assert.rejects(() => normalizeAvatar(bytes, mime));
});
test("avatar endpoint authenticates owner, checks origin/body size and preserves state on invalid input", async () => {
  const saved: { id: string; image: string | null; originalName?: string }[] =
    [];
  const deps = {
    origin: base,
    session: async () => ({ user: { id: "owner-a" } }),
    save: async (id: string, image: string | null, originalName?: string) => {
      saved.push({ id, image, originalName });
    },
  };
  assert.equal(
    (
      await handleAvatar(upload(await fixture()), {
        ...deps,
        session: async () => null,
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await handleAvatar(
        new Request(base + "/api/account/avatar", {
          method: "DELETE",
          headers: { Origin: "https://elsewhere.example" },
        }),
        deps,
      )
    ).status,
    403,
  );
  assert.equal(
    (await handleAvatar(upload(await fixture(), "image/png", "owner-b"), deps))
      .status,
    400,
  );
  assert.equal(
    (await handleAvatar(upload(Buffer.from("fake")), deps)).status,
    400,
  );
  const large = upload(new Uint8Array(MAX_AVATAR_BYTES + 1));
  assert.equal((await handleAvatar(large, deps)).status, 413);
  const streamed = new Request(base + "/api/account/avatar", {
    method: "POST",
    headers: {
      Origin: base,
      "Content-Type": "multipart/form-data; boundary=test",
    },
    body: new Uint8Array(MAX_AVATAR_BYTES + 65537),
  });
  assert.equal((await handleAvatar(streamed, deps)).status, 413);
  assert.equal(saved.length, 0);
  assert.equal(
    (
      await handleAvatar(upload(await fixture()), {
        ...deps,
        allowWrite: async () => false,
      })
    ).status,
    429,
  );
  let cleaned = false;
  const cleanupResponse = await handleAvatar(
    new Request(base + "/api/account/avatar", {
      method: "PATCH",
      headers: { Origin: base },
    }),
    {
      ...deps,
      cleanup: async (id) => {
        assert.equal(id, "owner-a");
        cleaned = true;
        return true;
      },
    },
  );
  assert.equal(cleanupResponse.status, 200);
  assert.equal(cleaned, true);
  assert.equal(saved.length, 0);
  const ok = await handleAvatar(upload(await fixture()), deps);
  assert.equal(ok.status, 200);
  assert.equal(saved[0].id, "owner-a");
  assert.equal(saved[0].originalName, "profile.png");
  assert.equal((await ok.json()).image, saved[0].image);
  const removed = await handleAvatar(
    new Request(base + "/api/account/avatar", {
      method: "DELETE",
      headers: { Origin: base },
    }),
    deps,
  );
  assert.equal(removed.status, 200);
  assert.equal(saved[1].image, null);
  const failure = await handleAvatar(upload(await fixture()), {
    ...deps,
    save: async () => {
      throw new Error("database unavailable");
    },
  });
  assert.equal(failure.status, 503);
  assert.equal(
    (await failure.json()).error.includes("database unavailable"),
    false,
  );
});
