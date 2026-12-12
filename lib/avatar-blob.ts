import { get, put, del } from "@vercel/blob";
import { getPool } from "./db";
import { createAvatarManager } from "./avatar-storage";
import { MAX_AVATAR_DATA_URL } from "./avatar";

export function avatarManager() {
  const pool = getPool();
  return createAvatarManager({
    readImage: async (id) => {
      const result = await pool.query(
        "SELECT image FROM hsk_user WHERE id=$1",
        [id],
      );
      return result.rows[0]?.image ?? null;
    },
    replaceImage: async (id, previous, image) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SET LOCAL statement_timeout = '10s'");
        const result = await client.query(
          'UPDATE hsk_user SET image=$1,"updatedAt"=now() WHERE id=$2 AND image IS NOT DISTINCT FROM $3 RETURNING id',
          [image, id, previous],
        );
        await client.query("COMMIT");
        return result.rowCount === 1;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {}
        throw error;
      } finally {
        client.release();
      }
    },
    put: async (pathname, bytes) => {
      await put(pathname, Buffer.from(bytes), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: "image/jpeg",
        cacheControlMaxAge: 60,
        abortSignal: AbortSignal.timeout(20000),
      });
    },
    get: async (pathname) => {
      const result = await get(pathname, { access: "private" });
      if (!result || result.statusCode !== 200) return null;
      if (
        result.blob.contentType !== "image/jpeg" ||
        result.blob.size > MAX_AVATAR_DATA_URL
      ) {
        await result.stream.cancel();
        throw new Error("Invalid avatar object.");
      }
      return new Uint8Array(await new Response(result.stream).arrayBuffer());
    },
    remove: async (pathname) => del(pathname),
    enqueue: async (id, version, notBefore) => {
      await pool.query(
        `INSERT INTO hsk_avatar_cleanup(user_id,version,not_before) VALUES ($1,$2,$3)
        ON CONFLICT(user_id,version) DO UPDATE SET not_before=LEAST(hsk_avatar_cleanup.not_before,EXCLUDED.not_before)`,
        [id, version, new Date(notBefore)],
      );
    },
    pending: async (id, now) => {
      const result = await pool.query(
        "SELECT version FROM hsk_avatar_cleanup WHERE user_id=$1 AND not_before <= $2 ORDER BY not_before LIMIT 100",
        [id, new Date(now)],
      );
      return result.rows.map((r) => String(r.version));
    },
    complete: async (id, version) => {
      await pool.query(
        "DELETE FROM hsk_avatar_cleanup WHERE user_id=$1 AND version=$2",
        [id, version],
      );
    },
  });
}
