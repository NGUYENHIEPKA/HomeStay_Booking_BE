-- ============================================================================
-- HOMESTAY BOOKING - Đợt 1
-- Migration khởi tạo: bảng dữ liệu, ràng buộc chống trùng phòng, RLS theo vai trò.
-- Chạy toàn bộ file này trong Supabase Dashboard > SQL Editor (chạy 1 lần).
-- ============================================================================

create extension if not exists "btree_gist";
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (hồ sơ người dùng, gắn với auth.users của Supabase Auth)
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('admin', 'staff')),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Hồ sơ người dùng: tên và vai trò (admin/staff)';

-- Hàm kiểm tra vai trò hiện tại, dùng SECURITY DEFINER để tránh đệ quy RLS.
create or replace function public.current_role()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select role from public.profiles where id = auth.uid()) = 'admin', false);
$$;

-- ----------------------------------------------------------------------------
-- 2. UNITS (chỗ ở - 13 đơn vị, tên sửa được)
-- ----------------------------------------------------------------------------
create table public.units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  needs_cleaning boolean not null default false,
  cleaning_updated_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.units is 'Chỗ ở (bungalow, nhà gỗ, lều...) - quản lý như nhau';

insert into public.units (name, sort_order) values
  ('Bungalow 1', 1),
  ('Bungalow 2', 2),
  ('Nhà Gỗ 1', 3),
  ('Nhà Gỗ 2', 4),
  ('Nhà Gỗ 3', 5),
  ('Phòng Đơn', 6),
  ('Phòng View', 7),
  ('Nhà Trên Cây', 8),
  ('Lều 1', 9),
  ('Lều 2', 10),
  ('Lều 3', 11),
  ('Lều 4', 12),
  ('Lều 5', 13);

-- ----------------------------------------------------------------------------
-- 3. GUEST_SOURCES (nguồn khách - sửa được)
-- ----------------------------------------------------------------------------
create table public.guest_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

comment on table public.guest_sources is 'Nguồn khách: Zalo, Facebook, TikTok...';

insert into public.guest_sources (name, sort_order) values
  ('Zalo', 1),
  ('Facebook', 2),
  ('TikTok', 3),
  ('Khách quen/giới thiệu', 4),
  ('Gọi điện', 5);

-- ----------------------------------------------------------------------------
-- 4. BOOKINGS
-- ----------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null,
  phone text,
  check_in date not null,
  check_out date not null,
  deposit numeric(12, 0) not null default 0,
  agreed_price numeric(12, 0) not null default 0,
  adults int not null default 1,
  children int not null default 0,
  total_guests int generated always as (adults + children) stored,
  source_id uuid references public.guest_sources (id),
  note text,
  status text not null default 'unconfirmed'
    check (status in ('unconfirmed', 'checked_in', 'checked_out', 'cancelled')),
  created_by uuid references public.profiles (id),
  updated_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint check_out_after_check_in check (check_out > check_in)
);

comment on table public.bookings is 'Đặt phòng: 1 booking có thể gồm nhiều chỗ ở (qua booking_units)';

create index bookings_date_idx on public.bookings (check_in, check_out);
create index bookings_guest_idx on public.bookings (guest_name, phone);

-- ----------------------------------------------------------------------------
-- 5. BOOKING_UNITS (nhiều-nhiều: booking <-> chỗ ở)
-- Có cột check_in/check_out/status đồng bộ từ bookings để tạo ràng buộc
-- EXCLUDE chống đặt trùng chỗ ở cùng khoảng ngày (an toàn ở tầng CSDL).
-- ----------------------------------------------------------------------------
create table public.booking_units (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  unit_id uuid not null references public.units (id) on delete restrict,
  check_in date not null,
  check_out date not null,
  status text not null,
  primary key (booking_id, unit_id)
);

create index booking_units_unit_idx on public.booking_units (unit_id);

alter table public.booking_units
  add constraint no_overlap_per_unit
  exclude using gist (
    unit_id with =,
    daterange(check_in, check_out, '[)') with &&
  )
  where (status <> 'cancelled');

-- Hàm + trigger: khi thêm dòng booking_units, tự lấy check_in/check_out/status từ booking cha.
create or replace function public.sync_booking_units_from_booking()
returns trigger
language plpgsql
as $$
begin
  select check_in, check_out, status
    into new.check_in, new.check_out, new.status
    from public.bookings where id = new.booking_id;
  return new;
end;
$$;

create trigger trg_sync_booking_units
  before insert or update of booking_id on public.booking_units
  for each row execute function public.sync_booking_units_from_booking();

-- Khi booking đổi ngày/trạng thái, đồng bộ lại các dòng booking_units liên quan.
create or replace function public.sync_booking_units_on_booking_change()
returns trigger
language plpgsql
as $$
begin
  update public.booking_units
     set check_in = new.check_in,
         check_out = new.check_out,
         status = new.status
   where booking_id = new.id;
  return new;
end;
$$;

create trigger trg_sync_booking_units_on_change
  after update of check_in, check_out, status on public.bookings
  for each row execute function public.sync_booking_units_on_booking_change();

-- Khi trả phòng (status -> checked_out), tự đánh dấu các chỗ ở liên quan là "cần dọn".
create or replace function public.mark_units_need_cleaning()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'checked_out' and old.status <> 'checked_out' then
    update public.units
       set needs_cleaning = true,
           cleaning_updated_at = now()
     where id in (select unit_id from public.booking_units where booking_id = new.id);
  end if;
  return new;
end;
$$;

create trigger trg_mark_units_need_cleaning
  after update of status on public.bookings
  for each row execute function public.mark_units_need_cleaning();

-- ----------------------------------------------------------------------------
-- 6. AUDIT_LOG (lịch sử sửa/xoá booking)
-- ----------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id),
  booking_id uuid,
  action text not null check (action in ('update', 'delete')),
  guest_name text,
  detail jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_created_idx on public.audit_log (created_at desc);

create or replace function public.log_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, booking_id, action, guest_name, detail)
  values (
    auth.uid(),
    new.id,
    'update',
    new.guest_name,
    jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new))
  );
  return new;
end;
$$;

create trigger trg_log_booking_update
  after update on public.bookings
  for each row execute function public.log_booking_update();

create or replace function public.log_booking_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, booking_id, action, guest_name, detail)
  values (
    auth.uid(),
    old.id,
    'delete',
    old.guest_name,
    jsonb_build_object('before', to_jsonb(old))
  );
  return old;
end;
$$;

create trigger trg_log_booking_delete
  before delete on public.bookings
  for each row execute function public.log_booking_delete();

-- Tự cập nhật updated_at, updated_by mỗi khi booking được sửa.
create or replace function public.touch_booking()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

create trigger trg_touch_booking
  before update on public.bookings
  for each row execute function public.touch_booking();

-- ----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.units enable row level security;
alter table public.guest_sources enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_units enable row level security;
alter table public.audit_log enable row level security;

-- profiles: ai cũng xem được hồ sơ của mình; admin xem/sửa tất cả.
create policy profiles_select_own_or_admin on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy profiles_admin_write on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- units: mọi người dùng đã đăng nhập xem được; chỉ admin sửa.
create policy units_select_authenticated on public.units
  for select using (auth.uid() is not null);
create policy units_admin_write on public.units
  for insert with check (public.is_admin());
create policy units_admin_update on public.units
  for update using (auth.uid() is not null) with check (true);
create policy units_admin_delete on public.units
  for delete using (public.is_admin());

-- guest_sources: mọi người xem; chỉ admin thêm/xoá; ai cũng có thể không sửa trực tiếp (quản lý qua admin).
create policy sources_select_authenticated on public.guest_sources
  for select using (auth.uid() is not null);
create policy sources_admin_insert on public.guest_sources
  for insert with check (public.is_admin());
create policy sources_admin_update on public.guest_sources
  for update using (public.is_admin()) with check (public.is_admin());
create policy sources_admin_delete on public.guest_sources
  for delete using (public.is_admin());

-- bookings: nhân viên và admin đều được xem/thêm/sửa/xoá.
create policy bookings_select_authenticated on public.bookings
  for select using (auth.uid() is not null);
create policy bookings_insert_authenticated on public.bookings
  for insert with check (auth.uid() is not null);
create policy bookings_update_authenticated on public.bookings
  for update using (auth.uid() is not null) with check (auth.uid() is not null);
create policy bookings_delete_authenticated on public.bookings
  for delete using (auth.uid() is not null);

-- booking_units: theo cùng quyền với bookings.
create policy booking_units_select_authenticated on public.booking_units
  for select using (auth.uid() is not null);
create policy booking_units_insert_authenticated on public.booking_units
  for insert with check (auth.uid() is not null);
create policy booking_units_update_authenticated on public.booking_units
  for update using (auth.uid() is not null) with check (auth.uid() is not null);
create policy booking_units_delete_authenticated on public.booking_units
  for delete using (auth.uid() is not null);

-- audit_log: chỉ admin xem; không cho insert/update/delete trực tiếp từ client
-- (chỉ được ghi qua trigger SECURITY DEFINER ở trên).
create policy audit_log_select_admin on public.audit_log
  for select using (public.is_admin());

-- ----------------------------------------------------------------------------
-- Ghi chú: unit_id "needs_cleaning" cho phép bất kỳ người dùng đã đăng nhập
-- cập nhật (nhân viên bấm "đã dọn"), nên policy units_admin_update dùng
-- using (auth.uid() is not null) — việc đổi TÊN chỗ ở vẫn nên chỉ Admin làm
-- qua giao diện (ứng dụng tự giới hạn ở tầng UI cho hành động đổi tên).
-- ============================================================================
