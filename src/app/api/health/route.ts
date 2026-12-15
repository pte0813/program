import { db } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/auth";

// 관리자 전용 진단: 키 값은 노출하지 않고 형태(접두사 종류, 길이)와 DB 연결만 확인
export async function GET(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const raw = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const kind = raw.trim().startsWith("sb_secret_") ? "sb_secret"
    : raw.trim().startsWith("sb_publishable_") ? "sb_publishable(잘못된 키)"
    : raw.trim().startsWith("eyJ") ? "legacy_jwt" : raw ? "unknown" : "missing";
  const keyInfo = { kind, length: raw.length, hasWhitespaceOrQuote: /[\s"']/.test(raw) };
  const { error } = await db().from("posts").select("id", { count: "exact", head: true });
  return Response.json({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ? "set" : "missing",
    keyInfo,
    db: error ? { ok: false, error: error.message } : { ok: true },
  });
}
