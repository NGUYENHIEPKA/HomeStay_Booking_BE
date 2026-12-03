# Quản lý Homestay — Đợt 1

Web app quản lý đặt phòng (booking) cho homestay, giao diện tiếng Việt, ưu tiên
dùng trên điện thoại Android (Chrome), dùng tốt trên máy tính, có thể **Thêm
vào màn hình chính** để dùng như app (PWA).

## 1. Ứng dụng dùng công nghệ gì, tốn bao nhiêu tiền?

| Thành phần | Dùng gì | Chi phí |
|---|---|---|
| Giao diện web (frontend) | Next.js, host trên **Vercel** | Miễn phí (gói Hobby) |
| Cơ sở dữ liệu + Đăng nhập tài khoản | **Supabase** (Postgres) | Miễn phí (gói Free) |

Với quy mô 13 chỗ ở và vài nhân viên, dữ liệu và lượng truy cập rất nhỏ so với
giới hạn của gói miễn phí, nên **Đợt 1 gần như không tốn phí vận hành**. Nếu
sau này homestay phát triển lớn hơn nhiều, có thể nâng cấp gói trả phí của
Supabase/Vercel mà không cần viết lại ứng dụng.

## 2. Chuẩn bị tài khoản Supabase (một lần duy nhất)

1. Vào [supabase.com](https://supabase.com), đăng ký tài khoản miễn phí, bấm
   **New project**. Đặt tên project (ví dụ `homestay-booking`), đặt mật khẩu
   database (lưu lại mật khẩu này), chọn khu vực gần Việt Nam (Singapore).
2. Sau khi project tạo xong, vào mục **SQL Editor** (bên trái) → **New query**.
3. Mở lần lượt từng file trong thư mục
   [`supabase/migrations/`](./supabase/migrations/) theo đúng thứ tự số
   (`0001_init.sql`, rồi `0002_...`, rồi `0003_...`, ...), copy toàn bộ nội
   dung từng file, dán vào SQL Editor, bấm **Run** — xong file này mới sang
   file tiếp theo. File `0001_init.sql` tạo toàn bộ bảng dữ liệu, 13 chỗ ở
   mặc định, 5 nguồn khách mặc định, và các luật bảo mật theo vai trò; các
   file sau bổ sung/sửa nhỏ. Nếu app báo lỗi kiểu "permission denied" hay
   "column ... does not exist", khả năng cao là còn thiếu 1 file migration
   chưa chạy — kiểm tra lại thư mục này.
4. Vào **Project Settings → API**, ghi lại 3 giá trị sau (sẽ dùng ở bước 3):
   - `Project URL`
   - `anon public` key
   - `service_role` key (⚠️ giữ bí mật tuyệt đối, không chia sẻ, không đưa lên
     GitHub — đây là chìa khoá toàn quyền vào dữ liệu)
5. Tắt xác nhận email để tạo tài khoản nhân viên dễ dàng hơn: vào
   **Authentication → Sign In / Providers → Email**, tắt "Confirm email" (vì
   tài khoản do Admin tạo trong app, không cần khách tự đăng ký).

### Tạo tài khoản Admin đầu tiên

Ứng dụng không có trang "đăng ký" — tài khoản đầu tiên phải tạo thủ công một
lần trong Supabase:

1. Vào **Authentication → Users → Add user → Create new user**. Nhập email và
   mật khẩu cho chủ homestay, tích **Auto Confirm User**.
2. Vào **Table Editor → profiles → Insert row**. Điền:
   - `id`: copy đúng `User UID` của tài khoản vừa tạo (xem trong Authentication → Users)
   - `full_name`: tên chủ homestay
   - `role`: `admin`
3. Từ nay, dùng email/mật khẩu này để đăng nhập vào app với quyền Admin, và
   có thể vào **Quản lý tài khoản** trong app để tạo tài khoản cho nhân viên
   khác (không cần thao tác tay trong Supabase nữa).

## 3. Chạy thử trên máy tính (local)

Yêu cầu: đã cài [Node.js](https://nodejs.org) bản 20 trở lên.

```bash
npm install
cp .env.example .env.local
```

Mở file `.env.local`, điền 3 giá trị lấy ở bước 2.4:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

Chạy ứng dụng:

```bash
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`, đăng nhập bằng tài khoản Admin đã
tạo ở bước 2.

## 4. Đưa lên mạng (deploy) với Vercel

1. Đưa code lên GitHub (repository riêng, có thể để private).
2. Vào [vercel.com](https://vercel.com), đăng nhập bằng GitHub, bấm
   **Add New → Project**, chọn repository này.
3. Ở bước cấu hình, mở **Environment Variables**, thêm đúng 3 biến giống file
   `.env.local` ở bước 3 (dán giá trị thật của Supabase).
4. Bấm **Deploy**. Sau 1–2 phút, Vercel cấp cho một địa chỉ dạng
   `https://ten-du-an.vercel.app` — đây là địa chỉ web chính thức, dùng lâu
   dài, có HTTPS sẵn.
5. Mỗi khi code trên GitHub thay đổi (commit/push), Vercel tự động build và
   cập nhật lại trang web.

**Vì sao có file `vercel.json`:** file này ghim máy chủ Vercel chạy tại
Singapore (`sin1`) - khu vực gần Việt Nam và gần Supabase nhất (project
Supabase cũng ở Singapore, xem tại Supabase Dashboard → Settings → General →
Project region). Nếu không ghim, Vercel có thể chạy ở Mỹ, khiến mỗi lần bấm
trong app phải đi vòng qua Mỹ trước khi tới Supabase, gây chậm rõ rệt (chờ
1-2 giây mỗi thao tác). Không cần chỉnh gì thêm, chỉ cần deploy lại là app
sẽ nhanh hơn.

## 5. Thêm vào màn hình chính điện thoại (PWA)

**Trên Android (Chrome):**
1. Mở địa chỉ web của app bằng Chrome.
2. Bấm menu (⋮) góc trên phải → **Thêm vào màn hình chính** (hoặc Chrome sẽ tự
   gợi ý "Cài đặt ứng dụng").
3. Từ nay có icon riêng ngoài màn hình chính, mở lên chạy như app, không có
   thanh địa chỉ trình duyệt.

**Trên máy tính (Chrome/Edge):** bấm icon "Cài đặt" (hình màn hình có mũi tên)
ở cuối thanh địa chỉ.

## 6. Vai trò người dùng

- **Quản trị viên (Admin)**: toàn quyền, thêm/sửa được thông tin tất cả booking,
  và là người duy nhất vào được **Quản lý tài khoản**, **Quản lý hệ thống**,
  **Lịch sử thay đổi**.
- **Nhân viên**: thêm/sửa/xoá booking, xem tiền của booking, dùng các màn
  Trang chính, Đặt phòng, Thuê - trả phòng, Dọn phòng. Không thấy mục Quản lý.

Admin khoá tài khoản nhân viên trong **Quản lý tài khoản**; tài khoản bị khoá
sẽ không đăng nhập được nữa (không cần xoá dữ liệu người đó).

## 7. Cấu trúc màn hình đã làm ở Đợt 1

- **Trang chính**: khách đến hôm nay, khách đi hôm nay, chỗ cần dọn.
- **Đặt phòng**: lịch dạng bảng (hàng = chỗ ở, cột = ngày), bấm ô trống để
  thêm booking mới, bấm vào thanh booking để sửa. Nút **+** nổi để thêm nhanh.
- **Thuê - trả phòng**: danh sách booking đang chờ nhận/trả phòng, bấm 1 nút
  để chuyển trạng thái.
- **Dọn phòng**: danh sách chỗ vừa trả phòng cần dọn, bấm "Đã dọn" khi xong.
- **Quản lý tài khoản** *(Admin)*: thêm nhân viên, khoá/mở khoá, đổi mật khẩu.
- **Quản lý hệ thống** *(Admin)*: sửa tên 13 chỗ ở, thêm/sửa/ẩn nguồn khách,
  gắn link iCal Airbnb/Booking.com cho từng chỗ - xem chi tiết ở mục 14.
- **Quản lý thu chi** *(Admin)*: xem doanh thu theo tháng, nhập khoản thu/chi
  thêm - xem chi tiết ở mục 12.
- **Lịch sử thay đổi** *(Admin)*: ai sửa/xoá booking nào, lúc nào (ghi tự động).
- **Nhập dữ liệu lịch sử** *(Admin)*: dán hàng loạt booking cũ từ Google
  Sheets/Excel để nhập nhanh - xem chi tiết ở mục 13.

## 8. Chưa làm ở Đợt 1

Tất cả các mục đã hẹn ban đầu đều đã có (thông báo đẩy, quản lý thu chi, nhập
dữ liệu lịch sử, đồng bộ Booking.com/Airbnb qua iCal - xem mục 14 để biết rõ
đây là đồng bộ 1 chiều, không phải tích hợp API đối tác đầy đủ). Cấu trúc dữ
liệu vẫn để mở, có thể mở rộng thêm sau này mà không cần đổi lại từ đầu.

## 9. Cấu trúc thư mục (cho người sau muốn chỉnh sửa code)

```
src/app/(app)/        Các trang chính sau khi đăng nhập
src/app/dang-nhap/    Trang đăng nhập
src/components/       Giao diện dùng lại (form booking, lịch, điều hướng...)
src/lib/               Kết nối Supabase, hàm truy vấn dữ liệu dùng chung
supabase/migrations/   Câu lệnh SQL tạo cấu trúc cơ sở dữ liệu
```

## 10. Tích hợp bot tra phòng trống (Zalo, OpenClaw, n8n...)

App có sẵn một "cổng dữ liệu" (API) để bot chat tự động (trên Zalo hoặc nơi
khác) tra cứu nhanh chỗ nào còn trống theo ngày, giúp tư vấn khách chính xác
mà không lo trùng lịch. Cổng này dùng được với **bất kỳ nền tảng bot nào có
thể gọi địa chỉ web (HTTP)** - OpenClaw, n8n, Make, hay bot tự viết.

### Bật tính năng này

1. Vào Supabase → SQL Editor, chạy file
   [`supabase/migrations/0002_add_unit_base_price.sql`](./supabase/migrations/0002_add_unit_base_price.sql)
   (chỉ cần chạy 1 lần) để thêm cột giá niêm yết cho từng chỗ ở.
2. Vào app → **Quản lý → Quản lý hệ thống**, bấm "Sửa" từng chỗ ở để nhập
   **Giá niêm yết/đêm** (giá tham khảo hiển thị cho nhân viên và trả lời bot -
   mỗi booking vẫn nhập tay Giá thoả thuận riêng như trước, không tự tính).
3. Tự đặt một chuỗi bí mật bất kỳ (càng dài càng khó đoán), ví dụ:
   `jPWUDGHN6QOfar_HmO6130b8SmhqRZa3` (đổi lại chuỗi khác của riêng bạn).
4. Thêm biến môi trường `BOT_API_KEY` = chuỗi đó, cả ở file `.env.local`
   (chạy local) lẫn ở Vercel → Settings → Environment Variables (deploy
   thật) → Redeploy lại sau khi thêm.

### Tự kiểm tra nhanh bằng trình duyệt

Dán thẳng link sau vào Chrome (điện thoại hoặc máy tính đều được), thay
`ten-web-cua-ban` và `CHUOI_BI_MAT` bằng giá trị thật của bạn:

```
https://ten-web-cua-ban.vercel.app/api/public/availability?check_in=2026-09-20&key=CHUOI_BI_MAT
```

Nếu đúng, trình duyệt sẽ hiện ra đoạn chữ dạng JSON liệt kê từng chỗ ở kèm
`available` (còn trống hay không) và `base_price` (giá niêm yết). Nếu hiện
`{"error":"Không có quyền truy cập."}` thì `CHUOI_BI_MAT` sai hoặc bạn chưa
thêm biến `BOT_API_KEY` trên Vercel.

### Cách bot gọi vào

```
GET https://ten-web-cua-ban.vercel.app/api/public/availability?check_in=2026-09-20&check_out=2026-09-21
Header: x-api-key: <chuỗi bí mật ở trên>
```

Nếu nền tảng bot không hỗ trợ thêm header tuỳ ý, có thể thay bằng tham số
`?key=<chuỗi bí mật>` trên đường dẫn như cách tự kiểm tra ở trên.

- `check_in` (bắt buộc): ngày khách hỏi, dạng `yyyy-mm-dd`.
- `check_out` (không bắt buộc): nếu bỏ trống, tự hiểu là ở 1 đêm (check_in + 1 ngày).

Kết quả trả về (dạng JSON):

```json
{
  "check_in": "2026-09-20",
  "check_out": "2026-09-21",
  "total_units": 13,
  "available_count": 10,
  "units": [
    { "id": "...", "name": "Bungalow 1", "available": true, "base_price": 500000 },
    { "id": "...", "name": "Bungalow 2", "available": false, "base_price": 500000 }
  ]
}
```

Chỉ trả về tên chỗ ở, còn trống hay không, và **giá niêm yết** - không lộ tên
khách, số điện thoại, hay giá thoả thuận riêng của từng booking, để bảo vệ
thông tin khách hàng.

Trong OpenClaw/n8n, bạn cấu hình một bước "Gọi HTTP" (HTTP Request) trỏ đến
địa chỉ trên, gắn header `x-api-key`, rồi dùng kết quả trả về để bot trả lời
khách trên Zalo. Cấu hình chi tiết tuỳ theo giao diện của từng nền tảng.

## 11. Thông báo đẩy (push notification)

App tự gửi thông báo ra ngoài (kể cả khi không mở app) tới mọi tài khoản
admin/nhân viên đã bật, khi:

- Có **booking mới**.
- Khách **nhận phòng**, **trả phòng**, hoặc booking bị **huỷ**.
- Mỗi sáng **7:00** (giờ Việt Nam): nhắc danh sách khách **nhận/trả phòng
  trong ngày hôm đó** (kể cả khi không có ai vừa thao tác gì).

### Bật tính năng này (làm 1 lần)

1. Vào Supabase → SQL Editor, chạy file
   [`supabase/migrations/0004_push_subscriptions.sql`](./supabase/migrations/0004_push_subscriptions.sql)
   để tạo bảng lưu đăng ký nhận thông báo.
2. Cần một cặp khoá VAPID (khoá riêng cho việc gửi thông báo, mỗi app tạo 1
   lần duy nhất). Cặp khoá này **không lưu trong code** (để tránh lộ bí mật
   nếu GitHub bị công khai) - xin lấy 2 giá trị `Public Key`/`Private Key` từ
   người hỗ trợ kỹ thuật đã tạo sẵn cho app này (đã gửi riêng, không đăng ở
   đây), hoặc tự tạo cặp mới bằng lệnh `npx web-push generate-vapid-keys`
   nếu có người biết dùng máy tính hỗ trợ.
3. Vào Vercel → project → **Settings → Environment Variables**, thêm 3 biến:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = giá trị `Public Key` ở bước 2.
   - `VAPID_PRIVATE_KEY` = giá trị `Private Key` ở bước 2 (⚠️ giữ bí mật tuyệt
     đối, giống `SUPABASE_SERVICE_ROLE_KEY`).
   - `VAPID_SUBJECT` = `mailto:` kèm email liên hệ thật của bạn, ví dụ
     `mailto:ban@vi-du.com` (không bắt buộc phải là email thật, nhưng nên có).
4. Thêm 1 biến nữa để bảo vệ lịch nhắc nhở buổi sáng - tự đặt 1 chuỗi bí mật
   bất kỳ (giống cách đặt `BOT_API_KEY` ở mục 10), ví dụ:

   ```
   CRON_SECRET=doi-thanh-chuoi-bi-mat-rieng-cua-ban
   ```

   Vercel sẽ tự động đính kèm đúng chuỗi này mỗi khi gọi lịch nhắc nhở hàng
   ngày, không cần cấu hình gì thêm.
5. Bấm **Redeploy** trên Vercel để áp dụng các biến môi trường vừa thêm
   (giống các lần thêm biến môi trường trước đây).

### Cách dùng trên điện thoại/máy tính

Sau khi đăng nhập, ở góc trên bên phải màn hình có nút chuông:

- 🔕 = chưa bật thông báo trên thiết bị này - bấm vào, trình duyệt sẽ hỏi
  quyền "Cho phép thông báo" → chọn **Cho phép**.
- 🔔 = đã bật - bấm lại để tắt trên riêng thiết bị đó.

Mỗi người bật riêng trên từng thiết bị của mình (điện thoại, máy tính...);
tắt/bật trên máy này không ảnh hưởng thiết bị khác. Nếu lỡ chọn "Chặn" lúc
trình duyệt hỏi, phải vào phần cài đặt trang web của trình duyệt (biểu tượng
ổ khoá cạnh địa chỉ web) để bật lại quyền thông báo cho web này.

## 12. Quản lý thu chi

Vào **Quản lý → Quản lý thu chi** (chỉ Admin thấy mục này) để xem báo cáo
thu chi theo từng tháng, chuyển tháng bằng nút **‹ ›**.

- **Doanh thu phòng**: tự động cộng **Giá thoả thuận** của mọi booking (trừ
  booking đã huỷ) có **ngày nhận phòng** rơi vào tháng đang xem - không cần
  nhập lại, vì tiền phòng đã có sẵn trong từng booking rồi.
- **Thu khác**: các khoản thu thêm ngoài tiền phòng (bán đồ ăn/uống, cho thuê
  xe...) - bấm **"+ Thêm"** để nhập tay.
- **Chi phí**: điện nước, sửa chữa, lương nhân viên... cũng nhập tay tương tự,
  chọn **"Khoản chi"** thay vì "Khoản thu".
- **Mua hàng**: tổng các phiếu mua hàng trong tháng (xem mục "Báo cáo mua
  hàng hằng ngày" ngay dưới), tự cộng vào, không cần nhập lại.
- **Lợi nhuận** = (Doanh thu phòng + Thu khác) − Chi phí khác − Mua hàng.

Bấm vào 1 dòng trong danh sách để sửa, bấm dấu **✕** để xoá. Chỉ Admin thêm/
sửa/xoá được; Nhân viên xem được báo cáo nhưng không sửa được (đã thấy tiền
từng booking sẵn rồi nên xem thêm báo cáo tổng không lộ thông tin gì mới).

Cần chạy 1 lần: file
[`supabase/migrations/0005_transactions.sql`](./supabase/migrations/0005_transactions.sql)
trong Supabase SQL Editor.

### Báo cáo mua hàng hằng ngày

Vào **Mua hàng** (thẻ "🛒 Nhập mua hàng hôm nay" ở Trang chính, hoặc menu bên
trái trên máy tính). Ai trong homestay cũng nhập được:

1. Bấm **"+ Nhập phiếu"**, chọn ngày mua và nhóm hàng (Đồ ăn, Vật tư phòng,
   Gas...).
2. Nhập từng món: tên, số lượng (gõ được số lẻ như `1,5`), đơn vị, đơn giá.
   App tự tính thành tiền từng món và tổng phiếu.
3. Bấm **"Lưu phiếu"**.

Trang Mua hàng hiện tổng tiền mua của tháng, số ngày có mua, trung bình mỗi
ngày và **tổng theo từng ngày** (bấm vào ngày để xem các phiếu và từng món).
Nhân viên chỉ sửa/xoá được phiếu của mình nhập trong hôm nay; Admin sửa/xoá
được tất cả.

Cần chạy 1 lần: file
[`supabase/migrations/0011_purchases.sql`](./supabase/migrations/0011_purchases.sql)
trong Supabase SQL Editor (sau file 0010).

## 13. Nhập dữ liệu lịch sử

Vào **Quản lý → Nhập dữ liệu lịch sử** (chỉ Admin) để nhập hàng loạt booking
cũ (trước khi dùng app) từ Google Sheets/Excel, không cần gõ tay từng cái.

**Cách làm:**

1. Trong Google Sheets/Excel, tạo đúng 12 cột theo thứ tự app yêu cầu (xem
   danh sách ngay trong trang "Nhập dữ liệu lịch sử" khi mở lên): Tên khách,
   SĐT, Ngày nhận, Ngày trả, Tiền cọc, Giá thoả thuận, Người lớn, Trẻ em,
   Chỗ ở, Nguồn khách, Ghi chú, Trạng thái.
2. Cột **"Chỗ ở"** phải đúng tên chỗ ở đã có trong **Quản lý hệ thống** (nếu
   1 booking ở nhiều chỗ, cách nhau bằng dấu `;`).
3. Bôi đen vùng dữ liệu (không cần dòng tiêu đề), bấm **Copy** (Ctrl+C).
4. Vào app, dán (Ctrl+V) vào ô nhập, bấm **"Xem trước"** - app kiểm tra từng
   dòng, báo rõ dòng nào lỗi (sai ngày, sai tên chỗ ở...) để bạn sửa lại
   trong Sheets rồi copy/dán lại.
5. Khi các dòng đã hợp lệ, bấm **"Nhập ... booking hợp lệ"**. App tự bỏ qua
   dòng lỗi, chỉ nhập những dòng đúng, báo kết quả rõ ràng sau khi xong.

Lưu ý: cột trống vẫn phải dán đúng vị trí (giữ nguyên khoảng cách giữa các
cột khi copy từ Sheets/Excel, đừng gõ tay lại vì dễ lệch cột). Mặc định nếu
bỏ trống cột "Trạng thái", app tự hiểu là **"Đã trả phòng"** (dữ liệu cũ coi
như đã hoàn tất).

## 14. Đồng bộ với Booking.com/Airbnb (qua link iCal)

**Quan trọng - đọc kỹ trước khi dùng:** đây là đồng bộ **1 chiều, chỉ ĐỌC**
lịch từ Airbnb/Booking.com về app này để tự chặn ngày, tránh trùng lịch giữa
các kênh. App **không** ghi ngược lại 2 nền tảng đó (tức là khách đặt trực
tiếp qua app này sẽ **không** tự động chặn ngày bên Airbnb/Booking.com - bạn
vẫn cần tự vào Airbnb/Booking.com chặn ngày thủ công khi có khách đặt trực
tiếp). Đồng bộ đầy đủ 2 chiều cần tài khoản đối tác/API chính thức do
Airbnb/Booking.com cấp, ngoài khả năng tự thực hiện được.

### Cách bật cho 1 chỗ ở

1. Lấy link iCal xuất từ Airbnb hoặc Booking.com cho đúng phòng/listing đó:
   - **Airbnb**: đăng nhập tài khoản host → vào lịch (Calendar) của phòng đó
     → **Availability settings** → **Connect to another website** hoặc
     **Export calendar** → copy link dạng
     `https://www.airbnb.com/calendar/ical/...`.
   - **Booking.com**: vào Extranet → **Rates & Availability → Sync calendars**
     → **Export calendar** → copy link dạng `https://ical.booking.com/...`.
2. Vào app → **Quản lý → Quản lý hệ thống**, bấm **"Sửa"** đúng chỗ ở tương
   ứng, dán link vào ô **"Link iCal Airbnb/Booking.com"**, bấm **Lưu**.
3. Mỗi chỗ ở chỉ nhận 1 link (vì Airbnb/Booking.com xuất iCal theo từng
   phòng riêng) - muốn đồng bộ cả 2 kênh cho 1 chỗ ở thì cần làm thêm (ngoài
   phạm vi hiện tại, báo lại nếu cần).

### Cách hoạt động

- Sau khi gắn link, bấm nút **"Đồng bộ ngay"** cạnh chỗ ở đó để chạy thử
  ngay lập tức - app báo rõ số booking mới thêm, số huỷ (do khách huỷ bên
  ngoài), số bỏ qua (do trùng lịch với booking thật trong app - trường hợp
  này ưu tiên giữ booking thật, cần bạn tự kiểm tra lại thủ công).
- App cũng tự động đồng bộ định kỳ qua Vercel Cron (không cần bạn làm gì).
  Lưu ý: gói **Vercel Hobby (miễn phí)** giới hạn lịch chạy tự động tối đa
  **1 lần/ngày** dù cấu hình dày hơn - nếu cần đồng bộ nhanh hơn, bấm
  "Đồng bộ ngay" thủ công, hoặc nâng cấp gói Vercel trả phí.
- Booking tự tạo từ Airbnb/Booking.com hiện tên khách dạng "Khách ngoài
  (...)", không có giá tiền (vì Airbnb/Booking.com không cung cấp qua iCal) -
  chỉ dùng để CHẶN LỊCH, không thay thế việc ghi nhận doanh thu.

Không cần chạy thêm migration riêng cho bước bật/tắt - đã gộp chung trong
[`supabase/migrations/0006_ota_ical_sync.sql`](./supabase/migrations/0006_ota_ical_sync.sql)
(chạy 1 lần trong Supabase SQL Editor như các file khác).

## 15. Lưu ý an toàn dữ liệu

- Không chia sẻ `BOT_API_KEY` công khai (chỉ đưa cho nền tảng bot bạn tự
  cấu hình); ai có chuỗi này đều tra được tình trạng phòng trống.
- Không chia sẻ `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, hay
  `CRON_SECRET` cho bất kỳ ai, không đưa lên GitHub công khai (file
  `.env.local` đã được cấu hình để git bỏ qua). Riêng
  `NEXT_PUBLIC_VAPID_PUBLIC_KEY` không nguy hiểm khi lộ ra (nó vốn được gửi
  công khai tới trình duyệt).
- Mọi thao tác sửa/xoá booking đều được ghi lại tự động trong **Lịch sử thay
  đổi**, kể cả khi thao tác trực tiếp qua giao diện Supabase.
- Nên bật xác thực 2 lớp cho tài khoản Supabase và Vercel của chủ homestay.
