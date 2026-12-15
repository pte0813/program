import { isAdmin, unauthorized } from "@/lib/auth";
import { connections } from "@/lib/meta";
import { publishPost } from "@/lib/publish";

export const maxDuration = 60;

// GET: 연결 상태
export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  return Response.json({ ...connections(), gemini: !!(process.env.GEMINI_API_KEY ?? "").trim() });
}

// POST { id }: 지금 발행
export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const { id } = await req.json().catch(() => ({}));
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  const r = await publishPost(String(id));
  if (r.ok) return Response.json(r);
  const status = r.code === "not_connected" ? 409 : r.code === "invalid" ? 400 : r.code === "not_found" ? 404 : r.code === "busy" ? 409 : 502;
  return Response.json(r, { status });
}
