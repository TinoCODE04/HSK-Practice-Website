import { get, put, del } from "@vercel/blob";
import { getPool } from "./db";
import { createAvatarManager } from "./avatar-storage";
import { MAX_AVATAR_DATA_URL } from "./avatar";
import { readableAvatarPath } from "./avatar-naming";

export function avatarManager() {
  const pool = getPool();
  return createAvatarManager({
    newPath: async (id, version, name) => {
      const result = await pool.query(
        'SELECT username,"displayUsername",name FROM hsk_user WHERE id=$1',
        [id],
      );
      const user = result.rows[0];
      if (!user) throw new Error("Account no longer exists.");
      return readableAvatarPath(
        id,
        user.displayUsername || user.username || user.name || "user",
        name,
        version,
      );
    },
    objectPath: async (id, version) => {
      const result = await pool.query(
        "SELECT pathname FROM hsk_avatar_cleanup WHERE user_id=$1 AND version=$2",
        [id, version],
      );
      return result.rows[0]?.pathname || null;
    },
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
        // Persist successful uploads as history in the same transaction as the
        // profile update. Uncommitted uploads remain eligible for reconciliation.
        if (result.rowCount === 1) {
          const versions = [previous, image].flatMap(
            (value) =>
              value?.match(
                /^\/api\/account\/avatar\?v=([a-f0-9-]{36})$/,
              )?.[1] || [],
          );
          await client.query(
            "UPDATE hsk_avatar_cleanup SET retained=true WHERE user_id=$1 AND version=ANY($2::uuid[])",
            [id, versions],
          );
        }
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
    removeCandidate: async (id, version, pathname) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SET LOCAL statement_timeout = '10s'");
        // Match replacement's lock order. Keep the locks until both the external
        // delete and queue removal finish, so a retained/current object cannot
        // become a cleanup victim from an earlier pending() snapshot.
        const user = await client.query(
          "SELECT image FROM hsk_user WHERE id=$1 FOR UPDATE",
          [id],
        );
        const candidate = await client.query(
          "SELECT retained FROM hsk_avatar_cleanup WHERE user_id=$1 AND version=$2 FOR UPDATE",
          [id, version],
        );
        if (
          candidate.rowCount &&
          !candidate.rows[0].retained &&
          user.rows[0]?.image !== `/api/account/avatar?v=${version}`
        ) {
          await del(pathname, { abortSignal: AbortSignal.timeout(20000) });
          await client.query(
            "DELETE FROM hsk_avatar_cleanup WHERE user_id=$1 AND version=$2",
            [id, version],
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {}
        throw error;
      } finally {
        client.release();
      }
    },
    enqueue: async (id, version, notBefore, pathname, originalName) => {
      await pool.query(
        `INSERT INTO hsk_avatar_cleanup(user_id,version,not_before,pathname,original_name) VALUES ($1,$2,$3,$4,$5)
        ON CONFLICT(user_id,version) DO UPDATE SET not_before=LEAST(hsk_avatar_cleanup.not_before,EXCLUDED.not_before),
        pathname=COALESCE(hsk_avatar_cleanup.pathname,EXCLUDED.pathname),original_name=COALESCE(hsk_avatar_cleanup.original_name,EXCLUDED.original_name)`,
        [
          id,
          version,
          new Date(notBefore),
          pathname || null,
          originalName || null,
        ],
      );
    },
    pending: async (id, now) => {
      const result = await pool.query(
        "SELECT version FROM hsk_avatar_cleanup WHERE user_id=$1 AND retained=false AND not_before <= $2 ORDER BY not_before LIMIT 100",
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
