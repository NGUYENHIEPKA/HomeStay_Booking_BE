-- ============================================================================
-- Cấp lại quyền truy cập các bảng trong schema public cho các "vai trò"
-- chuẩn của Supabase (anon, authenticated, service_role).
--
-- Vì sao cần file này: khoá service_role (dùng ở server để quản lý tài
-- khoản nhân viên) đúng ra phải bỏ qua mọi giới hạn, nhưng nếu quyền GRANT
-- cơ bản ở tầng bảng bị thiếu, Postgres sẽ chặn ngay từ đầu với lỗi
-- "permission denied for table ..." trước khi RLS kịp xét tới. Việc cấp
-- quyền dưới đây không làm giảm an toàn dữ liệu - các luật RLS đã tạo ở
-- 0001_init.sql vẫn quyết định ai xem/sửa được dòng dữ liệu nào như cũ.
--
-- Chạy file này trong Supabase Dashboard > SQL Editor (chạy 1 lần).
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
