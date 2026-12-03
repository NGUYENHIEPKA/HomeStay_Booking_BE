// Dịch lỗi Postgres thường gặp khi thao tác booking sang câu tiếng Việt dễ
// hiểu cho người dùng cuối. Dùng chung cho mọi nơi tạo/sửa booking (đặt
// phòng thường, nhập dữ liệu lịch sử...) để thông báo lỗi nhất quán.
export function friendlyBookingDbError(error: { code?: string; message: string } | null): string {
  if (!error) return "Lỗi không xác định.";
  if (error.code === "23P01") {
    return "Chỗ ở đã có khách trong khoảng ngày này. Vui lòng chọn chỗ khác hoặc đổi ngày.";
  }
  return "Có lỗi xảy ra: " + error.message;
}
