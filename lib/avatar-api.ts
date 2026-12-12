import { AvatarError, MAX_AVATAR_BYTES, normalizeAvatar } from "./avatar";
import type { AvatarChange } from "./avatar-storage";

type Dependencies = {
  origin: string;
  session: () => Promise<{ user: { id: string } } | null>;
  save: (
    userId: string,
    image: string | null,
    originalName?: string,
  ) => Promise<void | AvatarChange>;
  allowWrite?: (userId: string) => Promise<boolean>;
  cleanup?: (userId: string) => Promise<boolean>;
};
const headers = { "Cache-Control": "no-store, private", Vary: "Cookie" };
export async function handleAvatar(
  request: Request,
  deps: Dependencies,
): Promise<Response> {
  if (request.headers.get("origin") !== deps.origin)
    return Response.json(
      { error: "请从本站修改头像。" },
      { status: 403, headers },
    );
  try {
    const session = await deps.session();
    if (!session)
      return Response.json(
        { error: "登录已过期，请重新登录。" },
        { status: 401, headers },
      );
    if (deps.allowWrite && !(await deps.allowWrite(session.user.id)))
      return Response.json(
        { error: "头像修改过于频繁，请稍等一分钟再试。" },
        { status: 429, headers: { ...headers, "Retry-After": "60" } },
      );
    if (request.method === "PATCH" && deps.cleanup) {
      const cleaned = await deps.cleanup(session.user.id);
      return Response.json(
        {
          cleaned,
          ...(cleaned
            ? {}
            : { warning: "旧头像文件暂未完成清理，请稍后重试。" }),
        },
        { headers },
      );
    }
    if (request.method === "DELETE") {
      const saved = await deps.save(session.user.id, null);
      return Response.json(saved || { image: null }, { headers });
    }
    if (request.method !== "POST")
      return Response.json(
        { error: "不支持的操作。" },
        { status: 405, headers },
      );
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.startsWith("multipart/form-data"))
      return Response.json(
        { error: "请选择图片文件上传。" },
        { status: 415, headers },
      );
    const maxBody = MAX_AVATAR_BYTES + 65536;
    if (Number(request.headers.get("content-length")) > maxBody)
      throw new AvatarError("上传内容超过 2 MB，请选择较小的图片。", 413);
    const reader = request.body?.getReader();
    if (!reader) throw new AvatarError("没有收到图片。请重新选择。");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBody) {
        await reader.cancel();
        throw new AvatarError("上传内容超过 2 MB，请选择较小的图片。", 413);
      }
      chunks.push(value);
    }
    const data = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      data.set(chunk, offset);
      offset += chunk.length;
    }
    let form: FormData;
    try {
      form = await new Response(data, {
        headers: { "Content-Type": contentType },
      }).formData();
    } catch {
      throw new AvatarError("图片上传格式不正确，请重新选择。");
    }
    const file = form.get("avatar");
    if (
      !(file instanceof File) ||
      form.getAll("avatar").length !== 1 ||
      [...form.keys()].some((key) => key !== "avatar")
    )
      throw new AvatarError("请选择一张头像图片。");
    const image = await normalizeAvatar(
      new Uint8Array(await file.arrayBuffer()),
      file.type,
    );
    const saved = await deps.save(session.user.id, image, file.name);
    return Response.json(saved || { image }, { headers });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof AvatarError
            ? error.message
            : "暂时无法保存头像，请保留图片并重试。",
      },
      { status: error instanceof AvatarError ? error.status : 503, headers },
    );
  }
}
