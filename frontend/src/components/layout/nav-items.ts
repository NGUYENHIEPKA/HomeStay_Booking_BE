export interface NavItem {
  href: string;
  label: string;
  icon: string;
  adminOnly?: boolean;
  // Không hiện trên thanh menu dưới (điện thoại) vì đã chật; vào từ Trang chính.
  hideInBottomBar?: boolean;
}

export const MAIN_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Trang chính", icon: "🏠" },
  { href: "/dat-phong", label: "Đặt phòng", icon: "📅" },
  { href: "/viec-hom-nay", label: "Việc", icon: "✅" },
  { href: "/thue-tra-phong", label: "Thuê - trả", icon: "🔑" },
  { href: "/don-phong", label: "Dọn phòng", icon: "🧹" },
  { href: "/mua-hang", label: "Mua hàng", icon: "🛒", hideInBottomBar: true },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/quan-ly/tai-khoan", label: "Quản lý tài khoản", icon: "👤", adminOnly: true },
  { href: "/quan-ly/he-thong", label: "Quản lý hệ thống", icon: "🏘️", adminOnly: true },
  { href: "/quan-ly/viec-lap-lai", label: "Việc lặp lại hằng tuần", icon: "🔁", adminOnly: true },
  { href: "/quan-ly/cong-no", label: "Công nợ và tiền cọc", icon: "💵", adminOnly: true },
  { href: "/quan-ly/khach-quen", label: "Khách quen", icon: "⭐", adminOnly: true },
  { href: "/quan-ly/trung-lich", label: "Cảnh báo trùng lịch", icon: "⚠️", adminOnly: true },
  { href: "/quan-ly/xuat-du-lieu", label: "Xuất dữ liệu ra Excel", icon: "📤", adminOnly: true },
  { href: "/quan-ly/thu-chi", label: "Quản lý thu chi", icon: "💰", adminOnly: true },
  { href: "/quan-ly/lich-su", label: "Lịch sử thay đổi", icon: "🕘", adminOnly: true },
  { href: "/quan-ly/nhap-du-lieu", label: "Nhập dữ liệu lịch sử", icon: "📥", adminOnly: true },
];
