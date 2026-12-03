"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export default function QuenMatKhauPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSent(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-bold text-gray-900">Quên mật khẩu</h1>
          <p className="mt-1 text-sm text-gray-500">
            Vui lòng liên hệ Quản trị viên homestay của bạn để được cấp lại mật khẩu ngay lập tức.
          </p>
        </div>

        {sent ? (
          <div className="rounded-lg bg-green-50 p-4 text-center text-sm text-green-700">
            Yêu cầu đã được ghi nhận. Quản trị viên sẽ hỗ trợ đặt lại mật khẩu cho bạn!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Email của bạn</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@homestay.vn"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-teal-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-700"
            >
              Gửi yêu cầu
            </button>
          </form>
        )}

        <p className="mt-4 text-center text-sm text-gray-500">
          <Link href="/dang-nhap" className="font-medium text-teal-600 hover:underline">
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
