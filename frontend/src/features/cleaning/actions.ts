"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";

export async function markCleaned(unitId: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await serverApiRequest<{ ok: boolean; error?: string }>(`/api/cleaning/${unitId}/cleaned`, {
      method: "POST",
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
