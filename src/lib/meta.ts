// Threads API / Instagram Graph API 호출. 토큰은 환경변수에서만 읽는다.
const val = (n: string) => (process.env[n] ?? "").trim().replace(/^["']+|["']+$/g, "").trim();

export const connections = () => ({
  threads: !!(val("THREADS_ACCESS_TOKEN") && val("THREADS_USER_ID")),
  instagram: !!(val("IG_ACCESS_TOKEN") && val("IG_USER_ID")),
});
export const MISSING: Record<string, string> = {
  threads: "연결 필요: THREADS_ACCESS_TOKEN, THREADS_USER_ID 환경변수를 등록하세요.",
  instagram: "연결 필요: IG_ACCESS_TOKEN, IG_USER_ID 환경변수를 등록하세요.",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call(url: string, token: string, method: "GET" | "POST", params: Record<string, string>) {
  const u = new URL(url);
  let body: URLSearchParams | undefined;
  if (method === "GET") for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  else body = new URLSearchParams(params);
  const res = await fetch(u, {
    method, body,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    signal: AbortSignal.timeout(25000),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${j.error?.message ?? `HTTP ${res.status}`}${j.error?.code ? ` (code ${j.error.code})` : ""}`);
  return j;
}

async function waitFinished(url: string, token: string, field: string) {
  for (let i = 0; i < 8; i++) {
    const j = await call(url, token, "GET", { fields: `${field},error_message` });
    const s = j[field];
    if (s === "FINISHED" || s === "PUBLISHED") return;
    if (s === "ERROR" || s === "EXPIRED") throw new Error(`미디어 처리 실패: ${j.error_message ?? s}`);
    await sleep(3000);
  }
  throw new Error("미디어 처리 시간 초과");
}

export async function publishToThreads(text: string, imageUrl?: string | null): Promise<string> {
  const token = val("THREADS_ACCESS_TOKEN"), uid = val("THREADS_USER_ID");
  const base = "https://graph.threads.net/v1.0";
  const c = await call(`${base}/${uid}/threads`, token, "POST",
    imageUrl ? { media_type: "IMAGE", image_url: imageUrl, text } : { media_type: "TEXT", text });
  await waitFinished(`${base}/${c.id}`, token, "status");
  const p = await call(`${base}/${uid}/threads_publish`, token, "POST", { creation_id: c.id });
  return String(p.id);
}

export async function publishToInstagram(caption: string, imageUrl: string): Promise<string> {
  const token = val("IG_ACCESS_TOKEN"), uid = val("IG_USER_ID");
  // Instagram 로그인 토큰(IG...)은 graph.instagram.com, Facebook 로그인 토큰은 graph.facebook.com
  const base = token.startsWith("IG") ? "https://graph.instagram.com/v21.0" : "https://graph.facebook.com/v21.0";
  const c = await call(`${base}/${uid}/media`, token, "POST", { image_url: imageUrl, caption });
  await waitFinished(`${base}/${c.id}`, token, "status_code");
  const p = await call(`${base}/${uid}/media_publish`, token, "POST", { creation_id: c.id });
  return String(p.id);
}
