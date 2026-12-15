import { db } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/auth";

// GET: 발행된 글 + 수동 입력한 성과
export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const { data, error } = await db()
    .from("posts").select("id,platform,body,published_at,insights(views,likes,replies,reposts)")
    .eq("status", "published").order("published_at", { ascending: false }).limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ posts: data });
}

// PUT { post_id, views, likes, replies, reposts }: 성과 수동 기록
export async function PUT(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const b = await req.json();
  const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
  const { error } = await db().from("insights").upsert({
    post_id: b.post_id, views: n(b.views), likes: n(b.likes), replies: n(b.replies), reposts: n(b.reposts),
    updated_at: new Date().toISOString(),
  } as any);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
