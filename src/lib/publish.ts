import { db } from "./db";
import { connections, MISSING, publishToInstagram, publishToThreads } from "./meta";

export type PublishResult =
  | { ok: true; external_id: string }
  | { ok: false; code: "not_found" | "not_connected" | "invalid" | "busy" | "failed"; error: string };

const LIMITS: Record<string, number> = { threads: 500, instagram: 2200 };

function preflight(p: any): { code: "not_connected" | "invalid"; error: string } | null {
  if (!connections()[p.platform as "threads" | "instagram"]) return { code: "not_connected", error: MISSING[p.platform] ?? "연결 필요" };
  if (!p.body?.trim()) return { code: "invalid", error: "본문이 비어 있어요." };
  if (p.body.length > LIMITS[p.platform]) return { code: "invalid", error: `글자 수 초과(${p.body.length}/${LIMITS[p.platform]})` };
  if (p.platform === "instagram" && !p.image_url) return { code: "invalid", error: "Instagram은 이미지가 필요해요." };
  return null;
}

export async function scheduleNext(p: any) {
  if (!p.repeat_every_days || !p.scheduled_at) return;
  const next = new Date(new Date(p.scheduled_at).getTime() + p.repeat_every_days * 86400000).toISOString();
  await db().from("posts").insert({ platform: p.platform, body: p.body, image_url: p.image_url, status: "scheduled", scheduled_at: next, repeat_every_days: p.repeat_every_days } as any);
}

// recordPreflight=true(크론): 연결/검증 실패도 failed 로 기록해 캘린더에 사유를 남긴다.
export async function publishPost(id: string, recordPreflight = false): Promise<PublishResult> {
  const sb = db();
  const { data: post, error } = await sb.from("posts").select("*").eq("id", id).maybeSingle<any>();
  if (error) return { ok: false, code: "failed", error: error.message };
  if (!post) return { ok: false, code: "not_found", error: "글을 찾을 수 없어요." };
  if (post.status === "published" || post.status === "publishing") return { ok: false, code: "busy", error: "이미 발행됐거나 발행 중이에요." };

  const pre = preflight(post);
  if (pre) {
    if (recordPreflight) await sb.from("posts").update({ status: "failed", error: pre.error } as any).eq("id", id);
    return { ok: false, ...pre };
  }
  const { data: claimed } = await sb.from("posts")
    .update({ status: "publishing", claimed_at: new Date().toISOString(), error: null } as any)
    .eq("id", id).in("status", ["draft", "scheduled", "failed"]).select().maybeSingle<any>();
  if (!claimed) return { ok: false, code: "busy", error: "다른 요청이 이미 처리 중이에요." };

  try {
    const ext = post.platform === "threads"
      ? await publishToThreads(post.body, post.image_url)
      : await publishToInstagram(post.body, post.image_url);
    await sb.from("posts").update({ status: "published", published_at: new Date().toISOString(), external_id: ext, error: null } as any).eq("id", id);
    await scheduleNext(post);
    return { ok: true, external_id: ext };
  } catch (e: any) {
    const msg = String(e?.message ?? e).slice(0, 500);
    await sb.from("posts").update({ status: "failed", error: msg } as any).eq("id", id);
    return { ok: false, code: "failed", error: msg };
  }
}
