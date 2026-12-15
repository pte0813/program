# Posteady Lite — 개인용 SNS 마케팅 대시보드

외부 API(AI, Threads, Instagram) 연동 없이 쓰는 수동형 대시보드. 글 초안 작성 → 예약 → 직접 발행 후 기록 → 성과 입력/요약.

- **작성**: 글을 쓰고 초안으로 저장(글자 수 표시). 링크를 넣으면 본문 일부를 붙여줘요.
- **캘린더**: 예약된 글 목록. 시간이 지나면 강조 표시. 복사 → 직접 게시 → "발행 완료"로 기록(반복 설정 시 다음 회차 자동 예약).
- **소스**: RSS를 등록하면 매일 1회 수집해 아이디어로 쌓고, 아이디어에서 바로 초안 생성.
- **말투 메모**: 브랜드 말투 설명과 샘플을 보관.
- **성과**: 플랫폼에서 확인한 조회·좋아요·댓글·리포스트를 직접 입력, 합계와 상위 글 요약.

## 구성
Next.js + Supabase(DB) + Vercel. 스키마는 `supabase/migrations/0001_init.sql`.

## 환경변수 (`.env.example`)
`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`(새 Secret key `sb_secret_...` 가능), `ADMIN_TOKEN`, `CRON_SECRET`.

## 크론
`vercel.json`: RSS 수집 하루 1회(Hobby 플랜 한도). 호출은 `Authorization: Bearer $CRON_SECRET`.

## 로컬 실행
`cp .env.example .env.local` 후 값을 채우고 `npm install && npm run dev`.

## 주의
- 단일 관리자 토큰 인증(개인용). 다중 사용자로 확장하려면 Supabase Auth + RLS 필요.
- 소스/링크 URL을 서버가 가져오므로 `ADMIN_TOKEN`을 유출하지 마세요.


## AI 초안 · 자동 발행 (v2)
- **AI 초안**: 작성 탭 "AI 초안 생성" → 주제/링크 + 말투 메모로 Gemini(`GEMINI_API_KEY`, 기본 `gemini-3.5-flash-lite`, `GEMINI_MODEL`로 변경) 후보 3개. 429 등 오류는 화면에 표시.
- **발행**: "지금 발행" / "예약 발행". Threads는 Threads API, Instagram은 Graph API(이미지 필수). 이미지는 Supabase Storage 공개 버킷 `post-images`에 업로드.
- **토큰**: `THREADS_ACCESS_TOKEN`, `THREADS_USER_ID`, `IG_ACCESS_TOKEN`, `IG_USER_ID`. 없으면 화면에 "연결 필요"로 표시.
- **예약 실행**: Vercel Hobby 크론은 하루 1회라, Supabase `pg_cron`(5분마다) + `pg_net`이 `/api/cron/publish`를 호출(예약 시각이 지난 글이 있을 때만). URL/`CRON_SECRET`/Vercel 보호 우회키는 Supabase Vault(`publish_url`, `cron_secret`, `vercel_bypass`)에 저장. 마이그레이션 `0002_publish.sql` 참고.
