// Local synthetic accounts with real private Blob objects, removed in finally.
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import sharp from "sharp";
import { get, put, del } from "@vercel/blob";
import { getPool } from "../lib/db";
import { avatarManager } from "../lib/avatar-blob";
import { avatarPath, avatarReference } from "../lib/avatar-storage";
import { readableAvatarPath } from "../lib/avatar-naming";
if (
  !process.env.DATABASE_URL ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Use local database.");
const pool = getPool(),
  id = randomUUID(),
  friend = randomUUID(),
  suffix = randomBytes(4).toString("hex"),
  manager = avatarManager();
const source = await sharp({
  create: { width: 256, height: 256, channels: 3, background: "#176344" },
})
  .jpeg()
  .toBuffer();
const data = `data:image/jpeg;base64,${source.toString("base64")}`;
const originalQuery = pool.query.bind(pool);
async function exists(path: string) {
  const result = await get(path, { access: "private" });
  if (result?.statusCode === 200) {
    await result.stream.cancel();
    return true;
  }
  return false;
}
async function object(userId: string, version: string) {
  return (
    await pool.query(
      "SELECT pathname,retained FROM hsk_avatar_cleanup WHERE user_id=$1 AND version=$2",
      [userId, version],
    )
  ).rows[0];
}
let release = () => {};
try {
  for (const [userId, name] of [
    [id, `AvatarQA_${suffix}`],
    [friend, `FriendQA_${suffix}`],
  ])
    await pool.query(
      'INSERT INTO hsk_user(id,name,username,"displayUsername",email,"emailVerified","createdAt","updatedAt") VALUES($1,$2,$3,$2,$4,true,now(),now())',
      [userId, name, name.toLowerCase(), `${userId}@example.com`],
    );
  const first = await manager.save(id, data, "猫咪照片.png"),
    version = first.image!.slice(22);
  const firstObject = await object(id, version);
  assert.ok(firstObject.pathname.endsWith(`/猫咪照片--${version}.jpg`));
  assert.ok(await exists(firstObject.pathname));
  await manager.save(friend, data, "猫咪照片.png");
  assert.equal(await manager.read(friend, version), null);
  await pool.query(
    'UPDATE hsk_user SET username=$2,"displayUsername"=$3 WHERE id=$1',
    [id, `renamed_${suffix}`, `Renamed_${suffix}`],
  );
  assert.ok(await manager.read(id, version));

  // Reproduce a stale pending snapshot from a pre-migration current candidate.
  await pool.query(
    "UPDATE hsk_avatar_cleanup SET retained=false,not_before=now()-interval '1 minute' WHERE user_id=$1 AND version=$2",
    [id, version],
  );
  let captured = () => {};
  const capture = new Promise<void>((resolve) => {
    captured = resolve;
  });
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  let paused = false;
  pool.query = (async (...args: unknown[]) => {
    const result = await (
      originalQuery as (...args: unknown[]) => Promise<unknown>
    )(...args);
    if (
      !paused &&
      typeof args[0] === "string" &&
      args[0].startsWith("SELECT version FROM hsk_avatar_cleanup") &&
      (args[1] as string[])?.[0] === id
    ) {
      paused = true;
      captured();
      await hold;
    }
    return result;
  }) as typeof pool.query;
  const racing = manager.cleanup(id);
  await Promise.race([
    capture,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Cleanup snapshot not reached")), 5000),
    ),
  ]);
  const second = await manager.save(id, data, "猫咪照片.png");
  release();
  assert.equal(await racing, true);
  pool.query = originalQuery as typeof pool.query;
  assert.equal((await object(id, version)).retained, true);
  assert.ok(
    await exists(firstObject.pathname),
    "a stale cleanup snapshot must not delete newly retained history",
  );
  const secondObject = await object(id, second.image!.slice(22));
  assert.ok(secondObject.pathname.startsWith(`avatars/Renamed_${suffix}--`));
  await manager.save(id, null);
  await manager.cleanup(id);
  assert.ok(await exists(firstObject.pathname));
  assert.ok(await exists(secondObject.pathname));

  // Genuine failed-upload candidates are still cleaned under the guarded path.
  const orphan = randomUUID(),
    orphanPath = readableAvatarPath(
      id,
      `Renamed_${suffix}`,
      "failed.png",
      orphan,
    );
  await pool.query(
    "INSERT INTO hsk_avatar_cleanup(user_id,version,pathname,not_before) VALUES($1,$2,$3,now())",
    [id, orphan, orphanPath],
  );
  await put(orphanPath, source, {
    access: "private",
    contentType: "image/jpeg",
    addRandomSuffix: false,
  });
  assert.equal(await manager.cleanup(id), true);
  assert.equal(await exists(orphanPath), false);

  // A legacy hash-only path remains readable and is retained after replacement.
  const legacy = randomUUID(),
    legacyPath = avatarPath(id, legacy);
  await pool.query(
    "INSERT INTO hsk_avatar_cleanup(user_id,version,retained) VALUES($1,$2,true)",
    [id, legacy],
  );
  await put(legacyPath, source, {
    access: "private",
    contentType: "image/jpeg",
    addRandomSuffix: false,
  });
  await pool.query("UPDATE hsk_user SET image=$2 WHERE id=$1", [
    id,
    avatarReference(legacy),
  ]);
  assert.ok(await manager.read(id, legacy));
  await manager.save(id, data, "new.png");
  assert.ok(await exists(legacyPath));
  console.log(
    "PASS private Unicode filenames, account isolation, rename/legacy reads, retention after replace/remove, stale cleanup race and failed-upload cleanup",
  );
} finally {
  release();
  pool.query = originalQuery as typeof pool.query;
  const failures: unknown[] = [];
  for (const userId of [id, friend]) {
    const rows = await pool.query(
      "SELECT version,pathname FROM hsk_avatar_cleanup WHERE user_id=$1",
      [userId],
    );
    for (const row of rows.rows)
      try {
        await del(row.pathname || avatarPath(userId, row.version), {
          abortSignal: AbortSignal.timeout(20000),
        });
      } catch (error) {
        failures.push(error);
      }
    if (!failures.length)
      await pool.query("DELETE FROM hsk_avatar_cleanup WHERE user_id=$1", [
        userId,
      ]);
    await pool.query("DELETE FROM hsk_user WHERE id=$1", [userId]);
  }
  await pool.end();
  if (failures.length)
    throw new AggregateError(
      failures,
      "Synthetic Blob cleanup failed; metadata retained for retry.",
    );
}
