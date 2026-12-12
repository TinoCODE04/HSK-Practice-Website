import { getAuth } from "@/lib/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  try {
    return await getAuth().handler(request);
  } catch {
    return Response.json(
      { message: "账号服务暂不可用，请稍后重试。", code: "AUTH_UNAVAILABLE" },
      { status: 503 },
    );
  }
}
export { handle as GET, handle as POST };
