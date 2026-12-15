import { db } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/auth";
import { generateDrafts, GeminiError } from "@/lib/gemini";
import { readArticle } from "@/lib/rss";

export const maxDuration = 60;

// POST { platform, topic, url? } -> { drafts: string[] }  (저장은 하지 않음)
export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const b = await req.json().catch(() => ({}));
  if (!["threads", "instagram"].includes(b.platform)) return Response.json({ error: "platform must be threads|instagram" }, { status: 400 });
  const topic = String(b.topic ?? "").trim();
  if (!topic && !b.url) return Response.json({ error: "주제/메모 또는 링크를 입력하세요." }, { status: 400 });
  if (!(process.env.GEMINI_API_KEY ?? "").trim()) return Response.json({ error: "연결 필요: GEMINI_API_KEY 환경변수를 등록하세요." }, { status: 503 });
  try {
    const { data: voice } = await db().from("brand_voice").select("description,samples").limit(1).maybeSingle<any>();
    let reference = "";
    if (b.url) { try { reference = await readArticle(String(b.url)); } catch { return Response.json({ error: "링크를 불러오지 못했어요." }, { status: 400 }); } }
    const drafts = await generateDrafts({ platform: b.platform, topic: topic || "(링크 내용을 바탕으로)", voice, reference });
    return Response.json({ drafts });
  } catch (e: any) {
    const status = e instanceof GeminiError ? e.status : 500;
    return Response.json({ error: e?.message ?? "AI 생성 실패" }, { status: status === 429 ? 429 : status >= 400 && status < 600 ? status : 500 });
  }
}
