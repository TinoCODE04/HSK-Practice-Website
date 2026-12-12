import { getAuth } from "@/lib/auth";
import { handleAvatar } from "@/lib/avatar-api";
import { avatarManager } from "@/lib/avatar-blob";
import { getPool } from "@/lib/db";
import { randomUUID } from "node:crypto";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  return handleAvatar(request, {
    origin: new URL(process.env.BETTER_AUTH_URL || request.url).origin,
    session: () => getAuth().api.getSession({ headers: request.headers }),
    save: (id, image, originalName) =>
      avatarManager().save(id, image, originalName),
    cleanup: (id) => avatarManager().cleanup(id),
    allowWrite: async (id) => {
      const now = Date.now();
      const result = await getPool().query(
        `INSERT INTO hsk_rate_limit (id,key,count,"lastRequest") VALUES ($1,$2,1,$3)
        ON CONFLICT (key) DO UPDATE SET count=CASE WHEN hsk_rate_limit."lastRequest" < $4 THEN 1 ELSE hsk_rate_limit.count+1 END,
        "lastRequest"=CASE WHEN hsk_rate_limit."lastRequest" < $4 THEN $3 ELSE hsk_rate_limit."lastRequest" END
        WHERE hsk_rate_limit."lastRequest" < $4 OR hsk_rate_limit.count < 10 RETURNING id`,
        [randomUUID(), `avatar:${id}`, now, now - 60000],
      );
      return result.rowCount === 1;
    },
  });
}
export { handle as POST, handle as DELETE, handle as PATCH };

export async function GET(request: Request) {
  const headers = {
    "Cache-Control": "no-store, private",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session) return new Response(null, { status: 401, headers });
    const version = new URL(request.url).searchParams.get("v") || "";
    const bytes = await avatarManager().read(session.user.id, version);
    if (!bytes) return new Response(null, { status: 404, headers });
    return new Response(Buffer.from(bytes), {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        "Content-Length": String(bytes.length),
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
