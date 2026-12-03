"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api-client";

export default function DangNhapPage() {
  return (
    <Suspense>
      <DangNhapForm />
    </Suspense>
  );
}

function DangNhapForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await api.login({ email: email.trim(), password });
      if (res.ok && res.session?.accessToken) {
        localStorage.setItem("auth_token", res.session.accessToken);
        localStorage.setItem("user_profile", JSON.stringify(res.session.user?.profile || {}));
        // Đặt cookie access_token để server Next.js nếu cần SSR cũng đọc được
        document.cookie = `sb-access-token=${res.session.accessToken}; path=/; max-age=86400; SameSite=Lax`;

        const next = searchParams.get("next") || "/";
        router.push(next);
        router.refresh();
      } else {
        setError("Không nhận được phiên đăng nhập hợp lệ.");
      }
    } catch (err: any) {
      setError(err.message || "Đăng nhập thất bại.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 text-2xl text-white">
            🏡
          </div>
          <h1 className="text-xl font-bold text-gray-900">Quản Lý Homestay</h1>
          <p className="mt-1 text-sm text-gray-500">Đăng nhập tài khoản làm việc của bạn</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ten@homestay.vn"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-medium text-gray-700">Mật khẩu</label>
              <Link href="/quen-mat-khau" className="text-xs text-teal-600 hover:underline">
                Quên mật khẩu?
              </Link>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-teal-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-700 disabled:opacity-50"
          >
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-gray-500">
          Chưa có cơ sở homestay?{" "}
          <Link href="/dang-ky" className="font-medium text-teal-600 hover:underline">
            Đăng ký cơ sở mới
          </Link>
        </p>
      </div>
    </div>
  );
}
