import { env } from "./env";

export class GeminiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

const LIMIT: Record<string, string> = {
  threads: "Threads용: 500자 이내, 짧고 대화체, 해시태그는 0~2개",
  instagram: "Instagram 캡션용: 2200자 이내, 첫 줄에 훅, 줄바꿈으로 가독성, 끝에 해시태그 5~10개",
};

export async function generateDrafts(opts: { platform: string; topic: string; voice?: { description?: string; samples?: string[] } | null; reference?: string }): Promise<string[]> {
  const model = (process.env.GEMINI_MODEL ?? "").trim() || "gemini-3.5-flash-lite";
  const voice = opts.voice;
  const system = [
    "당신은 SNS 마케팅 카피라이터입니다. 한국어로 쓰고, 사실을 지어내지 마세요.",
    voice?.description ? `브랜드 말투: ${voice.description}` : "",
    voice?.samples?.length ? `말투 샘플:\n${voice.samples.slice(0, 5).map((s, i) => `(${i + 1}) ${s.slice(0, 600)}`).join("\n")}` : "",
    `${LIMIT[opts.platform] ?? ""}`,
    "서로 다른 접근의 초안 3개를 JSON 문자열 배열로만 답하세요.",
  ].filter(Boolean).join("\n\n");
  const user = [`주제/메모: ${opts.topic}`, opts.reference ? `참고 자료:\n${opts.reference}` : ""].filter(Boolean).join("\n\n");

  const generationConfig: Record<string, unknown> = {
    temperature: 0.9, maxOutputTokens: 4096,
    responseMimeType: "application/json", responseSchema: { type: "ARRAY", items: { type: "STRING" } },
  };
  if (/2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env("GEMINI_API_KEY") },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }], generationConfig }),
    signal: AbortSignal.timeout(45000),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = j?.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 429) throw new GeminiError(`Gemini 무료 등급 속도/일일 한도 초과(429). 잠시 후 다시 시도하세요. — ${m}`, 429);
    throw new GeminiError(`Gemini 오류(${res.status}, 모델 ${model}): ${m}`, res.status);
  }
  const cand = j?.candidates?.[0];
  const text: string = (cand?.content?.parts ?? []).map((p: any) => p.text ?? "").join("");
  if (!text) throw new GeminiError(`Gemini가 빈 응답을 반환했어요(${cand?.finishReason ?? j?.promptFeedback?.blockReason ?? "원인 불명"}).`, 502);
  let arr: unknown;
  try { arr = JSON.parse(text); } catch { arr = text.split(/\n-{3,}\n/); }
  const list = (Array.isArray(arr) ? arr : [String(arr)]).map((s) => String(s).trim()).filter(Boolean).slice(0, 3);
  if (!list.length) throw new GeminiError("초안을 해석하지 못했어요.", 502);
  return list;
}
