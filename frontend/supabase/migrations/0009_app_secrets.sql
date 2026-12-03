-- Nơi cất khóa bí mật của app (vd: khóa Firebase gửi thông báo cho app Android).
-- KHÔNG có policy nào cho người dùng thường: chỉ server (service_role) đọc/ghi.
create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
grant all on public.app_secrets to service_role;
