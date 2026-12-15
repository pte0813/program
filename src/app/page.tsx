"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type Post = { id: string; platform: string; body: string; status: string; scheduled_at: string | null; image_url: string | null; error: string | null; repeat_every_days: number | null; published_at: string | null };
type Api = (p: string, m?: string, b?: unknown) => Promise<any>;
type Conn = { threads: boolean; instagram: boolean; gemini: boolean };
type Ctx = { api: Api; conn: Conn; notify: (t: string) => void };
const App = createContext<Ctx>(null as unknown as Ctx);
const useApp = () => useContext(App);

const TABS = [
  { id: "작성", icon: "write" }, { id: "캘린더", icon: "cal" }, { id: "소스", icon: "rss" },
  { id: "말투 메모", icon: "voice" }, { id: "성과", icon: "chart" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const P: Record<string, string> = {
  write: "M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z",
  cal: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z",
  rss: "M4 11a9 9 0 019 9M4 4a16 16 0 0116 16M5 19h.01",
  voice: "M12 2a3 3 0 00-3 3v6a3 3 0 006 0V5a3 3 0 00-3-3zM19 10v1a7 7 0 01-14 0v-1M12 18v4",
  chart: "M3 3v18h18M7 15l4-4 3 3 5-6",
  spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
  clock: "M12 6v6l4 2M12 22a10 10 0 100-20 10 10 0 000 20z",
  trash: "M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6",
  copy: "M9 9h11v11H9zM5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1",
  img: "M3 5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2zM8.5 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM21 15l-5-5L5 21",
  check: "M20 6L9 17l-5-5",
  alert: "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
  sun: "M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  moon: "M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z",
  redo: "M23 4v6h-6M20.5 15a9 9 0 11-2.1-9.4L23 10",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  plus: "M12 5v14M5 12h14", x: "M18 6L6 18M6 6l12 12", inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.5 5.1L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.5-6.9A2 2 0 0016.8 4H7.2a2 2 0 00-1.7 1.1z",
};
const Icon = ({ n }: { n: string }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>;

const Empty = ({ icon = "inbox", title, desc }: { icon?: string; title: string; desc?: string }) =>
  <div className="empty"><Icon n={icon} /><b>{title}</b>{desc && <span className="small">{desc}</span>}</div>;
const Loading = () => <div className="stack"><div className="skeleton" /><div className="skeleton" /></div>;
const Seg = ({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) =>
  <div className="seg" role="tablist">{options.map(([v, l]) => <button key={v} role="tab" aria-selected={v === value} className={v === value ? "on" : ""} onClick={() => onChange(v)}>{l}</button>)}</div>;
const PLAT: Record<string, string> = { threads: "Threads", instagram: "Instagram" };
const fmt = (s?: string | null) => s ? new Date(s).toLocaleString("ko-KR", { month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }) : "-";

export default function Home() {
  const [token, setToken] = useState(""), [ready, setReady] = useState(false), [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<Tab>("작성");
  const [msg, setMsg] = useState(""), [toast, setToast] = useState(""), [loginErr, setLoginErr] = useState("");
  const [conn, setConn] = useState<Conn>({ threads: false, instagram: false, gemini: false });
  const [theme, setTheme] = useState<"auto" | "light" | "dark">("auto");

  useEffect(() => {
    try { const t = localStorage.getItem("admin") ?? ""; setToken(t); setAuthed(!!t); const th = localStorage.getItem("theme"); if (th === "light" || th === "dark") setTheme(th); } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    const el = document.documentElement;
    if (theme === "auto") el.removeAttribute("data-theme"); else el.setAttribute("data-theme", theme);
    try { theme === "auto" ? localStorage.removeItem("theme") : localStorage.setItem("theme", theme); } catch {}
  }, [theme]);
  const notify = useCallback((t: string) => { setToast(t); setTimeout(() => setToast(""), 2400); }, []);

  const api = useCallback<Api>(async (path, method = "GET", body) => {
    let r: Response;
    try { r = await fetch(path, { method, headers: { "x-admin-token": token, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); }
    catch { setMsg("서버에 연결하지 못했어요. 인터넷 연결을 확인하고 잠시 후 다시 시도해 주세요."); throw new Error("network"); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { setAuthed(false); setLoginErr("로그인이 만료됐거나 토큰이 맞지 않아요. 다시 입력해 주세요."); throw new Error("401"); }
    if (!r.ok) { setMsg(j.error ?? `문제가 생겼어요 (${r.status}). 잠시 후 다시 시도해 주세요.`); throw new Error(j.error); }
    setMsg(""); return j;
  }, [token]);

  useEffect(() => { if (authed && token) fetch("/api/publish", { headers: { "x-admin-token": token } }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setConn(j)).catch(() => {}); }, [authed, token]);

  async function login(t: string) {
    setLoginErr("");
    try {
      const r = await fetch("/api/publish", { headers: { "x-admin-token": t } });
      if (r.status === 401) return setLoginErr("토큰이 맞지 않아요. 다시 확인해 주세요.");
      if (!r.ok) return setLoginErr("서버 응답에 문제가 있어요. 잠시 후 다시 시도해 주세요.");
      try { localStorage.setItem("admin", t); } catch {}
      setToken(t); setConn(await r.json()); setAuthed(true); setMsg("");
    } catch { setLoginErr("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요."); }
  }
  const logout = () => { try { localStorage.removeItem("admin"); } catch {} setToken(""); setAuthed(false); };
  const ctx = useMemo(() => ({ api, conn, notify }), [api, conn, notify]);

  return (
    <App.Provider value={ctx}>
      <header className="header"><div className="header-in">
        <div className="brand"><span className="logo"><Icon n="spark" /></span>Posteady Lite</div>
        <div className="spacer" />
        {authed && <div className="badges">
          {([["Threads", conn.threads], ["Instagram", conn.instagram], ["Gemini", conn.gemini]] as const).map(([n, ok]) =>
            <span key={n} className={`badge ${ok ? "ok" : "off"}`}><i />{n} · {ok ? "연결됨" : "연결 필요"}</span>)}
        </div>}
        <button className="btn ghost icon" aria-label="테마 전환" title="테마 전환" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}><Icon n={theme === "dark" ? "sun" : "moon"} /></button>
        {authed && <button className="btn ghost icon" aria-label="로그아웃" title="로그아웃" onClick={logout}><Icon n="logout" /></button>}
      </div></header>

      {!ready ? null : !authed ? <Login onLogin={login} err={loginErr} initial={token} /> : (
        <div className="body">
          <nav className="nav" aria-label="메뉴">
            {TABS.map((t) => <button key={t.id} className={t.id === tab ? "on" : ""} onClick={() => setTab(t.id)}><Icon n={t.icon} />{t.id}</button>)}
          </nav>
          <main className="content">
            {msg && <div className="alert err" role="alert"><Icon n="alert" /><div className="grow">{msg}</div><button className="btn ghost sm icon" aria-label="닫기" onClick={() => setMsg("")}><Icon n="x" /></button></div>}
            {tab === "작성" && <Compose />}
            {tab === "캘린더" && <Calendar />}
            {tab === "소스" && <Sources />}
            {tab === "말투 메모" && <Voice />}
            {tab === "성과" && <Insights />}
          </main>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </App.Provider>
  );
}

function Login({ onLogin, err, initial }: { onLogin: (t: string) => void; err: string; initial: string }) {
  const [v, setV] = useState(initial), [busy, setBusy] = useState(false);
  return (<div className="login"><form className="card stack" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onLogin(v.trim()); setBusy(false); }}>
    <div><h2>로그인</h2><p className="muted small" style={{ margin: "4px 0 0" }}>관리자 토큰(ADMIN_TOKEN)을 한 번만 입력하면 이 기기에서는 기억돼요.</p></div>
    <div><label className="label" htmlFor="tok">ADMIN_TOKEN</label><input id="tok" className="input" type="password" autoComplete="current-password" value={v} onChange={(e) => setV(e.target.value)} placeholder="토큰을 붙여 넣어 주세요" /></div>
    {err && <div className="alert err" role="alert"><Icon n="alert" /><div className="grow">{err}</div></div>}
    <button className="btn primary" disabled={!v.trim() || busy}>{busy ? "확인 중…" : "시작하기"}</button>
  </form></div>);
}

function Compose() {
  const { api, conn, notify } = useApp();
  const [platform, setPlatform] = useState("threads"), [text, setText] = useState(""), [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false), [ai, setAi] = useState(false), [cands, setCands] = useState<string[]>([]);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const load = useCallback(() => api("/api/drafts").then(setPosts).catch(() => setPosts((p) => p ?? [])), [api]);
  useEffect(() => { load(); }, [load]);
  const drafts = (posts ?? []).filter((p) => p.status === "draft");
  const limit = platform === "threads" ? 500 : 2200;
  return (<>
    <section className="card stack">
      <div className="card-h"><h2>새 글 쓰기</h2><div className="spacer" /><Seg value={platform} onChange={setPlatform} options={[["threads", "Threads"], ["instagram", "Instagram"]]} /></div>
      <div>
        <textarea className="textarea" placeholder="글 내용이나 주제 메모를 적어 주세요. AI에게 맡기려면 주제만 적어도 돼요." value={text} onChange={(e) => setText(e.target.value)} aria-label="글 내용" />
        <div className="row" style={{ justifyContent: "space-between", marginTop: 4 }}>
          <span className="hint">{PLAT[platform]} 권장 {limit}자 이내</span><span className={`count ${text.length > limit ? "over" : ""}`}>{text.length}/{limit}</span>
        </div>
      </div>
      <div><label className="label" htmlFor="ref">참고 링크 (선택)</label><input id="ref" className="input" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} /></div>
      {!conn.gemini && <div className="alert warn"><Icon n="alert" /><div className="grow">AI 초안은 <b>연결 필요</b> 상태예요. GEMINI_API_KEY를 등록하면 사용할 수 있어요.</div></div>}
      <div className="row">
        <button className="btn primary" disabled={busy || (!text && !url)} onClick={async () => { setBusy(true); try { await api("/api/drafts", "POST", { platform, topic: text, body: url ? undefined : text, url: url || undefined }); setText(""); setUrl(""); notify("초안으로 저장했어요"); await load(); } catch {} finally { setBusy(false); } }}><Icon n="check" />초안 저장</button>
        <button className="btn" disabled={ai || (!text && !url)} onClick={async () => { setAi(true); setCands([]); try { const r = await api("/api/ai/draft", "POST", { platform, topic: text, url: url || undefined }); setCands(r.drafts ?? []); } catch {} finally { setAi(false); } }}><Icon n="spark" />{ai ? "AI가 쓰는 중…" : "AI 초안 생성"}</button>
      </div>
    </section>

    {cands.length > 0 && <section className="stack">
      <h3>AI 후보 <span className="muted small">마음에 드는 글을 골라 보세요</span></h3>
      {cands.map((c, i) => <div key={i} className="card soft">
        <div className="card-h"><span className="chip plat">후보 {i + 1}</span><span className="count">{c.length}자</span></div>
        <p className="body-text" style={{ marginTop: 0 }}>{c}</p>
        <div className="row">
          <button className="btn primary sm" onClick={async () => { try { await api("/api/drafts", "POST", { platform, body: c }); setCands(cands.filter((_, k) => k !== i)); notify("초안으로 저장했어요"); load(); } catch {} }}>초안으로 저장</button>
          <button className="btn sm" onClick={() => { setText(c); setUrl(""); }}>입력창에서 다듬기</button>
        </div>
      </div>)}
    </section>}

    <section className="stack">
      <h3>저장된 초안 {posts && <span className="muted small">{drafts.length}개</span>}</h3>
      {posts === null ? <Loading /> : drafts.length === 0
        ? <div className="card"><Empty icon="write" title="저장된 초안이 아직 없어요" desc="위에서 글을 쓰거나 AI 초안을 만들어 저장해 보세요." /></div>
        : drafts.map((p) => <DraftCard key={p.id} p={p} reload={load} />)}
    </section>
  </>);
}

function DraftCard({ p, reload }: { p: Post; reload: () => void }) {
  const { api, conn, notify } = useApp();
  const [body, setBody] = useState(p.body), [at, setAt] = useState(""), [img, setImg] = useState(p.image_url ?? ""), [rep, setRep] = useState("");
  const [busy, setBusy] = useState(false);
  const limit = p.platform === "threads" ? 500 : 2200;
  const connected = p.platform === "threads" ? conn.threads : conn.instagram;
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setBusy(true); try { await fn(); if (ok) notify(ok); } catch {} finally { setBusy(false); reload(); } };
  const upload = (f: File) => run(async () => {
    const fd = new FormData(); fd.append("file", f);
    const tok = (() => { try { return localStorage.getItem("admin") ?? ""; } catch { return ""; } })();
    const r = await fetch("/api/upload", { method: "POST", headers: { "x-admin-token": tok }, body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { notify(j.error ?? "이미지를 올리지 못했어요"); throw new Error(j.error); }
    setImg(j.url);
  }, "이미지를 올렸어요");
  const save = () => api("/api/drafts", "PATCH", { id: p.id, body, image_url: img || null, repeat_every_days: rep ? Number(rep) : null });
  return (<article className="card stack">
    <div className="row"><span className="chip plat">{PLAT[p.platform]}</span>
      {!connected && <span className="chip failed">연결 필요</span>}
      <div className="spacer" /><span className={`count ${body.length > limit ? "over" : ""}`}>{body.length}/{limit}</span></div>
    {p.error && <div className="alert err"><Icon n="alert" /><div className="grow"><b>이전 발행 오류</b><br />{p.error}</div></div>}
    <textarea className="textarea" value={body} onChange={(e) => setBody(e.target.value)} aria-label="초안 본문" />
    <div className="grid2">
      <div><label className="label">예약 시각</label><input className="input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
      <div><label className="label">반복 (일마다, 선택)</label><input className="input" placeholder="예: 7" inputMode="numeric" value={rep} onChange={(e) => setRep(e.target.value)} /></div>
    </div>
    <div>
      <label className="label">이미지 {p.platform === "instagram" ? "(필수)" : "(선택)"}</label>
      <div className="row">
        <input className="input" style={{ flex: "1 1 200px", width: "auto" }} placeholder="이미지 주소 또는 업로드" value={img} onChange={(e) => setImg(e.target.value)} />
        <label className="btn"><Icon n="img" />업로드<input type="file" accept="image/jpeg,image/png" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} /></label>
        {img && <img className="thumb" src={img} alt="미리보기" />}
      </div>
    </div>
    <div className="row">
      <button className="btn primary" disabled={busy} onClick={() => { if (confirm("지금 바로 발행할까요?")) run(async () => { await save(); await api("/api/publish", "POST", { id: p.id }); }, "발행했어요"); }}><Icon n="send" />지금 발행</button>
      <button className="btn" disabled={busy || !at} onClick={() => run(async () => { await save(); await api("/api/drafts", "PATCH", { id: p.id, scheduled_at: new Date(at).toISOString() }); }, "예약했어요")}><Icon n="clock" />예약 발행</button>
      <button className="btn ghost" disabled={busy} onClick={() => run(save, "저장했어요")}>저장</button>
      <div className="spacer" />
      <button className="btn danger icon" aria-label="삭제" title="삭제" disabled={busy} onClick={() => { if (confirm("이 초안을 삭제할까요?")) run(() => api("/api/drafts", "DELETE", { id: p.id }), "삭제했어요"); }}><Icon n="trash" /></button>
    </div>
  </article>);
}

const STATUS: Record<string, string> = { scheduled: "예약됨", publishing: "발행 중", failed: "실패", published: "완료" };

function Calendar() {
  const { api, conn, notify } = useApp();
  const [posts, setPosts] = useState<Post[] | null>(null), [busy, setBusy] = useState("");
  const load = useCallback(() => api("/api/drafts").then(setPosts).catch(() => setPosts((p) => p ?? [])), [api]);
  useEffect(() => { load(); }, [load]);
  const all = posts ?? [];
  const upcoming = all.filter((p) => ["scheduled", "publishing", "failed"].includes(p.status)).sort((a, b) => (a.scheduled_at ?? "").localeCompare(b.scheduled_at ?? ""));
  const done = all.filter((p) => p.status === "published").sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? "")).slice(0, 10);
  const count = (s: string) => all.filter((p) => p.status === s).length;
  const act = async (id: string, fn: () => Promise<unknown>, ok?: string) => { setBusy(id); try { await fn(); if (ok) notify(ok); } catch {} finally { setBusy(""); load(); } };
  const card = (p: Post) => {
    const due = p.status === "scheduled" && !!p.scheduled_at && new Date(p.scheduled_at).getTime() <= Date.now();
    const connected = p.platform === "threads" ? conn.threads : conn.instagram;
    return (<article key={p.id} className={`card item stack ${p.status}`}>
      <div className="row">
        <span className={`chip ${p.status}`}>{STATUS[p.status] ?? p.status}</span><span className="chip plat">{PLAT[p.platform]}</span>
        <span className="muted small">{fmt(p.published_at ?? p.scheduled_at)}</span>
        {p.repeat_every_days ? <span className="muted small">· {p.repeat_every_days}일마다 반복</span> : null}
        {due && <span className="chip publishing">곧 자동 발행 (최대 5분)</span>}
        {p.status !== "published" && !connected && <span className="chip failed">연결 필요</span>}
      </div>
      {p.error && <div className="alert err" role="alert"><Icon n="alert" /><div className="grow"><b>발행에 실패했어요</b><br />{p.error}</div></div>}
      <div className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
        <p className="body-text" style={{ margin: 0, flex: 1 }}>{p.body}</p>
        {p.image_url && <img className="thumb" src={p.image_url} alt="첨부 이미지" />}
      </div>
      {p.status !== "published" && p.status !== "publishing" && <div className="row">
        <button className="btn primary sm" disabled={busy === p.id} onClick={() => act(p.id, () => api("/api/publish", "POST", { id: p.id }), "발행했어요")}>{p.status === "failed" ? <><Icon n="redo" />다시 발행</> : <><Icon n="send" />지금 발행</>}</button>
        <button className="btn sm" onClick={() => { try { navigator.clipboard.writeText(p.body); notify("복사했어요"); } catch {} }}><Icon n="copy" />복사</button>
        <button className="btn ghost sm" disabled={busy === p.id} onClick={() => act(p.id, () => api("/api/drafts", "PATCH", { id: p.id, status: "published" }), "발행 완료로 표시했어요")}>직접 올렸어요</button>
        <button className="btn ghost sm" disabled={busy === p.id} onClick={() => act(p.id, () => api("/api/drafts", "PATCH", { id: p.id, status: "draft", scheduled_at: null }), "초안으로 돌려놨어요")}>초안으로</button>
      </div>}
    </article>);
  };
  return (<>
    <div className="card"><div className="card-h"><h2>캘린더</h2></div>
      <div className="row"><span className="chip scheduled">예약됨 {count("scheduled")}</span><span className="chip failed">실패 {count("failed")}</span><span className="chip published">완료 {count("published")}</span></div>
      <p className="muted small" style={{ margin: "10px 0 0" }}>예약한 글은 시각이 지나면 최대 5분 안에 자동 발행돼요. 실패하면 사유가 표시되고 다시 발행할 수 있어요.</p>
    </div>
    {posts === null ? <Loading /> : upcoming.length === 0
      ? <div className="card"><Empty icon="cal" title="예약된 글이 없어요" desc="작성 탭에서 초안을 만들고 예약 발행을 눌러 보세요." /></div>
      : upcoming.map(card)}
    {done.length > 0 && <><h3>최근 발행</h3>{done.map(card)}</>}
  </>);
}

function Sources() {
  const { api, notify } = useApp();
  const [d, setD] = useState<any>(null), [url, setUrl] = useState("");
  const load = useCallback(() => api("/api/sources").then(setD).catch(() => setD((x: any) => x ?? { sources: [], ideas: [] })), [api]);
  useEffect(() => { load(); }, [load]);
  if (!d) return <Loading />;
  return (<>
    <section className="card stack">
      <div><h2>RSS 소스</h2><p className="muted small" style={{ margin: "4px 0 0" }}>등록한 피드는 매일 한 번 자동으로 수집돼 아이디어로 쌓여요.</p></div>
      <div className="row"><input className="input" style={{ flex: "1 1 220px", width: "auto" }} placeholder="https://example.com/feed.xml" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn primary" disabled={!url.trim()} onClick={async () => { try { await api("/api/sources", "POST", { url }); setUrl(""); notify("소스를 추가했어요"); load(); } catch {} }}><Icon n="plus" />추가</button></div>
      {d.sources.length === 0 ? <Empty icon="rss" title="등록된 소스가 없어요" desc="블로그나 뉴스 RSS 주소를 추가해 보세요." /> :
        d.sources.map((s: any) => <div key={s.id} className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
          <span className="small" style={{ wordBreak: "break-all" }}>{s.url}</span>
          <button className="btn danger sm icon" aria-label="소스 삭제" onClick={async () => { try { await api("/api/sources", "DELETE", { id: s.id }); load(); } catch {} }}><Icon n="trash" /></button></div>)}
    </section>
    <h3>수집된 아이디어 <span className="muted small">{d.ideas.length}개</span></h3>
    {d.ideas.length === 0 ? <div className="card"><Empty icon="inbox" title="아직 수집된 아이디어가 없어요" desc="소스를 등록하면 다음 수집 때부터 여기에 쌓여요." /></div> :
      d.ideas.map((i: any) => <div key={i.id} className="card stack">
        <a className="link" href={i.link} target="_blank" rel="noreferrer">{i.title}</a>
        <div className="row">{["threads", "instagram"].map((pf) => <button key={pf} className="btn sm" onClick={async () => { try { await api("/api/drafts", "POST", { platform: pf, idea_id: i.id }); notify(`${PLAT[pf]} 초안을 만들었어요`); load(); } catch {} }}>{PLAT[pf]} 초안 만들기</button>)}</div>
      </div>)}
  </>);
}

function Voice() {
  const { api, notify } = useApp();
  const [desc, setDesc] = useState(""), [samples, setSamples] = useState(""), [loaded, setLoaded] = useState(false);
  useEffect(() => { api("/api/voice").then((v) => { setDesc(v.description ?? ""); setSamples((v.samples ?? []).join("\n---\n")); }).catch(() => {}).finally(() => setLoaded(true)); }, [api]);
  if (!loaded) return <Loading />;
  return (<section className="card stack">
    <div><h2>말투 메모</h2><p className="muted small" style={{ margin: "4px 0 0" }}>AI 초안을 만들 때 참고하는 브랜드 말투예요. 샘플이 많을수록 비슷하게 써 줘요.</p></div>
    <div><label className="label">브랜드 · 말투 설명</label><textarea className="textarea" style={{ minHeight: 90 }} placeholder="예: 친근한 반말체, 이모지는 최소, 짧은 문장" value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
    <div><label className="label">내가 쓴 글 샘플 (글 사이는 --- 한 줄로 구분)</label><textarea className="textarea" style={{ minHeight: 220 }} value={samples} onChange={(e) => setSamples(e.target.value)} /></div>
    <div className="row"><button className="btn primary" onClick={async () => { try { await api("/api/voice", "PUT", { description: desc, samples: samples.split(/\n---\n/).map((s) => s.trim()).filter(Boolean) }); notify("말투 메모를 저장했어요"); } catch {} }}><Icon n="check" />저장</button></div>
  </section>);
}

function Insights() {
  const { api } = useApp();
  const [posts, setPosts] = useState<any[] | null>(null);
  const load = useCallback(() => api("/api/insights").then((d) => setPosts(d.posts)).catch(() => setPosts((p) => p ?? [])), [api]);
  useEffect(() => { load(); }, [load]);
  const m = (p: any) => (Array.isArray(p.insights) ? p.insights[0] : p.insights) ?? {};
  const list = posts ?? [];
  const total = useMemo(() => list.reduce((a, p) => ({ views: a.views + (m(p).views ?? 0), likes: a.likes + (m(p).likes ?? 0), replies: a.replies + (m(p).replies ?? 0), reposts: a.reposts + (m(p).reposts ?? 0) }), { views: 0, likes: 0, replies: 0, reposts: 0 }), [list]);
  const top = useMemo(() => [...list].sort((a, b) => (m(b).views ?? 0) - (m(a).views ?? 0)).slice(0, 3), [list]);
  if (!posts) return <Loading />;
  return (<>
    <section className="card stack">
      <div><h2>성과 요약</h2><p className="muted small" style={{ margin: "4px 0 0" }}>발행한 글 {list.length}개 · 플랫폼에서 확인한 숫자를 직접 입력해 주세요.</p></div>
      <div className="stats">{([["조회", total.views], ["좋아요", total.likes], ["댓글", total.replies], ["리포스트", total.reposts]] as const).map(([l, v]) => <div key={l} className="stat"><b>{v.toLocaleString("ko-KR")}</b><span>{l}</span></div>)}</div>
      {top.length > 0 && <div><h3 style={{ marginBottom: 6 }}>조회수 상위</h3>{top.map((p, i) => <div key={p.id} className="small" style={{ padding: "3px 0" }}><b>{i + 1}.</b> {(m(p).views ?? 0).toLocaleString("ko-KR")}회 <span className="muted">· {p.body.slice(0, 40)}</span></div>)}</div>}
    </section>
    {list.length === 0 ? <div className="card"><Empty icon="chart" title="아직 발행한 글이 없어요" desc="글을 발행하면 여기에서 성과를 기록할 수 있어요." /></div> : list.map((p) => <InsightRow key={p.id} p={p} m={m(p)} reload={load} />)}
  </>);
}

function InsightRow({ p, m, reload }: { p: any; m: any; reload: () => void }) {
  const { api, notify } = useApp();
  const [v, setV] = useState({ views: m.views ?? 0, likes: m.likes ?? 0, replies: m.replies ?? 0, reposts: m.reposts ?? 0 });
  const label: Record<string, string> = { views: "조회", likes: "좋아요", replies: "댓글", reposts: "리포스트" };
  return (<article className="card stack">
    <div className="row"><span className="chip plat">{PLAT[p.platform]}</span><span className="muted small">{p.published_at ? new Date(p.published_at).toLocaleDateString("ko-KR") : ""}</span></div>
    <p className="body-text" style={{ margin: 0 }}>{p.body.slice(0, 120)}</p>
    <div className="stats">{(Object.keys(label) as (keyof typeof v)[]).map((k) => (
      <div key={k}><label className="label">{label[k]}</label><input className="input" type="number" min={0} inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} /></div>))}</div>
    <div className="row"><button className="btn primary sm" onClick={async () => { try { await api("/api/insights", "PUT", { post_id: p.id, ...v }); notify("성과를 저장했어요"); reload(); } catch {} }}>저장</button></div>
  </article>);
}
