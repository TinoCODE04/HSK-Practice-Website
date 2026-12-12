import { getAuth } from "@/lib/auth";
import { getPool } from "@/lib/db";
import {
  readAccountProgress,
  writeAccountProgress,
} from "@/lib/account-progress";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store, private", Vary: "Cookie" };
export async function GET(request: Request) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session)
      return Response.json({ error: "请先登录。" }, { status: 401, headers });
    return Response.json(
      {
        ...(await readAccountProgress(getPool(), session.user.id)),
        userId: session.user.id,
      },
      { headers },
    );
  } catch {
    return Response.json(
      { error: "暂时无法读取账号记录，请重试。" },
      { status: 503, headers },
    );
  }
}
export async function PUT(request: Request) {
  if (
    request.headers.get("origin") !==
    new URL(process.env.BETTER_AUTH_URL || request.url).origin
  )
    return Response.json(
      { error: "请从本站保存学习记录。" },
      { status: 403, headers },
    );
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session)
      return Response.json(
        { error: "登录已过期，请重新登录后重试。" },
        { status: 401, headers },
      );
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return Response.json(
        { error: "保存格式不正确。" },
        { status: 415, headers },
      );
    const reader = request.body?.getReader();
    if (!reader)
      return Response.json(
        { error: "没有可保存的内容。" },
        { status: 400, headers },
      );
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 3 * 1024 * 1024) {
        await reader.cancel();
        return Response.json(
          { error: "学习记录超过单次保存上限，请先导出备份并联系维护者。" },
          { status: 413, headers },
        );
      }
      chunks.push(value);
    }
    let body: { ownerId: string; revision: number; document: unknown };
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return Response.json(
        { error: "保存格式不正确。" },
        { status: 400, headers },
      );
    }
    if (
      !body ||
      typeof body !== "object" ||
      !Number.isSafeInteger(body.revision) ||
      body.revision < 0
    )
      return Response.json(
        { error: "保存版本不正确。" },
        { status: 400, headers },
      );
    // This is an identity precondition, never the source of database ownership.
    if (body.ownerId !== session.user.id)
      return Response.json(
        { error: "账号已切换，保存已取消。请重新打开页面。" },
        { status: 401, headers },
      );
    let result;
    try {
      result = await writeAccountProgress(
        getPool(),
        session.user.id,
        body.revision,
        body.document,
      );
    } catch (e) {
      if (e instanceof Error && /备份/.test(e.message))
        return Response.json({ error: e.message }, { status: 400, headers });
      throw e;
    }
    if (!result)
      return Response.json(
        { error: "其他设备已更新记录，请刷新后重试。" },
        { status: 409, headers },
      );
    return Response.json({ ...result, userId: session.user.id }, { headers });
  } catch {
    return Response.json(
      { error: "保存失败，内容尚未同步，请保留当前页面后重试。" },
      { status: 503, headers },
    );
  }
}
