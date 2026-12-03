"use server";

import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export interface UploadResult {
  ok: boolean;
  message: string;
}

export async function saveFirebaseKey(formData: FormData): Promise<UploadResult> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Chưa chọn file." };
  if (file.size > 20_000) return { ok: false, message: "File quá lớn, không phải file khóa Firebase." };

  let json: Record<string, unknown>;
  try {
    json = JSON.parse((await file.text()).replace(/^/, ""));
  } catch {
    return { ok: false, message: "File không phải JSON hợp lệ." };
  }

  if (json.type !== "service_account" || !json.private_key || !json.client_email) {
    return { ok: false, message: 'Đây không phải file khóa Firebase (phải có "type": "service_account").' };
  }

  const token = await getAuthToken();
  try {
    const res = await apiRequest<UploadResult>("/api/push/firebase-key", {
      method: "POST",
      body: JSON.stringify({ keyJson: json }),
      token,
    });
    return res;
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}
