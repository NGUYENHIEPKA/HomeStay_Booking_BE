-- ============================================================================
-- Đồng bộ lịch với Booking.com/Airbnb qua link iCal (một chiều: chỉ ĐỌC lịch
-- bên ngoài để tự chặn ngày trong app này, KHÔNG ghi ngược lại 2 nền tảng đó
-- - việc đó cần tài khoản đối tác/API riêng, ngoài phạm vi Đợt 1-2).
-- Mỗi chỗ ở gắn với đúng 1 link iCal (Airbnb/Booking.com xuất theo từng
-- phòng/listing).
-- Chạy file này trong Supabase Dashboard > SQL Editor (chạy 1 lần).
-- ============================================================================

alter table public.units add column ical_url text;

alter table public.bookings
  add column external_source text,
  add column external_uid text;

comment on column public.bookings.external_source is
  'null = booking nhập tay trong app; "ical" = tự tạo từ đồng bộ Airbnb/Booking.com';
comment on column public.bookings.external_uid is
  'Mã sự kiện (UID) lấy từ file iCal ngoài, dùng để tránh nhập trùng khi đồng bộ lại';

-- 1 sự kiện ngoài chỉ tạo ra đúng 1 booking mirror trong app (tránh đồng bộ
-- lặp lại nhiều lần tạo trùng); chỉ áp dụng cho booking có external_uid.
create unique index bookings_external_uid_idx on public.bookings (external_uid)
  where external_uid is not null;
