"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";

export async function setTaskDone(
  taskKey: string,
  taskDate: string,
  done: boolean
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await serverApiRequest<{ ok: boolean; error?: string }>("/api/operations/task-done", {
      method: "POST",
      body: JSON.stringify({ taskKey, taskDate, done }),
    });
    revalidatePath("/viec-hom-nay");
    revalidatePath("/don-phong");
    revalidatePath("/");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
