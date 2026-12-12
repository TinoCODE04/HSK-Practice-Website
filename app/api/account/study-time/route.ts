import { getAuth } from "@/lib/auth";
import { getPool } from "@/lib/db";
import {
  clearAccountStudyTime,
  exportAccountLearningTime,
  importAccountLearningTime,
  readAccountStudyTime,
  readAccountStudyTimeGeneration,
  StudyTimeConflictError,
  StudyTimeResetError,
  writeAccountStudyInterval,
} from "@/lib/study-time-server";
import {
  MAX_LEARNING_TIME_BODY_BYTES,
  StudyTimeValidationError,
} from "@/lib/study-time-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store, private", Vary: "Cookie" };

function checkOrigin(request: Request, required: boolean) {
  const expected = new URL(process.env.BETTER_AUTH_URL || request.url).origin;
  const origin = request.headers.get("origin");
  if (
    (required && origin !== expected) ||
    (origin !== null && origin !== expected) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new StudyTimeValidationError("请从本站读取或保存学习时间。", 403);
}

function failure(error: unknown) {
  if (error instanceof StudyTimeValidationError)
    return Response.json(
      { error: error.message },
      { status: error.status, headers },
    );
  if (error instanceof StudyTimeResetError)
    return Response.json(
      {
        error: error.message,
        code: "STUDY_TIME_RESET",
        generation: error.generation,
      },
      { status: 409, headers },
    );
  if (error instanceof StudyTimeConflictError)
    return Response.json({ error: error.message }, { status: 409, headers });
  return Response.json(
    { error: "暂时无法同步学习时间，请保留当前页面并重试。" },
    { status: 503, headers },
  );
}

async function readBody(
  request: Request,
  limit: number,
): Promise<Record<string, unknown>> {
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") || "",
    )
  )
    throw new StudyTimeValidationError("学习时间须使用 JSON 格式。", 415);
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > limit))
    throw new StudyTimeValidationError("学习时间超过单次传输上限。", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new StudyTimeValidationError("没有可保存的学习时间。");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new StudyTimeValidationError("学习时间超过单次传输上限。", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let body: unknown;
  try {
    body = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
  } catch {
    throw new StudyTimeValidationError("学习时间 JSON 格式不正确。");
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new StudyTimeValidationError("学习时间格式不正确。");
  return body as Record<string, unknown>;
}

export async function GET(request: Request) {
  try {
    checkOrigin(request, false);
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session)
      throw new StudyTimeValidationError("请先登录后查看学习时间。", 401);
    const query = new URL(request.url).searchParams;
    if (query.has("generation")) {
      if (query.get("generation") !== "1")
        throw new StudyTimeValidationError("学习时间版本参数不正确。");
      return Response.json(
        {
          userId: session.user.id,
          generation: await readAccountStudyTimeGeneration(
            getPool(),
            session.user.id,
          ),
        },
        { headers },
      );
    }
    if (query.has("export")) {
      if (query.get("export") !== "1")
        throw new StudyTimeValidationError("导出参数不正确。");
      return Response.json(
        {
          userId: session.user.id,
          learningTime: await exportAccountLearningTime(
            getPool(),
            session.user.id,
          ),
        },
        { headers },
      );
    }
    const days = query.get("days") ?? "7",
      offset = query.get("offset") ?? "0";
    if ((days !== "7" && days !== "30") || !/^\d{1,7}$/.test(offset))
      throw new StudyTimeValidationError("学习时间范围或页码不正确。");
    return Response.json(
      await readAccountStudyTime(getPool(), session.user.id, {
        days: Number(days),
        timeZone: query.get("timeZone") ?? "UTC",
        offset: Number(offset),
      }),
      { headers },
    );
  } catch (error) {
    return failure(error);
  }
}

async function mutate(
  request: Request,
  action: "checkpoint" | "import" | "reset",
) {
  try {
    checkOrigin(request, true);
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session)
      throw new StudyTimeValidationError(
        "登录已过期，请重新登录后同步学习时间。",
        401,
      );
    const body = await readBody(
      request,
      action === "import"
        ? MAX_LEARNING_TIME_BODY_BYTES
        : action === "checkpoint"
          ? 4096
          : 1024,
    );
    // ownerId detects account switching. It never determines database ownership.
    if (body.ownerId !== session.user.id)
      throw new StudyTimeValidationError(
        "账号已切换，操作已取消。请重新打开页面。",
        401,
      );
    let generation: number;
    if (action === "checkpoint") {
      const requestedGeneration =
        body.generation === undefined ? 0 : body.generation;
      if (
        typeof requestedGeneration !== "number" ||
        !Number.isSafeInteger(requestedGeneration) ||
        requestedGeneration < 0
      )
        throw new StudyTimeValidationError("学习时间版本不正确。");
      generation = await writeAccountStudyInterval(
        getPool(),
        session.user.id,
        body.interval,
        undefined,
        requestedGeneration,
      );
    } else if (action === "import") {
      if (body.mode !== "merge" && body.mode !== "replace")
        throw new StudyTimeValidationError("请选择合并或替换学习时间。");
      generation = await importAccountLearningTime(
        getPool(),
        session.user.id,
        body.mode,
        body.learningTime,
      );
    } else generation = await clearAccountStudyTime(getPool(), session.user.id);
    return Response.json({ userId: session.user.id, generation }, { headers });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  return mutate(request, "checkpoint");
}
export async function PUT(request: Request) {
  return mutate(request, "import");
}
export async function DELETE(request: Request) {
  return mutate(request, "reset");
}
