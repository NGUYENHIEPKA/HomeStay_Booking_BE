"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function markCleaned(unitId: string): Promise<{ ok: boolean; error?: string }> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<{ ok: boolean; error?: string }>(`/api/cleaning/${unitId}/cleaned`, {
      method: "POST",
      token,
    });
    revalidatePath("/don-phong");
    revalidatePath("/dat-phong");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function markUnitCleaned(unitId: string): Promise<{ ok: boolean; error?: string }> {
  return markCleaned(unitId);
}
