import { db } from "@/lib/db";
import { isCron, unauthorized } from "@/lib/auth";
import { publishPost } from "@/lib/publish";

export const maxDuration = 60;

// Supabase pg_cron + pg_net 이 5분마다 호출. 예약 시각이 지난 글을 발행한다.
export async function GET(req: Request) {
  if (!isCron(req)) return unauthorized();
  const sb = db();
  const stale = new Date(Date.now() - 15 * 60000).toISOString();
  await sb.from("posts").update({ status: "failed", error: "발행 도중 중단됨 — 실제 게시 여부를 확인한 뒤 수동 처리하세요." } as any)
    .eq("status", "publishing").lt("claimed_at", stale);

  const { data, error } = await sb.from("posts").select("id").eq("status", "scheduled")
    .lte("scheduled_at", new Date().toISOString()).order("scheduled_at").limit(3);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const results: { id: string; ok: boolean; error?: string }[] = [];
  for (const p of data ?? []) {
    const r = await publishPost(p.id, true);
    results.push({ id: p.id, ok: r.ok, ...(r.ok ? {} : { error: r.error }) });
  }
  return Response.json({ due: results.length, results });
}
