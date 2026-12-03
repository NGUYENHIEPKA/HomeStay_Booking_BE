import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getWorkspaceSecrets,
  listStaffAccounts,
  type StaffAccount,
  WorkspacePanel,
  TaiKhoanClient,
} from "@/features/admin";

export const dynamic = "force-dynamic";

// Lỗi từ Supabase (Auth Admin API, PostgREST...) thường là object thường
// có thuộc tính "message", không phải instance của Error - String(err) trên
// object đó chỉ ra "[object Object]" nên phải lấy .message riêng.
function getErrorMessage(err: unknown): string {
  if (typeof err === "object" && err !== null) {
    const obj = err as Record<string, unknown>;
    const parts: string[] = [];
    if (typeof obj.message === "string" && obj.message) parts.push(obj.message);
    if (typeof obj.status === "number") parts.push(`(status ${obj.status})`);
    if (typeof obj.code === "string" && obj.code) parts.push(`[${obj.code}]`);
    if (parts.length > 0) return parts.join(" ");
  }
  if (err instanceof Error) return err.message;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export default async function QuanLyTaiKhoanPage() {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin") {
    redirect("/");
  }

  let accounts: StaffAccount[] = [];
  let loadError: string | null = null;
  try {
    accounts = await listStaffAccounts();
  } catch (err) {
    loadError = getErrorMessage(err);
  }

  const secrets = await getWorkspaceSecrets();

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <WorkspacePanel
        name={secrets.name}
        inviteCode={secrets.inviteCode}
        apiKey={secrets.apiKey}
        serveBreakfast={secrets.serveBreakfast}
        serveDinner={secrets.serveDinner}
      />
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Quản lý tài khoản</h1>
        <p className="text-sm text-slate-500">Thêm, sửa, khoá tài khoản và đổi mật khẩu</p>
      </div>

      {loadError ? (
        <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">Không tải được danh sách tài khoản.</p>
          <p className="mt-1 break-words text-red-600">{loadError}</p>
          <p className="mt-2 text-xs text-red-500">
            Thường do thiếu hoặc sai biến môi trường SUPABASE_SERVICE_ROLE_KEY trên Vercel.
            Gửi đúng dòng chữ đỏ ở trên cho người hỗ trợ kỹ thuật để tìm nguyên nhân.
          </p>
        </div>
      ) : (
        <TaiKhoanClient accounts={accounts} currentUserId={user!.id} />
      )}
    </div>
  );
}
