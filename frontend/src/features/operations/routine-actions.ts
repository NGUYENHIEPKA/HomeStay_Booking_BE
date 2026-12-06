"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";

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

export async function createRoutine(input: RoutineFormInput): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/operations/routines", {
      method: "POST",
      body: JSON.stringify(input),
    });
    revalidatePath("/quan-ly/viec-lap-lai");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function toggleRoutine(id: string, isActive: boolean): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>(`/api/operations/routines/${id}/toggle`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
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
  try {
    const res = await serverApiRequest<ActionResult>(`/api/operations/routines/${id}`, {
      method: "DELETE",
    });
    revalidatePath("/quan-ly/viec-lap-lai");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
