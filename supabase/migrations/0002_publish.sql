-- 자동 발행: 상태/컬럼 확장, 이미지 버킷, 5분 주기 발행 호출(pg_cron + pg_net)
alter table posts drop constraint if exists posts_status_check;
alter table posts add constraint posts_status_check
  check (status in ('draft','scheduled','publishing','published','failed'));
alter table posts add column if not exists claimed_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 4194304, array['image/jpeg','image/png'])
on conflict (id) do nothing;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- 비밀값(발행 URL, CRON_SECRET, Vercel 보호 우회키)은 Vault에 name 으로 저장해 두고 여기서는 이름만 참조한다.
--   vault.create_secret('<값>', 'publish_url' | 'cron_secret' | 'vercel_bypass')
-- 예약 시각이 지난 글이 있을 때만 호출한다(불필요한 함수 호출 방지).
select cron.schedule(
  'publish-due-posts',
  '*/5 * * * *',
  $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'publish_url'),
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
      'x-vercel-protection-bypass', (select decrypted_secret from vault.decrypted_secrets where name = 'vercel_bypass')
    ),
    timeout_milliseconds := 55000
  )
  where exists (select 1 from public.posts where status = 'scheduled' and scheduled_at <= now());
  $$
);
