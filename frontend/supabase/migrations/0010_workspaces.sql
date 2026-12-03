-- ============================================================================
-- ĐA NGƯỜI DÙNG (multi-tenant): mỗi tài khoản đăng ký tạo "workspace" riêng
-- (1 homestay/khách sạn), dữ liệu các workspace hoàn toàn tách biệt bằng RLS.
--
-- - Dữ liệu hiện có KHÔNG bị xoá: toàn bộ được gán vào workspace
--   "Trên Tầng Mây" (id cố định ...0001).
-- - Nhân viên tham gia workspace bằng mã mời (invite_code).
-- - Bot/API bên ngoài dùng api_key riêng của từng workspace.
-- Chạy file này trong Supabase Dashboard > SQL Editor (chạy 1 lần).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. WORKSPACES
-- ----------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique
    default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  api_key text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

alter table public.workspaces
  add column serve_breakfast boolean not null default false,
  add column serve_dinner boolean not null default false;

comment on table public.workspaces is
  'Mỗi workspace = 1 homestay/khách sạn; dữ liệu các workspace tách biệt nhau';

-- Workspace sẵn có (dữ liệu cũ) - id cố định để cấu hình khoá API cũ trỏ vào.
-- Trên Tầng Mây có phục vụ bữa sáng và tối nên bật sẵn 2 tuỳ chọn này.
insert into public.workspaces (id, name, serve_breakfast, serve_dinner)
values ('00000000-0000-0000-0000-000000000001', 'Trên Tầng Mây', true, true);

-- ----------------------------------------------------------------------------
-- 2. Cột workspace_id trên mọi bảng dữ liệu (gán dữ liệu cũ vào workspace cũ)
-- ----------------------------------------------------------------------------
do $$
declare
  t text;
  legacy constant uuid := '00000000-0000-0000-0000-000000000001';
begin
  foreach t in array array[
    'profiles', 'units', 'guest_sources', 'bookings', 'booking_units',
    'audit_log', 'transactions', 'ops_routines', 'ops_task_done',
    'integration_booking_idempotency', 'push_subscriptions'
  ] loop
    execute format(
      'alter table public.%I add column workspace_id uuid references public.workspaces (id) on delete cascade',
      t);
    execute format('update public.%I set workspace_id = %L', t, legacy);
    execute format('alter table public.%I alter column workspace_id set not null', t);
    execute format('create index %I on public.%I (workspace_id)', t || '_workspace_idx', t);
  end loop;
end $$;

-- Hàm lấy workspace của người đang đăng nhập (SECURITY DEFINER để tránh đệ quy RLS).
create or replace function public.current_workspace_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select workspace_id from public.profiles where id = auth.uid();
$$;

-- Dòng mới tự gắn workspace của người tạo (client thường). Code chạy bằng
-- service_role phải truyền workspace_id rõ ràng.
alter table public.units alter column workspace_id set default public.current_workspace_id();
alter table public.guest_sources alter column workspace_id set default public.current_workspace_id();
alter table public.bookings alter column workspace_id set default public.current_workspace_id();
alter table public.booking_units alter column workspace_id set default public.current_workspace_id();
alter table public.transactions alter column workspace_id set default public.current_workspace_id();
alter table public.ops_routines alter column workspace_id set default public.current_workspace_id();
alter table public.ops_task_done alter column workspace_id set default public.current_workspace_id();
alter table public.push_subscriptions alter column workspace_id set default public.current_workspace_id();

-- ----------------------------------------------------------------------------
-- 3. Khoá/chỉ mục duy nhất theo workspace
-- ----------------------------------------------------------------------------
-- ops_task_done: (task_key, task_date) -> thêm workspace_id
alter table public.ops_task_done drop constraint ops_task_done_pkey;
alter table public.ops_task_done add primary key (workspace_id, task_key, task_date);

-- external_uid chỉ cần duy nhất trong 1 workspace
drop index if exists public.bookings_external_uid_idx;
create unique index bookings_external_uid_idx
  on public.bookings (workspace_id, external_uid)
  where external_uid is not null;

-- idempotency theo workspace
alter table public.integration_booking_idempotency
  drop constraint integration_booking_idempotency_pkey;
alter table public.integration_booking_idempotency
  add primary key (workspace_id, idempotency_key);

-- ----------------------------------------------------------------------------
-- 4. Trigger: booking_units thừa hưởng workspace từ booking, và chỉ được gắn
--    chỗ ở cùng workspace
-- ----------------------------------------------------------------------------
create or replace function public.sync_booking_units_from_booking()
returns trigger
language plpgsql
as $$
begin
  select check_in, check_out, status, workspace_id
    into new.check_in, new.check_out, new.status, new.workspace_id
    from public.bookings where id = new.booking_id;

  if not exists (
    select 1 from public.units
     where id = new.unit_id and workspace_id = new.workspace_id
  ) then
    raise exception 'unit_workspace_mismatch';
  end if;
  return new;
end;
$$;

-- Nhật ký sửa/xoá booking ghi kèm workspace.
create or replace function public.log_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (actor_id, booking_id, action, guest_name, detail, workspace_id)
  values (
    auth.uid(), new.id, 'update', new.guest_name,
    jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new)),
    new.workspace_id
  );
  return new;
end;
$$;

create or replace function public.log_booking_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Khi xoá cả workspace (cascade) thì không ghi nhật ký nữa.
  if not exists (select 1 from public.workspaces where id = old.workspace_id) then
    return old;
  end if;
  insert into public.audit_log (actor_id, booking_id, action, guest_name, detail, workspace_id)
  values (
    auth.uid(), old.id, 'delete', old.guest_name,
    jsonb_build_object('before', to_jsonb(old)),
    old.workspace_id
  );
  return old;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. RLS: viết lại toàn bộ policy theo workspace
-- ----------------------------------------------------------------------------
alter table public.workspaces enable row level security;

-- workspaces: chỉ thấy workspace của mình; admin sửa tên.
-- invite_code / api_key KHÔNG cấp cho client (chỉ đọc qua server/service_role).
create policy workspaces_select_own on public.workspaces
  for select using (id = public.current_workspace_id());
create policy workspaces_admin_update on public.workspaces
  for update using (id = public.current_workspace_id() and public.is_admin())
  with check (id = public.current_workspace_id() and public.is_admin());

revoke all on public.workspaces from anon, authenticated;
grant select (id, name, serve_breakfast, serve_dinner, created_at) on public.workspaces to authenticated;
grant update (name, serve_breakfast, serve_dinner) on public.workspaces to authenticated;
grant all on public.workspaces to service_role;

-- profiles
drop policy profiles_select_own_or_admin on public.profiles;
drop policy profiles_admin_write on public.profiles;
create policy profiles_select_own_or_admin on public.profiles
  for select using (
    id = auth.uid()
    or (public.is_admin() and workspace_id = public.current_workspace_id())
  );
create policy profiles_admin_write on public.profiles
  for all using (public.is_admin() and workspace_id = public.current_workspace_id())
  with check (public.is_admin() and workspace_id = public.current_workspace_id());

-- units
drop policy units_select_authenticated on public.units;
drop policy units_admin_write on public.units;
drop policy units_admin_update on public.units;
drop policy units_admin_delete on public.units;
create policy units_select on public.units
  for select using (workspace_id = public.current_workspace_id());
create policy units_admin_insert on public.units
  for insert with check (public.is_admin() and workspace_id = public.current_workspace_id());
create policy units_update on public.units
  for update using (workspace_id = public.current_workspace_id())
  with check (workspace_id = public.current_workspace_id());
create policy units_admin_delete on public.units
  for delete using (public.is_admin() and workspace_id = public.current_workspace_id());

-- guest_sources
drop policy sources_select_authenticated on public.guest_sources;
drop policy sources_admin_insert on public.guest_sources;
drop policy sources_admin_update on public.guest_sources;
drop policy sources_admin_delete on public.guest_sources;
create policy sources_select on public.guest_sources
  for select using (workspace_id = public.current_workspace_id());
create policy sources_admin_insert on public.guest_sources
  for insert with check (public.is_admin() and workspace_id = public.current_workspace_id());
create policy sources_admin_update on public.guest_sources
  for update using (public.is_admin() and workspace_id = public.current_workspace_id())
  with check (public.is_admin() and workspace_id = public.current_workspace_id());
create policy sources_admin_delete on public.guest_sources
  for delete using (public.is_admin() and workspace_id = public.current_workspace_id());

-- bookings
drop policy bookings_select_authenticated on public.bookings;
drop policy bookings_insert_authenticated on public.bookings;
drop policy bookings_update_authenticated on public.bookings;
drop policy bookings_delete_authenticated on public.bookings;
create policy bookings_select on public.bookings
  for select using (workspace_id = public.current_workspace_id());
create policy bookings_insert on public.bookings
  for insert with check (workspace_id = public.current_workspace_id());
create policy bookings_update on public.bookings
  for update using (workspace_id = public.current_workspace_id())
  with check (workspace_id = public.current_workspace_id());
create policy bookings_delete on public.bookings
  for delete using (workspace_id = public.current_workspace_id());

-- booking_units
drop policy booking_units_select_authenticated on public.booking_units;
drop policy booking_units_insert_authenticated on public.booking_units;
drop policy booking_units_update_authenticated on public.booking_units;
drop policy booking_units_delete_authenticated on public.booking_units;
create policy booking_units_select on public.booking_units
  for select using (workspace_id = public.current_workspace_id());
create policy booking_units_insert on public.booking_units
  for insert with check (workspace_id = public.current_workspace_id());
create policy booking_units_update on public.booking_units
  for update using (workspace_id = public.current_workspace_id())
  with check (workspace_id = public.current_workspace_id());
create policy booking_units_delete on public.booking_units
  for delete using (workspace_id = public.current_workspace_id());

-- audit_log
drop policy audit_log_select_admin on public.audit_log;
create policy audit_log_select_admin on public.audit_log
  for select using (public.is_admin() and workspace_id = public.current_workspace_id());

-- transactions
drop policy transactions_select_authenticated on public.transactions;
drop policy transactions_admin_insert on public.transactions;
drop policy transactions_admin_update on public.transactions;
drop policy transactions_admin_delete on public.transactions;
create policy transactions_select on public.transactions
  for select using (workspace_id = public.current_workspace_id());
create policy transactions_admin_insert on public.transactions
  for insert with check (public.is_admin() and workspace_id = public.current_workspace_id());
create policy transactions_admin_update on public.transactions
  for update using (public.is_admin() and workspace_id = public.current_workspace_id())
  with check (public.is_admin() and workspace_id = public.current_workspace_id());
create policy transactions_admin_delete on public.transactions
  for delete using (public.is_admin() and workspace_id = public.current_workspace_id());

-- ops_routines
drop policy ops_routines_select on public.ops_routines;
drop policy ops_routines_admin_insert on public.ops_routines;
drop policy ops_routines_admin_update on public.ops_routines;
drop policy ops_routines_admin_delete on public.ops_routines;
create policy ops_routines_select on public.ops_routines
  for select using (workspace_id = public.current_workspace_id());
create policy ops_routines_admin_insert on public.ops_routines
  for insert with check (public.is_admin() and workspace_id = public.current_workspace_id());
create policy ops_routines_admin_update on public.ops_routines
  for update using (public.is_admin() and workspace_id = public.current_workspace_id())
  with check (public.is_admin() and workspace_id = public.current_workspace_id());
create policy ops_routines_admin_delete on public.ops_routines
  for delete using (public.is_admin() and workspace_id = public.current_workspace_id());

-- ops_task_done
drop policy ops_task_done_select on public.ops_task_done;
drop policy ops_task_done_insert on public.ops_task_done;
drop policy ops_task_done_delete on public.ops_task_done;
create policy ops_task_done_select on public.ops_task_done
  for select using (workspace_id = public.current_workspace_id());
create policy ops_task_done_insert on public.ops_task_done
  for insert with check (workspace_id = public.current_workspace_id());
create policy ops_task_done_delete on public.ops_task_done
  for delete using (workspace_id = public.current_workspace_id());

-- push_subscriptions: giữ policy "own" (user_id = auth.uid()), đã đủ chặt.

-- ----------------------------------------------------------------------------
-- 6. API booking cho máy (bot): nhận thêm workspace
-- ----------------------------------------------------------------------------
drop function if exists public.create_integration_booking(
  text, text, text, text, date, date, numeric, numeric, integer, integer, uuid[], text
);

create or replace function public.create_integration_booking(
  p_workspace_id uuid,
  p_idempotency_key text,
  p_payload_hash text,
  p_guest_name text,
  p_phone text,
  p_check_in date,
  p_check_out date,
  p_deposit numeric,
  p_agreed_price numeric,
  p_adults integer,
  p_children integer,
  p_unit_ids uuid[],
  p_note text
)
returns table (booking_id uuid, idempotent_replay boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_hash text;
  existing_booking_id uuid;
  new_booking_id uuid;
begin
  insert into public.integration_booking_idempotency (workspace_id, idempotency_key, payload_hash)
  values (p_workspace_id, p_idempotency_key, p_payload_hash)
  on conflict (workspace_id, idempotency_key) do nothing
  returning idempotency_key into existing_hash;

  if existing_hash is null then
    select payload_hash, i.booking_id
      into existing_hash, existing_booking_id
      from public.integration_booking_idempotency i
     where i.workspace_id = p_workspace_id and i.idempotency_key = p_idempotency_key;

    if existing_hash is distinct from p_payload_hash then
      raise exception using
        errcode = 'P0001',
        message = 'integration_idempotency_payload_conflict';
    end if;

    if existing_booking_id is null then
      raise exception using
        errcode = 'P0001',
        message = 'integration_idempotency_result_missing';
    end if;

    return query select existing_booking_id, true;
    return;
  end if;

  new_booking_id := gen_random_uuid();

  insert into public.bookings (
    id, workspace_id, guest_name, phone, check_in, check_out, deposit,
    agreed_price, adults, children, source_id, note, status
  )
  values (
    new_booking_id, p_workspace_id, p_guest_name, p_phone, p_check_in,
    p_check_out, p_deposit, p_agreed_price, p_adults, p_children, null,
    p_note, 'unconfirmed'
  );

  insert into public.booking_units (booking_id, unit_id, workspace_id)
  select new_booking_id, requested_unit.unit_id, p_workspace_id
    from unnest(p_unit_ids) as requested_unit(unit_id);

  update public.integration_booking_idempotency i
     set booking_id = new_booking_id
   where i.workspace_id = p_workspace_id and i.idempotency_key = p_idempotency_key;

  return query select new_booking_id, false;
end;
$$;

revoke all on function public.create_integration_booking(
  uuid, text, text, text, text, date, date, numeric, numeric, integer, integer, uuid[], text
) from public;
grant execute on function public.create_integration_booking(
  uuid, text, text, text, text, date, date, numeric, numeric, integer, integer, uuid[], text
) to service_role;

-- ----------------------------------------------------------------------------
-- 7. Đăng ký: tạo workspace mới / tham gia bằng mã mời (chỉ server gọi)
-- ----------------------------------------------------------------------------
create or replace function public.create_workspace_for_user(
  p_user_id uuid,
  p_workspace_name text,
  p_full_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ws_id uuid;
begin
  insert into public.workspaces (name) values (p_workspace_name) returning id into ws_id;

  insert into public.profiles (id, full_name, role, workspace_id)
  values (p_user_id, p_full_name, 'admin', ws_id);

  insert into public.guest_sources (name, sort_order, workspace_id) values
    ('Zalo', 1, ws_id),
    ('Facebook', 2, ws_id),
    ('TikTok', 3, ws_id),
    ('Khách quen/giới thiệu', 4, ws_id),
    ('Gọi điện', 5, ws_id);

  return ws_id;
end;
$$;

create or replace function public.join_workspace_by_code(
  p_user_id uuid,
  p_invite_code text,
  p_full_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  ws_id uuid;
begin
  select id into ws_id from public.workspaces
   where invite_code = upper(trim(p_invite_code));
  if ws_id is null then
    raise exception using errcode = 'P0001', message = 'invalid_invite_code';
  end if;

  insert into public.profiles (id, full_name, role, workspace_id)
  values (p_user_id, p_full_name, 'staff', ws_id);

  return ws_id;
end;
$$;

revoke all on function public.create_workspace_for_user(uuid, text, text) from public;
revoke all on function public.join_workspace_by_code(uuid, text, text) from public;
grant execute on function public.create_workspace_for_user(uuid, text, text) to service_role;
grant execute on function public.join_workspace_by_code(uuid, text, text) to service_role;

-- ----------------------------------------------------------------------------
-- 8. Cho phép xoá tài khoản (nhân viên/chủ): giữ lại dữ liệu, bỏ tên người tạo
-- ----------------------------------------------------------------------------
alter table public.bookings drop constraint bookings_created_by_fkey;
alter table public.bookings add constraint bookings_created_by_fkey
  foreign key (created_by) references public.profiles (id) on delete set null;
alter table public.bookings drop constraint bookings_updated_by_fkey;
alter table public.bookings add constraint bookings_updated_by_fkey
  foreign key (updated_by) references public.profiles (id) on delete set null;
alter table public.audit_log drop constraint audit_log_actor_id_fkey;
alter table public.audit_log add constraint audit_log_actor_id_fkey
  foreign key (actor_id) references public.profiles (id) on delete set null;
alter table public.transactions drop constraint transactions_created_by_fkey;
alter table public.transactions add constraint transactions_created_by_fkey
  foreign key (created_by) references public.profiles (id) on delete set null;
