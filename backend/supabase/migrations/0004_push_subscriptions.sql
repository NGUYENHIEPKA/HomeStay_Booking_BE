-- ============================================================================
-- Bảng lưu đăng ký nhận thông báo đẩy (push notification) trên từng thiết bị.
-- Mỗi người dùng có thể đăng ký nhiều thiết bị (điện thoại, máy tính...).
-- Chạy file này trong Supabase Dashboard > SQL Editor (chạy 1 lần).
-- ============================================================================

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now()
);

comment on table public.push_subscriptions is
  'Đăng ký nhận thông báo đẩy của trình duyệt/thiết bị, gắn với 1 tài khoản';

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

-- Mỗi người chỉ xem/sửa/xoá đăng ký của chính mình qua client thường.
-- (Việc ghi đè khi đổi tài khoản trên cùng thiết bị dùng service_role ở
-- server action, bỏ qua RLS, để tránh kẹt khi endpoint cũ thuộc người khác.)
create policy push_subscriptions_own on public.push_subscriptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;
