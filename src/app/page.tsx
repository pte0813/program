"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

type Post = { id: string; platform: string; body: string; status: string; scheduled_at: string | null; image_url: string | null; error: string | null; repeat_every_days: number | null; published_at: string | null };
type Api = (p: string, m?: string, b?: unknown) => Promise<any>;
type Conn = { threads: boolean; instagram: boolean; gemini: boolean };
const TABS = ["작성", "캘린더", "소스", "말투 메모", "성과"] as const;

const box: React.CSSProperties = { background: "#fff", border: "1px solid #e5e5e5", borderRadius: 8, padding: 12, marginBottom: 12 };
const row: React.CSSProperties = { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 };
const field: React.CSSProperties = { padding: 8, fontSize: 16, flex: "1 1 160px", minWidth: 0 };

export default function Home() {
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("작성");
  const [msg, setMsg] = useState("");
  const [conn, setConn] = useState<Conn>({ threads: false, instagram: false, gemini: false });

  useEffect(() => { try { setToken(localStorage.getItem("admin") ?? ""); } catch {} }, []);
  const api = useCallback<Api>(async (path, method = "GET", body) => {
    const r = await fetch(path, { method, headers: { "x-admin-token": token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(j.error ?? `오류 (${r.status})`); throw new Error(j.error); }
    setMsg(""); return j;
  }, [token]);

  useEffect(() => { if (token) fetch("/api/publish", { headers: { "x-admin-token": token } }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setConn(j)).catch(() => {}); }, [token]);

  return (
    <main style={{ maxWidth: 860, margin: "0 auto", padding: 16 }}>
      <h1 style={{ marginTop: 0 }}>Posteady Lite</h1>
      <input type="password" placeholder="ADMIN_TOKEN" value={token} style={{ ...field, width: "100%", boxSizing: "border-box" }}
        onChange={(e) => { setToken(e.target.value); try { localStorage.setItem("admin", e.target.value); } catch {} }} />
      <nav style={{ margin: "12px 0", display: "flex", gap: 8, flexWrap: "wrap" }}>
        {TABS.map((t) => <button key={t} onClick={() => setTab(t)} style={{ padding: "8px 12px", fontSize: 15, fontWeight: t === tab ? 700 : 400 }}>{t}</button>)}
      </nav>
      <p style={{ fontSize: 13, margin: "0 0 8px" }}>
        {([["Threads", conn.threads], ["Instagram", conn.instagram], ["Gemini", conn.gemini]] as const).map(([n, ok]) =>
          <span key={n} style={{ marginRight: 12, color: ok ? "green" : "crimson" }}>{n}: {ok ? "연결됨" : "연결 필요"}</span>)}
      </p>
      {msg && <p style={{ color: "crimson" }}>{msg}</p>}
      {tab === "작성" && <Compose api={api} conn={conn} />}
      {tab === "캘린더" && <Calendar api={api} conn={conn} />}
      {tab === "소스" && <Sources api={api} />}
      {tab === "말투 메모" && <Voice api={api} />}
      {tab === "성과" && <Insights api={api} />}
    </main>
  );
}

function Compose({ api, conn }: { api: Api; conn: Conn }) {
  const [platform, setPlatform] = useState("threads"), [text, setText] = useState(""), [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false), [ai, setAi] = useState(false), [cands, setCands] = useState<string[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const load = useCallback(() => api("/api/drafts").then(setPosts).catch(() => {}), [api]);
  useEffect(() => { load(); }, [load]);
  const drafts = posts.filter((p) => p.status === "draft");
  return (<>
    <div style={box}>
      <select value={platform} onChange={(e) => setPlatform(e.target.value)} style={{ padding: 8, fontSize: 16 }}><option>threads</option><option>instagram</option></select>
      <textarea style={{ ...field, width: "100%", boxSizing: "border-box", minHeight: 90, marginTop: 8 }} placeholder="글 내용 (또는 주제 메모)" value={text} onChange={(e) => setText(e.target.value)} />
      <div style={row}>
        <input style={field} placeholder="참고 링크 URL (선택)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button disabled={ai || (!text && !url)} style={{ padding: "8px 14px", fontSize: 16 }}
          onClick={async () => { setAi(true); setCands([]); try { const r = await api("/api/ai/draft", "POST", { platform, topic: text, url: url || undefined }); setCands(r.drafts ?? []); } catch {} finally { setAi(false); } }}>{ai ? "생성 중…" : "AI 초안 생성"}</button>
        <button disabled={busy || (!text && !url)} style={{ padding: "8px 14px", fontSize: 16 }}
          onClick={async () => { setBusy(true); try { await api("/api/drafts", "POST", { platform, topic: text, body: url ? undefined : text, url: url || undefined }); setText(""); setUrl(""); await load(); } finally { setBusy(false); } }}>초안 저장</button>
      </div>
      {!conn.gemini && <small style={{ color: "crimson" }}>AI 생성: 연결 필요 (GEMINI_API_KEY)</small>}
    </div>
    {cands.map((c, i) => <div key={i} style={{ ...box, background: "#f4f8ff" }}>
      <b>AI 후보 {i + 1}</b> <small style={{ color: "#666" }}>{c.length}자</small>
      <p style={{ whiteSpace: "pre-wrap" }}>{c}</p>
      <div style={row}>
        <button style={{ padding: "8px 14px", fontSize: 15 }} onClick={async () => { await api("/api/drafts", "POST", { platform, body: c }).catch(() => {}); setCands(cands.filter((_, k) => k !== i)); load(); }}>초안으로 저장</button>
        <button style={{ padding: "8px 14px", fontSize: 15 }} onClick={() => { setText(c); setUrl(""); }}>입력창에 넣기</button>
      </div>
    </div>)}
    {drafts.length === 0 && <p style={{ color: "#666" }}>저장된 초안이 없어요.</p>}
    {drafts.map((p) => <DraftCard key={p.id} p={p} api={api} reload={load} conn={conn} />)}
  </>);
}

const btn: React.CSSProperties = { padding: "8px 14px", fontSize: 15 };

function DraftCard({ p, api, reload, conn }: { p: Post; api: Api; reload: () => void; conn: Conn }) {
  const [body, setBody] = useState(p.body), [at, setAt] = useState(""), [img, setImg] = useState(p.image_url ?? ""), [rep, setRep] = useState("");
  const [busy, setBusy] = useState(false);
  const limit = p.platform === "threads" ? 500 : 2200;
  const connected = p.platform === "threads" ? conn.threads : conn.instagram;
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } catch {} finally { setBusy(false); reload(); } };
  const upload = (f: File) => run(async () => {
    const fd = new FormData(); fd.append("file", f);
    const tok = (() => { try { return localStorage.getItem("admin") ?? ""; } catch { return ""; } })();
    const r = await fetch("/api/upload", { method: "POST", headers: { "x-admin-token": tok }, body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? "업로드 실패");
    setImg(j.url);
  });
  const save = () => api("/api/drafts", "PATCH", { id: p.id, body, image_url: img || null, repeat_every_days: rep ? Number(rep) : null });
  return (<div style={box}>
    <b>{p.platform}</b> <small style={{ color: body.length > limit ? "crimson" : "#666" }}>{body.length}/{limit}자</small>
    {!connected && <small style={{ color: "crimson" }}> · 연결 필요</small>}
    {p.error && <div style={{ color: "crimson", fontSize: 13 }}>이전 오류: {p.error}</div>}
    <textarea style={{ ...field, width: "100%", boxSizing: "border-box", minHeight: 110, marginTop: 8 }} value={body} onChange={(e) => setBody(e.target.value)} />
    <div style={row}>
      <input type="datetime-local" style={field} value={at} onChange={(e) => setAt(e.target.value)} />
      <input style={{ ...field, flex: "0 1 90px" }} placeholder="반복(일)" inputMode="numeric" value={rep} onChange={(e) => setRep(e.target.value)} />
    </div>
    <div style={row}>
      <input style={field} placeholder={p.platform === "instagram" ? "이미지 URL (필수)" : "이미지 URL (선택)"} value={img} onChange={(e) => setImg(e.target.value)} />
      <label style={{ ...btn, border: "1px solid #999", borderRadius: 4, cursor: "pointer" }}>이미지 업로드
        <input type="file" accept="image/jpeg,image/png" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      </label>
    </div>
    {img && <img src={img} alt="" style={{ maxWidth: 160, maxHeight: 160, marginTop: 8, borderRadius: 6 }} />}
    <div style={row}>
      <button disabled={busy} style={btn} onClick={() => run(save)}>저장</button>
      <button disabled={busy || !at} style={btn} onClick={() => run(async () => { await save(); await api("/api/drafts", "PATCH", { id: p.id, scheduled_at: new Date(at).toISOString() }); })}>예약 발행</button>
      <button disabled={busy} style={btn} onClick={() => { if (confirm("지금 바로 발행할까요?")) run(async () => { await save(); await api("/api/publish", "POST", { id: p.id }); }); }}>지금 발행</button>
      <button disabled={busy} style={btn} onClick={() => { if (confirm("삭제할까요?")) run(() => api("/api/drafts", "DELETE", { id: p.id })); }}>삭제</button>
    </div>
  </div>);
}

const STATUS: Record<string, [string, string]> = { scheduled: ["예약됨", "#555"], publishing: ["발행 중", "#b60"], failed: ["실패", "crimson"], published: ["발행 완료", "green"] };

function Calendar({ api, conn }: { api: Api; conn: Conn }) {
  const [posts, setPosts] = useState<Post[]>([]), [busy, setBusy] = useState("");
  const load = useCallback(() => api("/api/drafts").then(setPosts).catch(() => {}), [api]);
  useEffect(() => { load(); }, [load]);
  const upcoming = posts.filter((p) => ["scheduled", "publishing", "failed"].includes(p.status)).sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
  const done = posts.filter((p) => p.status === "published").sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? "")).slice(0, 10);
  const act = async (id: string, fn: () => Promise<unknown>) => { setBusy(id); try { await fn(); } catch {} finally { setBusy(""); load(); } };
  const card = (p: Post) => {
    const [label, color] = STATUS[p.status] ?? [p.status, "#555"];
    const due = p.status === "scheduled" && p.scheduled_at ? new Date(p.scheduled_at).getTime() <= Date.now() : false;
    const connected = p.platform === "threads" ? conn.threads : conn.instagram;
    return (<div key={p.id} style={{ ...box, borderColor: p.status === "failed" ? "crimson" : "#e5e5e5" }}>
      <b style={{ color }}>{label}</b> · {p.platform} · {(p.published_at ?? p.scheduled_at) ? new Date((p.published_at ?? p.scheduled_at)!).toLocaleString("ko-KR") : "-"}
      {p.repeat_every_days ? ` · ${p.repeat_every_days}일 반복` : ""}
      {due && <b style={{ color: "#b60" }}> · 곧 자동 발행(최대 5분)</b>}
      {p.status !== "published" && !connected && <b style={{ color: "crimson" }}> · 연결 필요</b>}
      {p.error && <div style={{ color: "crimson", fontSize: 13, marginTop: 4 }}>사유: {p.error}</div>}
      <p style={{ whiteSpace: "pre-wrap" }}>{p.body}</p>
      {p.image_url && <img src={p.image_url} alt="" style={{ maxWidth: 120, maxHeight: 120, borderRadius: 6 }} />}
      {p.status !== "published" && p.status !== "publishing" && <div style={row}>
        <button disabled={busy === p.id} style={btn} onClick={() => act(p.id, () => api("/api/publish", "POST", { id: p.id }))}>{p.status === "failed" ? "다시 발행" : "지금 발행"}</button>
        <button style={btn} onClick={() => { try { navigator.clipboard.writeText(p.body); } catch {} }}>복사</button>
        <button disabled={busy === p.id} style={btn} onClick={() => act(p.id, () => api("/api/drafts", "PATCH", { id: p.id, status: "published" }))}>수동 발행 표시</button>
        <button disabled={busy === p.id} style={btn} onClick={() => act(p.id, () => api("/api/drafts", "PATCH", { id: p.id, status: "draft", scheduled_at: null }))}>초안으로</button>
      </div>}
    </div>);
  };
  return (<>
    <p style={{ color: "#666", marginTop: 0 }}>예약된 글은 시각이 지나면 최대 5분 안에 자동 발행돼요. 실패하면 사유가 표시되고 <b>다시 발행</b>할 수 있어요.</p>
    {upcoming.length === 0 && <p style={{ color: "#666" }}>예약/실패한 글이 없어요.</p>}
    {upcoming.map(card)}
    {done.length > 0 && <h3>최근 발행</h3>}
    {done.map(card)}
  </>);
}

function Sources({ api }: { api: Api }) {
  const [d, setD] = useState<any>({ sources: [], ideas: [] }), [url, setUrl] = useState("");
  const load = useCallback(() => api("/api/sources").then(setD).catch(() => {}), [api]);
  useEffect(() => { load(); }, [load]);
  return (<>
    <div style={box}>
      <div style={row}>
        <input style={field} placeholder="RSS 주소" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button style={{ padding: "8px 14px", fontSize: 15 }} onClick={async () => { await api("/api/sources", "POST", { url }); setUrl(""); load(); }}>추가</button>
      </div>
      {d.sources.map((s: any) => <div key={s.id} style={{ ...row, justifyContent: "space-between" }}><span style={{ wordBreak: "break-all" }}>{s.url}</span><button onClick={async () => { await api("/api/sources", "DELETE", { id: s.id }); load(); }}>삭제</button></div>)}
      <small style={{ color: "#666" }}>소스는 매일 한 번 자동 수집돼요.</small>
    </div>
    <h3>수집된 아이디어</h3>
    {d.ideas.length === 0 && <p style={{ color: "#666" }}>아직 수집된 아이디어가 없어요.</p>}
    {d.ideas.map((i: any) => <div key={i.id} style={box}><a href={i.link} target="_blank" rel="noreferrer">{i.title}</a>
      <div style={row}>{["threads", "instagram"].map((pf) => <button key={pf} style={{ padding: "6px 12px", fontSize: 14 }} onClick={async () => { await api("/api/drafts", "POST", { platform: pf, idea_id: i.id }); load(); }}>{pf} 초안</button>)}</div></div>)}
  </>);
}

function Voice({ api }: { api: Api }) {
  const [desc, setDesc] = useState(""), [samples, setSamples] = useState(""), [saved, setSaved] = useState(false);
  useEffect(() => { api("/api/voice").then((v) => { setDesc(v.description); setSamples((v.samples ?? []).join("\n---\n")); }).catch(() => {}); }, [api]);
  return (<div style={box}>
    <p style={{ marginTop: 0, color: "#666" }}>글을 쓸 때 참고할 브랜드 말투 메모예요. AI에는 연결되어 있지 않아요.</p>
    <textarea style={{ ...field, width: "100%", boxSizing: "border-box" }} rows={3} placeholder="브랜드/말투 설명" value={desc} onChange={(e) => setDesc(e.target.value)} />
    <textarea style={{ ...field, width: "100%", boxSizing: "border-box", marginTop: 8 }} rows={10} placeholder="내가 쓴 글 샘플 (--- 로 구분)" value={samples} onChange={(e) => setSamples(e.target.value)} />
    <div style={row}>
      <button style={{ padding: "8px 14px", fontSize: 15 }} onClick={async () => { await api("/api/voice", "PUT", { description: desc, samples: samples.split(/\n---\n/).map((s) => s.trim()).filter(Boolean) }); setSaved(true); setTimeout(() => setSaved(false), 1500); }}>저장</button>
      {saved && <span>저장됨</span>}
    </div>
  </div>);
}

function Insights({ api }: { api: Api }) {
  const [posts, setPosts] = useState<any[]>([]);
  const load = useCallback(() => api("/api/insights").then((d) => setPosts(d.posts)).catch(() => {}), [api]);
  useEffect(() => { load(); }, [load]);
  const m = (p: any) => (Array.isArray(p.insights) ? p.insights[0] : p.insights) ?? {};
  const total = useMemo(() => posts.reduce((a, p) => ({ views: a.views + (m(p).views ?? 0), likes: a.likes + (m(p).likes ?? 0), replies: a.replies + (m(p).replies ?? 0), reposts: a.reposts + (m(p).reposts ?? 0) }), { views: 0, likes: 0, replies: 0, reposts: 0 }), [posts]);
  const top = useMemo(() => [...posts].sort((a, b) => (m(b).views ?? 0) - (m(a).views ?? 0)).slice(0, 3), [posts]);
  return (<>
    <div style={box}>
      <b>요약</b> · 발행 {posts.length}건 · 조회 {total.views} · 좋아요 {total.likes} · 댓글 {total.replies} · 리포스트 {total.reposts}
      {top.length > 0 && <><div style={{ marginTop: 8 }}><b>조회수 상위</b></div>{top.map((p) => <div key={p.id} style={{ color: "#444" }}>· {m(p).views ?? 0}회 — {p.body.slice(0, 40)}</div>)}</>}
    </div>
    <p style={{ color: "#666" }}>플랫폼에서 확인한 숫자를 직접 입력하세요.</p>
    {posts.map((p) => <InsightRow key={p.id} p={p} m={m(p)} api={api} reload={load} />)}
  </>);
}

function InsightRow({ p, m, api, reload }: { p: any; m: any; api: Api; reload: () => void }) {
  const [v, setV] = useState({ views: m.views ?? 0, likes: m.likes ?? 0, replies: m.replies ?? 0, reposts: m.reposts ?? 0 });
  const label: Record<string, string> = { views: "조회", likes: "좋아요", replies: "댓글", reposts: "리포스트" };
  return (<div style={box}>
    <b>{p.platform}</b> · {p.published_at ? new Date(p.published_at).toLocaleDateString("ko-KR") : ""}
    <p style={{ margin: "6px 0" }}>{p.body.slice(0, 100)}</p>
    <div style={row}>
      {(Object.keys(label) as (keyof typeof v)[]).map((k) => (
        <label key={k} style={{ flex: "1 1 70px", fontSize: 13 }}>{label[k]}
          <input type="number" min={0} inputMode="numeric" style={{ ...field, width: "100%", boxSizing: "border-box" }} value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} />
        </label>))}
      <button style={{ padding: "8px 14px", fontSize: 15 }} onClick={async () => { await api("/api/insights", "PUT", { post_id: p.id, ...v }); reload(); }}>저장</button>
    </div>
  </div>);
}
