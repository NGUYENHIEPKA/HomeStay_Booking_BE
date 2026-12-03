"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function setTaskDone(
  taskKey: string,
  taskDate: string,
  done: boolean
): Promise<{ ok: boolean; error?: string }> {
  const token = await getAuthToken();
  if (!token) return { ok: false, error: "Bạn cần đăng nhập lại." };

  try {
    const res = await apiRequest<{ ok: boolean; error?: string }>("/api/operations/task-done", {
      method: "POST",
      body: JSON.stringify({ taskKey, taskDate, done }),
      token,
    });
    revalidatePath("/viec-hom-nay");
    revalidatePath("/don-phong");
    revalidatePath("/");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
