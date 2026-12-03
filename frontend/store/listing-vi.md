# Thông tin trang CH Play (copy dán vào Play Console)

**Tên gói (package):** vn.mybooking.app (không đổi được sau khi tải lên)
**Tên app (≤30 ký tự):** My booking

**Mô tả ngắn (≤80 ký tự):**
Quản lý đặt phòng, dọn phòng, nhắc việc cho homestay và khách sạn nhỏ.

**Mô tả đầy đủ:**
My booking giúp chủ và nhân viên homestay, khách sạn nhỏ quản lý đặt phòng và việc vận hành hằng ngày ngay trên điện thoại.

• Đăng ký miễn phí: tạo homestay của bạn trong 1 phút, thêm phòng/bungalow/lều tuỳ ý.
• Mời nhân viên bằng mã mời; phân quyền chủ và nhân viên. Dữ liệu mỗi homestay tách biệt hoàn toàn.
• Đặt phòng: lịch theo từng chỗ ở, chống đặt trùng, tiền cọc, giá thoả thuận, nguồn khách.
• Nhận - trả phòng: khách đến và đi trong ngày, đánh dấu nhận/trả.
• Dọn phòng: chỗ nào cần dọn, đã dọn xong.
• Việc hôm nay: tự tính từ booking (đón khách, chuẩn bị phòng, bữa sáng, bữa tối nếu có phục vụ) kèm việc lặp lại hằng tuần.
• Thông báo đẩy nhắc việc: bản tin 7:00 sáng, nhắc trưa, chiều, tối.
• Trợ lý AI: hỏi nhanh "hôm nay cần làm gì", "mai chuẩn bị gì".
• Thu chi, công nợ và tiền cọc, khách quen, xuất dữ liệu ra Excel.
• Đồng bộ lịch Airbnb/Booking.com (iCal) để tránh trùng phòng.
• API riêng cho bot Zalo/Telegram tra phòng trống và tạo booking.

Ứng dụng dành cho người kinh doanh lưu trú, không dành cho khách đặt phòng.

**Danh mục:** Kinh doanh (Business)
**Email liên hệ (bắt buộc):** <điền email của anh>
**Link chính sách quyền riêng tư:** https://homestay-booking-beta.vercel.app/chinh-sach-quyen-rieng-tu
**Link xoá tài khoản (mục Data safety → Data deletion):** https://homestay-booking-beta.vercel.app/xoa-tai-khoan

## Bảng "An toàn dữ liệu" (Data safety) - trả lời
- Thu thập dữ liệu: Có. Mã hoá khi truyền: Có (HTTPS).
- Người dùng có thể yêu cầu xoá dữ liệu: Có — xoá trong app (bấm tên ở góc trên → Xoá tài khoản của tôi) hoặc theo link xoá tài khoản ở trên.
- Loại dữ liệu thu thập (tất cả: bắt buộc, dùng cho "Chức năng ứng dụng" + "Quản lý tài khoản", KHÔNG dùng quảng cáo, KHÔNG bán):
  - Thông tin cá nhân → Tên, Địa chỉ email (tài khoản); Số điện thoại (thông tin khách đặt phòng do người dùng nhập).
  - Thông tin tài chính → "Thông tin tài chính khác" (tiền cọc, giá phòng, thu chi do người dùng nhập).
  - Mã nhận dạng thiết bị hoặc mã khác → token thông báo đẩy.
  - Tin nhắn trong app → Không. Vị trí, danh bạ, ảnh, lịch sử duyệt web → Không.
- Chia sẻ dữ liệu: Không chia sẻ (Supabase, Vercel, Firebase, OpenAI là nhà cung cấp dịch vụ xử lý hộ → theo định nghĩa của Google không tính là "chia sẻ").

## Xếp hạng nội dung (Content rating)
Danh mục: "Tiện ích, Năng suất, Giao tiếp hoặc Khác". Trả lời "Không" cho mọi câu về bạo lực, tình dục, ngôn ngữ thô tục, chất cấm, cờ bạc. Người dùng có tương tác với nhau: Không (chỉ trong nhóm nội bộ). Chia sẻ vị trí: Không. Mua hàng kỹ thuật số: Không. → Mọi lứa tuổi (3+).

## Đối tượng mục tiêu & nội dung
- Độ tuổi mục tiêu: 18 trở lên. Không hấp dẫn trẻ em.
- Quảng cáo: Không có. Ứng dụng tin tức: Không. Ứng dụng y tế/tài chính: Không. Chính phủ: Không.
- Quyền nhạy cảm: chỉ xin quyền Thông báo (POST_NOTIFICATIONS).

## Quyền truy cập ứng dụng (App access) cho người duyệt
Chọn "Toàn bộ hoặc một phần chức năng bị hạn chế" → thêm hướng dẫn:
"Mở app → màn hình Đăng nhập. Người duyệt có thể tự bấm 'Đăng ký' → 'Tôi là chủ' để tạo homestay thử, hoặc dùng tài khoản: <email> / <mật khẩu>."
(Anh tự đăng ký 1 homestay demo, ví dụ "Homestay Demo" với email riêng, thêm vài chỗ ở và booking mẫu rồi điền vào đây. Không dùng tài khoản Trên Tầng Mây.)

## Ghi chú phát hành (bản 1.0)
Bản đầu tiên: đặt phòng, dọn phòng, việc hôm nay, thông báo nhắc việc, trợ lý AI, mời nhân viên bằng mã.

## Ảnh chụp màn hình (tối thiểu 2, nên 4–6, tỉ lệ dọc)
Chụp trên tài khoản "Homestay Demo" (không lộ khách thật): Trang chính, Đặt phòng (lịch), Việc hôm nay, Trợ lý AI, Đăng ký.

## Thử nghiệm kín bắt buộc (tài khoản cá nhân mới)
12 người thử ≥14 ngày liên tục trước khi được phát hành chính thức. Thêm email Gmail của 12 người vào danh sách thử nghiệm kín, gửi họ link tham gia.
