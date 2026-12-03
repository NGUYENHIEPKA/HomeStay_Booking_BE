import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LEGACY_WORKSPACE_ID } from "@/lib/workspace";
import { FirebaseKeyForm } from "@/features/admin";

export const dynamic = "force-dynamic";

export default async function KhoaFirebasePage() {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin" || user.profile.workspace_id !== LEGACY_WORKSPACE_ID) redirect("/");
  return (
    <div className="mx-auto max-w-xl space-y-4 p-4">
      <h1 className="text-xl font-bold">Khóa Firebase (thông báo app Android)</h1>
      <p className="text-sm text-slate-600">
        Chọn file khóa dạng <code>…firebase-adminsdk-….json</code> tải từ Firebase (Project settings → Service accounts
        → Generate new private key). Khóa được cất ở server, không hiển thị lại.
      </p>
      <FirebaseKeyForm />
    </div>
  );
}
