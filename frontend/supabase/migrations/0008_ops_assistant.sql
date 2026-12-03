-- ============================================================================
-- Trợ lý vận hành hằng ngày: danh sách việc mỗi ngày được TỰ TÍNH từ booking
-- (đón khách, trả phòng, dọn phòng, BBQ, bữa sáng...), nên không lưu lại.
-- Chỉ lưu 2 thứ:
--   1) ops_routines: việc lặp lại do admin đặt (mở quán, kiểm tra nước nóng...)
--   2) ops_task_done: việc nào đã được tick hoàn thành, vào ngày nào, bởi ai
-- Chạy file này trong Supabase Dashboard > SQL Editor (chạy 1 lần).
-- ============================================================================

create table public.ops_routines (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  detail text,
  due_time text check (due_time is null or due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  assigned_to uuid references public.profiles (id) on delete set null,
  -- Các thứ trong tuần cần làm: 0 = Chủ nhật, 1 = Thứ hai ... 6 = Thứ bảy
  weekdays int[] not null default '{0,1,2,3,4,5,6}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.ops_routines is
  'Việc lặp lại hằng tuần do admin đặt, tự xuất hiện trong danh sách việc mỗi ngày';

create table public.ops_task_done (
  task_key text not null,
  task_date date not null,
  done_by uuid references public.profiles (id) on delete set null,
  done_at timestamptz not null default now(),
  primary key (task_key, task_date)
);

comment on table public.ops_task_done is
  'Việc (task_key) đã hoàn thành trong ngày task_date';

create index ops_task_done_date_idx on public.ops_task_done (task_date);

alter table public.ops_routines enable row level security;
alter table public.ops_task_done enable row level security;

-- Ai đã đăng nhập cũng xem được việc lặp lại; chỉ admin thêm/sửa/xoá.
create policy ops_routines_select on public.ops_routines
  for select using (auth.uid() is not null);
create policy ops_routines_admin_insert on public.ops_routines
  for insert with check (public.is_admin());
create policy ops_routines_admin_update on public.ops_routines
  for update using (public.is_admin()) with check (public.is_admin());
create policy ops_routines_admin_delete on public.ops_routines
  for delete using (public.is_admin());

-- Mọi tài khoản (admin + nhân viên) được xem, tick và bỏ tick việc.
create policy ops_task_done_select on public.ops_task_done
  for select using (auth.uid() is not null);
create policy ops_task_done_insert on public.ops_task_done
  for insert with check (auth.uid() is not null);
create policy ops_task_done_delete on public.ops_task_done
  for delete using (auth.uid() is not null);

grant select, insert, update, delete on public.ops_routines to authenticated;
grant select, insert, delete on public.ops_task_done to authenticated;
grant all on public.ops_routines to service_role;
grant all on public.ops_task_done to service_role;
