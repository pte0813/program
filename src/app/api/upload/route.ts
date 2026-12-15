import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { isAdmin, unauthorized } from "@/lib/auth";
import { env } from "@/lib/env";

const BUCKET = "post-images";
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png" };

// POST multipart(file) -> { url }  Supabase Storage 공개 버킷에 업로드
export async function POST(req: Request) {
  if (!isAdmin(req)) return unauthorized();
  const f = (await req.formData().catch(() => null))?.get("file");
  if (!(f instanceof File)) return Response.json({ error: "file required" }, { status: 400 });
  const ext = TYPES[f.type];
  if (!ext) return Response.json({ error: "JPEG 또는 PNG만 올릴 수 있어요." }, { status: 400 });
  if (f.size > 4 * 1024 * 1024) return Response.json({ error: "이미지는 4MB 이하만 가능해요." }, { status: 413 });
  const path = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const { error } = await db().storage.from(BUCKET).upload(path, await f.arrayBuffer(), { contentType: f.type });
  if (error) return Response.json({ error: `업로드 실패: ${error.message}` }, { status: 500 });
  return Response.json({ url: `${env("NEXT_PUBLIC_SUPABASE_URL")}/storage/v1/object/public/${BUCKET}/${path}` });
}
