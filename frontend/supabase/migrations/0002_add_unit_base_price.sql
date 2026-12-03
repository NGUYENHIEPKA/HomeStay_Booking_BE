-- ============================================================================
-- Thêm giá niêm yết (base_price) cho từng chỗ ở.
-- Đây là giá tham khảo hiển thị cho nhân viên và trả về cho bot tra phòng
-- trống (/api/public/availability) - KHÔNG dùng để tự động tính "Giá thoả
-- thuận" của từng booking (booking vẫn nhập tay giá riêng như trước).
-- Chạy file này trong Supabase Dashboard > SQL Editor sau khi đã chạy
-- 0001_init.sql.
-- ============================================================================

alter table public.units
  add column base_price numeric(12, 0) not null default 0;

comment on column public.units.base_price is 'Giá niêm yết/đêm - tham khảo, không tự áp vào booking';
