export const metadata = { title: "Xoá tài khoản - My booking" };

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

// Trang công khai (không cần đăng nhập) hướng dẫn xoá tài khoản và dữ liệu,
// theo yêu cầu của Google Play về đường link xoá tài khoản.
export default function XoaTaiKhoanPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-6 text-slate-800">
      <h1 className="text-2xl font-bold">Xoá tài khoản My booking</h1>

      <h2 className="text-lg font-semibold">Cách 1: Tự xoá ngay trong ứng dụng</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Đăng nhập ứng dụng My booking.</li>
        <li>Bấm vào tên của bạn ở góc trên màn hình để mở trang &quot;Tài khoản của tôi&quot;.</li>
        <li>Bấm &quot;Xoá tài khoản của tôi&quot;, gõ XOA để xác nhận, rồi bấm &quot;Xoá vĩnh viễn&quot;.</li>
      </ol>

      <h2 className="text-lg font-semibold">Cách 2: Gửi yêu cầu</h2>
      <p>
        {CONTACT_EMAIL ? (
          <>
            Gửi email tới <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> từ địa chỉ email
            đã đăng ký, tiêu đề &quot;Xoá tài khoản&quot;.
          </>
        ) : (
          <>Liên hệ quản trị viên homestay của bạn hoặc đơn vị vận hành My booking.</>
        )}{" "}
        Chúng tôi xử lý trong vòng 30 ngày.
      </p>

      <h2 className="text-lg font-semibold">Dữ liệu bị xoá</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Tài khoản đăng nhập (email, mật khẩu), họ tên, vai trò và mã thiết bị nhận thông báo.</li>
        <li>
          Nếu bạn là quản trị viên duy nhất của homestay: toàn bộ dữ liệu homestay (chỗ ở, đặt phòng, thông tin khách, thu
          chi, việc vận hành) và tài khoản nhân viên trong homestay đó.
        </li>
        <li>
          Nếu homestay còn quản trị viên khác: chỉ tài khoản của bạn bị xoá; dữ liệu đặt phòng của homestay được giữ lại
          cho quản trị viên còn lại (tên người tạo được bỏ khỏi bản ghi).
        </li>
      </ul>
      <p>Dữ liệu bị xoá vĩnh viễn ngay khi thực hiện, không lưu bản sao để khôi phục.</p>
    </main>
  );
}
