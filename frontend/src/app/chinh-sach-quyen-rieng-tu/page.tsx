export const metadata = { title: "Chính sách quyền riêng tư - My booking" };

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-6 text-slate-800">
      <h1 className="text-2xl font-bold">Chính sách quyền riêng tư</h1>
      <p className="text-sm text-slate-500">Ứng dụng &quot;My booking&quot; - cập nhật 29/10/2026</p>

      <p>
        Ứng dụng My booking là công cụ quản lý đặt phòng và vận hành dành cho chủ và nhân viên homestay, khách sạn. Mỗi
        homestay có không gian dữ liệu riêng, tách biệt hoàn toàn với homestay khác. Ứng dụng không dành cho khách lưu trú
        và không hiển thị quảng cáo.
      </p>

      <h2 className="text-lg font-semibold">1. Thông tin chúng tôi lưu</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Tài khoản nhân viên: họ tên, địa chỉ email đăng nhập, vai trò (chủ/nhân viên).</li>
        <li>
          Thông tin đặt phòng do chủ/nhân viên nhập: tên khách, số điện thoại, ngày ở, số khách, tiền cọc, giá, ghi chú.
        </li>
        <li>Dữ liệu vận hành: việc cần làm hằng ngày, trạng thái dọn phòng, thu chi.</li>
        <li>Mã thiết bị (token) để gửi thông báo nhắc việc tới điện thoại của người dùng.</li>
      </ul>

      <h2 className="text-lg font-semibold">2. Mục đích sử dụng</h2>
      <p>
        Chỉ để vận hành homestay: quản lý đặt phòng, nhắc việc, thông báo cho chủ và nhân viên, thống kê. Chúng tôi không
        bán, cho thuê hay chia sẻ dữ liệu cho mục đích quảng cáo.
      </p>

      <h2 className="text-lg font-semibold">3. Dịch vụ bên thứ ba xử lý dữ liệu</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Supabase: lưu trữ cơ sở dữ liệu và đăng nhập.</li>
        <li>Vercel: máy chủ chạy ứng dụng.</li>
        <li>Google Firebase Cloud Messaging: gửi thông báo đẩy.</li>
        <li>
          OpenAI: trợ lý AI trả lời câu hỏi về công việc trong ngày. Nội dung gửi đi là tóm tắt việc cần làm; số điện thoại
          khách không được gửi cho dịch vụ AI.
        </li>
      </ul>

      <h2 className="text-lg font-semibold">4. Bảo mật</h2>
      <p>
        Dữ liệu được truyền qua kết nối mã hóa HTTPS. Dữ liệu của mỗi homestay được cô lập: chỉ người trong homestay đó
        (chủ và nhân viên tham gia bằng mã mời) mới xem được, và quyền xem phụ thuộc vai trò.
      </p>

      <h2 className="text-lg font-semibold">5. Quyền của bạn và xóa dữ liệu</h2>
      <p>
        Bạn có thể tự xóa tài khoản ngay trong ứng dụng: bấm vào tên của bạn ở góc trên → &quot;Xoá tài khoản của tôi&quot; (hướng dẫn chi tiết: <a className="underline" href="/xoa-tai-khoan">/xoa-tai-khoan</a>). Nếu bạn là
        quản trị viên duy nhất, toàn bộ dữ liệu homestay sẽ bị xóa vĩnh viễn; nếu không, chỉ tài khoản của bạn bị xóa. Bạn
        cũng có thể gửi yêu cầu xem, sửa hoặc xóa dữ liệu qua email liên hệ bên dưới, chúng tôi xử lý trong vòng 30 ngày.
        Khách lưu trú muốn xóa thông tin đặt phòng của mình có thể liên hệ chủ homestay nơi họ đã đặt.
      </p>

      <h2 className="text-lg font-semibold">6. Liên hệ</h2>
      <p>
        {CONTACT_EMAIL ? (
          <>
            Email: <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </>
        ) : (
          "Liên hệ chủ homestay nơi bạn làm việc, hoặc đơn vị vận hành My booking."
        )}
      </p>
    </main>
  );
}
