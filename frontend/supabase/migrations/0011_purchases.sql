-- ============================================================================
-- BÁO CÁO MUA HÀNG HẰNG NGÀY: nhân viên/chủ nhà nhập từng phiếu mua hàng
-- (đi chợ, mua vật tư, gas...), mỗi phiếu gồm nhiều món: tên, số lượng,
-- đơn vị, đơn giá. Cuối tháng xem tổng theo ngày; tổng tiền mua hàng được
-- tính vào chi phí ở trang Quản lý thu chi.
--
-- - Ai trong workspace cũng xem và nhập được.
-- - Nhân viên chỉ sửa/xoá được phiếu CỦA MÌNH, nhập TRONG NGÀY HÔM NAY
--   (giờ Việt Nam). Admin sửa/xoá được tất cả.
-- - Tổng tiền phiếu do database tự tính lại từ danh sách món (không tin số
--   gửi lên từ trình duyệt).
-- Chạy file này trong Supabase Dashboard > SQL Editor (chạy 1 lần), sau 0010.
-- ============================================================================

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null default public.current_workspace_id()
    references public.workspaces (id) on delete cascade,
  purchased_on date not null,
  category text not null,
  -- [{ "name": "Thịt lợn", "quantity": 1.5, "unit": "kg", "unit_price": 140000 }]
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 100),
  total numeric(14, 0) not null default 0 check (total >= 0),
  note text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  buyer_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.purchases is
  'Phiếu mua hàng hằng ngày (nhiều món/phiếu); tổng tiền tự tính từ items';

create index purchases_workspace_date_idx on public.purchases (workspace_id, purchased_on);

-- Tự tính tổng tiền = Σ làm tròn(số lượng × đơn giá) của từng món.
create or replace function public.purchases_compute_total()
returns trigger
language plpgsql
as $$
begin
  select coalesce(sum(round(
           coalesce((i->>'quantity')::numeric, 0) * coalesce((i->>'unit_price')::numeric, 0)
         )), 0)
    into new.total
    from jsonb_array_elements(new.items) as i;
  new.updated_at := now();
  return new;
end;
$$;

create trigger purchases_compute_total
  before insert or update on public.purchases
  for each row execute function public.purchases_compute_total();

-- Phiếu nhân viên còn được sửa: của chính mình và tạo trong hôm nay (giờ VN).
create or replace function public.purchase_editable_by_me(p_created_by uuid, p_created_at timestamptz)
returns boolean
language sql
stable
as $$
  select public.is_admin()
      or (
        p_created_by = auth.uid()
        and (p_created_at at time zone 'Asia/Ho_Chi_Minh')::date
            = (now() at time zone 'Asia/Ho_Chi_Minh')::date
      );
$$;

alter table public.purchases enable row level security;

create policy purchases_select on public.purchases
  for select using (workspace_id = public.current_workspace_id());

create policy purchases_insert on public.purchases
  for insert with check (
    workspace_id = public.current_workspace_id()
    and created_by = auth.uid()
  );

create policy purchases_update on public.purchases
  for update using (
    workspace_id = public.current_workspace_id()
    and public.purchase_editable_by_me(created_by, created_at)
  )
  with check (workspace_id = public.current_workspace_id());

create policy purchases_delete on public.purchases
  for delete using (
    workspace_id = public.current_workspace_id()
    and public.purchase_editable_by_me(created_by, created_at)
  );

-- Chỉ cho sửa nội dung phiếu; người tạo / thời điểm tạo / workspace cố định.
revoke all on public.purchases from anon, authenticated;
grant select, delete on public.purchases to authenticated;
grant insert (purchased_on, category, items, note, buyer_name) on public.purchases to authenticated;
grant update (purchased_on, category, items, note) on public.purchases to authenticated;
grant all on public.purchases to service_role;
