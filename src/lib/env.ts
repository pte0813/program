// 붙여넣기 과정에서 섞이기 쉬운 앞뒤 공백·줄바꿈·따옴표를 제거해 읽는다.
export function env(name: string): string {
  const v = (process.env[name] ?? "").trim().replace(/^["']+|["']+$/g, "").trim();
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}
