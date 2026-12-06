"use server";

import { revalidatePath } from "next/cache";
import { serverApiRequest } from "@/lib/server-api";
import type { Role } from "@/lib/supabase/types";

export interface StaffAccount {
  id: string;
  email: string | null;
  fullName: string;
  role: Role;
  locked: boolean;
  createdAt: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export async function listStaffAccounts(): Promise<StaffAccount[]> {
  const res = await serverApiRequest<{ ok: boolean; data: StaffAccount[] }>("/api/accounts/staff");
  return res.data || [];
}

export async function createStaffAccount(input: {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/accounts/staff", {
      method: "POST",
      body: JSON.stringify(input),
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function setAccountLocked(userId: string, locked: boolean): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>(`/api/accounts/staff/${userId}/lock`, {
      method: "PATCH",
      body: JSON.stringify({ locked }),
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function changeAccountPassword(
  userId: string,
  newPassword: string
): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>(`/api/accounts/staff/${userId}/password`, {
      method: "PATCH",
      body: JSON.stringify({ newPassword }),
    });
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateAccountProfile(
  userId: string,
  input: { fullName: string; role: Role }
): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>(`/api/accounts/staff/${userId}/profile`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// Mã mời nhân viên + khoá API của workspace (chỉ admin xem được).
export async function getWorkspaceSecrets(): Promise<{
  name: string;
  inviteCode: string;
  apiKey: string;
  serveBreakfast: boolean;
  serveDinner: boolean;
}> {
  const res = await serverApiRequest<{
    ok: boolean;
    data: {
      name: string;
      inviteCode: string;
      apiKey: string;
      serveBreakfast: boolean;
      serveDinner: boolean;
    };
  }>("/api/accounts/workspace-secrets");
  return res.data;
}

export async function regenerateInviteCode(): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/accounts/workspace/regenerate-invite-code", {
      method: "POST",
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function regenerateApiKey(): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/accounts/workspace/regenerate-api-key", {
      method: "POST",
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function renameWorkspace(name: string): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/accounts/workspace/name", {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });
    revalidatePath("/", "layout");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// Xoá tài khoản của chính mình (yêu cầu của CH Play/App Store).
export async function deleteMyAccount(confirmText: string): Promise<ActionResult> {
  try {
    return await serverApiRequest<ActionResult>("/api/accounts/delete-me", {
      method: "POST",
      body: JSON.stringify({ confirmText }),
    });
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateMealSettings(input: {
  serveBreakfast: boolean;
  serveDinner: boolean;
}): Promise<ActionResult> {
  try {
    const res = await serverApiRequest<ActionResult>("/api/accounts/workspace/meals", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    revalidatePath("/viec-hom-nay");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
