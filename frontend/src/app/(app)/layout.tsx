import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Header, SideNav, BottomNav } from "@/components/layout";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/dang-nhap");
  }

  if (!user.profile) {
    // Đã đăng nhập nhưng chưa có hồ sơ trong bảng profiles (thiếu cấu hình dữ liệu).
    return (
      <div className="flex min-h-screen items-center justify-center px-6 text-center">
        <div>
          <p className="text-lg font-medium text-slate-800">
            Tài khoản chưa được cấp hồ sơ trong hệ thống.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Vui lòng liên hệ quản trị viên để được thêm vào bảng &quot;profiles&quot;.
          </p>
        </div>
      </div>
    );
  }

  const isAdmin = user.profile.role === "admin";

  return (
    <div className="flex min-h-screen">
      <SideNav isAdmin={isAdmin} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header fullName={user.profile.full_name} role={user.profile.role} workspaceName={user.workspaceName} />
        <main className="flex-1 pb-20 md:pb-6">{children}</main>
        <BottomNav isAdmin={isAdmin} />
      </div>
    </div>
  );
}
