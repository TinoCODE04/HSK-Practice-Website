import { NextRequest, NextResponse } from "next/server";
import { normalizeSearch } from "@/lib/progress-core";
import { toSimplified } from "@/lib/chinese";
import { getAuth } from "@/lib/auth";
import {
  vocabularyIndex,
  vocabularyProgressIndex,
  vocabularyDetail,
  grammarList,
  grammarIndex,
  grammarDetail,
  grammarRowIndex,
  grammarRowDetail,
  idiomIndex,
  idiomDetail,
  characterList,
  examDetail,
  questionList,
  questionIndex,
  questionsByIds,
  getSummary,
  globalSearch,
  relatedContent,
} from "@/lib/repository";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session)
      return NextResponse.json(
        { error: "请先登录后学习。" },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    const p = request.nextUrl.searchParams,
      type = p.get("type") ?? "summary",
      level = Number(p.get("level") ?? 5),
      scope = p.get("scope") === "cumulative" ? "cumulative" : "base",
      q = (p.get("q") ?? "").slice(0, 200);
    if (!["idioms", "idiom"].includes(type) && ![4, 5, 6].includes(level))
      return NextResponse.json(
        { error: "请选择 HSK4、5 或 6。" },
        { status: 400 },
      );
    let data: unknown;
    if (type === "vocabulary")
      data = p.has("id")
        ? await vocabularyDetail(p.get("id")!)
        : await vocabularyIndex(level, scope, q);
    else if (type === "vocabulary-progress")
      data = await vocabularyProgressIndex(level, scope);
    else if (type === "grammar")
      data = p.has("id")
        ? await grammarDetail(p.get("id")!)
        : await grammarList(level, q);
    else if (type === "grammar-index") data = await grammarIndex(level, q);
    else if (type === "grammar-rows") data = await grammarRowIndex(level, q);
    else if (type === "grammar-row")
      data = await grammarRowDetail(p.get("id") ?? "", p.get("point") ?? "");
    else if (type === "idioms") data = await idiomIndex(q);
    else if (type === "idiom") data = await idiomDetail(p.get("id") ?? "");
    else if (type === "characters")
      data = await characterList(
        level,
        scope,
        p.get("kind") === "write" ? "write" : "read",
      );
    else if (type === "exam") data = await examDetail(level);
    else if (type === "question-index")
      data = await questionIndex(
        level,
        p.has("ids") ? p.get("ids")!.split(",") : undefined,
      );
    else if (type === "questions")
      data = p.has("ids")
        ? await questionsByIds(p.get("ids")!.split(",").slice(0, 2000))
        : await questionList(level, p.get("questionType") ?? "");
    else if (type === "summary") data = await getSummary();
    else if (type === "search") data = await globalSearch(q);
    else if (type === "related")
      data = await relatedContent(
        (p.get("ids") ?? "").split(",").filter(Boolean),
      );
    else
      return NextResponse.json(
        { error: "没有找到这个学习内容类型。" },
        { status: 400 },
      );
    return NextResponse.json(
      {
        data,
        ...(["grammar-index", "grammar-rows", "idioms"].includes(type)
          ? { normalizedQuery: toSimplified(normalizeSearch(q)) }
          : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "Catalog query failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json(
      {
        error:
          "暂时无法读取学习内容。请确认 PostgreSQL 已启动且资料已导入，然后重试。",
      },
      { status: 503 },
    );
  }
}
