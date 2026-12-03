import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { DeleteAccountBox } from "@/features/account";
import { LogoutButton } from "@/features/account/components/LogoutButton";

export const dynamic = "force-dynamic";

export default async function TaiKhoanCuaToiPage() {
  const user = await getCurrentUser();
  if (!user?.profile) redirect("/dang-nhap");
  const isAdmin = user.profile.role === "admin";

  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-lg font-semibold text-slate-900">Tài khoản của tôi</h1>
      <div className="space-y-1 rounded-2xl bg-white p-4 text-sm shadow-sm ring-1 ring-slate-200">
        <p><span className="text-slate-500">Họ tên:</span> {user.profile.full_name}</p>
        <p><span className="text-slate-500">Email:</span> {user.email}</p>
        <p><span className="text-slate-500">Vai trò:</span> {isAdmin ? "Quản trị viên" : "Nhân viên"}</p>
        <p><span className="text-slate-500">Homestay:</span> {user.workspaceName}</p>
      </div>
      <LogoutButton />
      <DeleteAccountBox isAdmin={isAdmin} />
    </div>
  );
}
