import test from "node:test";
import assert from "node:assert/strict";
import { readableAvatarPath } from "../lib/avatar-naming";
import {
  createAvatarManager,
  avatarPath,
  avatarReference,
} from "../lib/avatar-storage";

function fixture() {
  const users = new Map<string, string | null>([
    ["a", null],
    ["b", null],
  ]);
  const files = new Map<string, Uint8Array>();
  const deleted: string[] = [];
  const retained = new Set<string>();
  const queued = new Map<
    string,
    { id: string; version: string; notBefore: number }
  >();
  let time = Date.now();
  let failSave = false,
    failDelete = false;
  const deps = {
    readImage: async (id: string) => users.get(id) ?? null,
    replaceImage: async (
      id: string,
      old: string | null,
      next: string | null,
    ) => {
      if (failSave) throw new Error("database failed");
      if (users.get(id) !== old) return false;
      users.set(id, next);
      for (const reference of [old, next])
        if (reference?.startsWith("/api/account/avatar?v="))
          retained.add(id + reference.slice(22));
      return true;
    },
    put: async (path: string, bytes: Uint8Array) => {
      files.set(path, bytes);
    },
    get: async (path: string) => (files.has(path) ? files.get(path)! : null),
    remove: async (path: string) => {
      if (failDelete) throw new Error("delete failed");
      deleted.push(path);
      files.delete(path);
    },
    now: () => time,
    enqueue: async (id: string, version: string, notBefore: number) => {
      const key = id + version;
      queued.set(key, {
        id,
        version,
        notBefore: Math.min(notBefore, queued.get(key)?.notBefore ?? Infinity),
      });
    },
    pending: async (id: string, now: number) =>
      [...queued.values()]
        .filter(
          (j) =>
            j.id === id && j.notBefore <= now && !retained.has(id + j.version),
        )
        .map((j) => j.version),
    complete: async (id: string, version: string) => {
      queued.delete(id + version);
    },
  };
  return {
    users,
    files,
    deleted,
    deps,
    manager: createAvatarManager(deps),
    failSave: () => {
      failSave = true;
    },
    failDelete: () => {
      failDelete = true;
    },
    allowDelete: () => {
      failDelete = false;
    },
    advance: () => {
      time += 11 * 60 * 1000;
    },
  };
}
const image = "data:image/jpeg;base64,/9j/2Q==";

test("persisted readable paths survive username changes and keep account reads isolated", async () => {
  const f = fixture(),
    paths = new Map<string, string>();
  let username = "OriginalName";
  const manager = createAvatarManager({
    ...f.deps,
    newPath: async (id, version, name) =>
      readableAvatarPath(id, username, name, version),
    objectPath: async (id, version) => paths.get(id + version) || null,
    enqueue: async (id, version, time, path) => {
      if (path) paths.set(id + version, path);
      await f.deps.enqueue(id, version, time);
    },
  });
  const first = await manager.save("a", image, "猫咪.png"),
    version = first.image!.slice(22);
  const path = paths.get("a" + version)!;
  assert.match(path, /^avatars\/OriginalName--/);
  username = "Renamed";
  assert.ok(await manager.read("a", version));
  assert.equal(await manager.read("b", version), null);
  await manager.save("a", image, "猫咪.png");
  assert.ok([...f.files.keys()].some((p) => p.startsWith("avatars/Renamed--")));
  assert.ok(f.files.has(path));
});

test("private avatar references contain no arbitrary path or URL", () => {
  const id = "89dd6093-771e-447b-8cd2-41ad0f627dcb";
  assert.match(avatarPath("a", id), /^avatars\/[a-f0-9]{64}\/[a-f0-9-]+\.jpg$/);
  assert.equal(avatarReference(id), `/api/account/avatar?v=${id}`);
});

test("private upload stores only bytes in Blob and a local reference in the account", async () => {
  const f = fixture();
  const result = await f.manager.save("a", image);
  assert.match(result.image!, /^\/api\/account\/avatar\?v=/);
  assert.equal(f.users.get("a"), result.image);
  assert.equal(f.files.size, 1);
  assert.deepEqual(
    await f.manager.read(
      "a",
      new URL(result.image!, "https://site.test").searchParams.get("v")!,
    ),
    Buffer.from("/9j/2Q==", "base64"),
  );
  const v = new URL(result.image!, "https://site.test").searchParams.get("v")!;
  assert.equal(await f.manager.read("b", v), null);
  assert.equal(await f.manager.read("a", "../../other"), null);
});

test("replacement and removal preserve successful thumbnails; stale display URLs stop working", async () => {
  const f = fixture();
  const first = await f.manager.save("a", image);
  const oldVersion = new URL(
    first.image!,
    "https://site.test",
  ).searchParams.get("v")!;
  const second = await f.manager.save("a", image);
  assert.notEqual(first.image, second.image);
  assert.equal(f.files.size, 2);
  assert.equal(f.deleted.length, 0);
  assert.equal(await f.manager.read("a", oldVersion), null);
  await f.manager.save("a", null);
  assert.equal(f.files.size, 2);
  assert.equal(f.users.get("a"), null);
});

test("database failure keeps the old avatar and safely reconciles the uncertain upload later", async () => {
  const f = fixture();
  const old = await f.manager.save("a", image);
  f.failSave();
  await assert.rejects(f.manager.save("a", image));
  assert.equal(f.users.get("a"), old.image);
  f.advance();
  await f.manager.cleanup("a");
  assert.equal(f.files.size, 1);
});

test("concurrent saves have one winner and clean up the other file", async () => {
  const f = fixture();
  const results = await Promise.allSettled([
    f.manager.save("a", image),
    f.manager.save("a", image),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(f.files.size, 1);
});

test("legacy avatars remain compatible; cleanup failures are reported explicitly", async () => {
  const f = fixture();
  f.users.set("a", "https://provider.test/photo.jpg");
  await f.manager.save("a", image);
  assert.equal(f.deleted.length, 0);
  // A failed upload leaves a separate candidate; history must stay untouched.
  const orphan = "89dd6093-771e-447b-8cd2-41ad0f627dcb";
  await f.deps.enqueue("a", orphan, 0);
  await f.deps.put(avatarPath("a", orphan), new Uint8Array([1]));
  f.failDelete();
  const result = await f.manager.save("a", null);
  assert.equal(result.image, null);
  assert.ok(result.warning);
  f.allowDelete();
  assert.equal(await f.manager.cleanup("a"), true);
  assert.equal(f.files.size, 1);
});

test("a committed update whose response was lost must keep the committed Blob", async () => {
  const f = fixture();
  const manager = createAvatarManager({
    ...f.deps,
    replaceImage: async (id, old, next) => {
      await f.deps.replaceImage(id, old, next);
      throw new Error("connection lost after commit");
    },
  });
  const result = await manager.save("a", image);
  assert.equal(f.users.get("a"), result.image);
  assert.equal(f.files.size, 1);
});
