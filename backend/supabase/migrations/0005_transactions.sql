-- ============================================================================
-- Quản lý thu chi: các khoản thu THÊM (ngoài tiền phòng đã có trong booking)
-- và các khoản chi (điện, nước, sửa chữa...). Không lưu lại tiền phòng ở đây
-- - doanh thu tiền phòng luôn tính tự động từ bảng bookings (giá thoả thuận),
-- tránh phải nhập tay 2 lần.
-- Chạy file này trong Supabase Dashboard > SQL Editor (chạy 1 lần).
-- ============================================================================

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('income', 'expense')),
  category text not null,
  amount numeric(12, 0) not null check (amount >= 0),
  occurred_on date not null,
  note text,
  booking_id uuid references public.bookings (id) on delete set null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

comment on table public.transactions is
  'Thu thêm/chi phí ngoài tiền phòng (tiền phòng tính tự động từ bookings)';

create index transactions_occurred_idx on public.transactions (occurred_on);

alter table public.transactions enable row level security;

-- Ai đã đăng nhập cũng xem được (nhân viên đã thấy tiền từng booking rồi,
-- xem thêm báo cáo thu chi tổng không lộ gì mới); chỉ admin được thêm/sửa/xoá.
create policy transactions_select_authenticated on public.transactions
  for select using (auth.uid() is not null);
create policy transactions_admin_insert on public.transactions
  for insert with check (public.is_admin());
create policy transactions_admin_update on public.transactions
  for update using (public.is_admin()) with check (public.is_admin());
create policy transactions_admin_delete on public.transactions
  for delete using (public.is_admin());

grant select, insert, update, delete on public.transactions to authenticated;
grant all on public.transactions to service_role;
