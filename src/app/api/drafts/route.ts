import { db } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/auth";
import { readArticle } from "@/lib/rss";

export const maxDuration = 30;

const PLATFORMS = ["threads", "instagram"];

// POST { platform, body?, topic?, url?, idea_id? } -> 초안 저장 (AI 없이, 입력값/아이디어로 템플릿 구성)
export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const b = await req.json();
  if (!PLATFORMS.includes(b.platform))
    return Response.json({ error: "platform must be threads|instagram" }, { status: 400 });

  const sb = db();
  let body: string = String(b.body ?? "").trim();
  const ideaId: string | undefined = b.idea_id;

  if (!body && ideaId) {
    const { data } = await sb.from("ideas").select("title,link,summary").eq("id", ideaId).single<any>();
    if (!data) return Response.json({ error: "idea not found" }, { status: 404 });
    body = [data.title, data.summary?.slice(0, 200), data.link].filter(Boolean).join("\n\n");
  } else if (!body && b.url) {
    try { body = `${String(b.topic ?? "").trim()}\n\n${(await readArticle(b.url)).slice(0, 300)}…\n\n${b.url}`.trim(); }
    catch { return Response.json({ error: "링크를 불러오지 못했어요" }, { status: 400 }); }
  } else if (!body) body = String(b.topic ?? "").trim();
  if (!body) return Response.json({ error: "내용(body), 주제, 링크, 아이디어 중 하나가 필요해요" }, { status: 400 });

  const { data, error } = await sb.from("posts")
    .insert({ platform: b.platform, body, idea_id: ideaId ?? null, status: "draft" } as any).select().single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (ideaId) await sb.from("ideas").update({ used: true } as any).eq("id", ideaId);
  return Response.json(data);
}

export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const { data, error } = await db().from("posts").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

// PATCH { id, body?, scheduled_at?, repeat_every_days?, image_url?, status? }
// status=published 로 바꾸면 발행 시각 기록, 반복 설정이 있으면 다음 회차를 자동 예약
export async function PATCH(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const { id, ...rest } = await req.json();
  const allowed = ["body", "scheduled_at", "repeat_every_days", "image_url", "status"];
  const patch: Record<string, unknown> = Object.fromEntries(Object.entries(rest).filter(([k]) => allowed.includes(k)));
  if (patch.scheduled_at && !patch.status) patch.status = "scheduled";
  if (patch.status && !["draft", "scheduled", "published"].includes(patch.status as string))
    return Response.json({ error: "invalid status" }, { status: 400 });
  if (patch.status === "published") patch.published_at = new Date().toISOString();

  const sb = db();
  const { data, error } = await sb.from("posts").update(patch as any).eq("id", id).select().single<any>();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (patch.status === "published" && data.repeat_every_days && data.scheduled_at) {
    const next = new Date(new Date(data.scheduled_at).getTime() + data.repeat_every_days * 86400000).toISOString();
    await sb.from("posts").insert({ platform: data.platform, body: data.body, image_url: data.image_url, status: "scheduled", scheduled_at: next, repeat_every_days: data.repeat_every_days } as any);
  }
  return Response.json(data);
}

export async function DELETE(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const { id } = await req.json();
  const { error } = await db().from("posts").delete().eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
