"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";

export interface RoutineFormInput {
  title: string;
  detail?: string;
  dueTime?: string;
  assignedTo?: string | null;
  weekdays: number[];
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function createRoutine(input: RoutineFormInput): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/operations/routines", {
      method: "POST",
      body: JSON.stringify(input),
      token,
    });
    revalidatePath("/quan-ly/viec-lap-lai");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function toggleRoutine(id: string, isActive: boolean): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/operations/routines/${id}/toggle`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
      token,
    });
    revalidatePath("/quan-ly/viec-lap-lai");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function setRoutineActive(id: string, isActive: boolean): Promise<ActionResult> {
  return toggleRoutine(id, isActive);
}

export async function deleteRoutine(id: string): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/operations/routines/${id}`, {
      method: "DELETE",
      token,
    });
    revalidatePath("/quan-ly/viec-lap-lai");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
