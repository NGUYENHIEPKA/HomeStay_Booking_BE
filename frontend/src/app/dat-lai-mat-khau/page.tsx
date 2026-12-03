"use client";

import Link from "next/link";

export default function DatLaiMatKhauPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold text-gray-900">Đặt lại mật khẩu</h1>
        <p className="mt-2 text-sm text-gray-600">
          Để đảm bảo an toàn, vui lòng nhờ Quản trị viên đặt lại mật khẩu mới trong mục Quản lý tài khoản.
        </p>
        <Link
          href="/dang-nhap"
          className="mt-6 inline-block w-full rounded-lg bg-teal-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-700"
        >
          Quay lại Đăng nhập
        </Link>
      </div>
    </div>
  );
}
