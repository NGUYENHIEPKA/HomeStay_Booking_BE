"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { apiRequest } from "@/lib/api-client";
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

// Helper lấy JWT session token từ cookie trên Server Next.js
async function getAuthToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get("sb-access-token")?.value || "";
}

export async function listStaffAccounts(): Promise<StaffAccount[]> {
  const token = await getAuthToken();
  const res = await apiRequest<{ ok: boolean; data: StaffAccount[] }>("/api/accounts/staff", {
    token,
  });
  return res.data || [];
}

export async function createStaffAccount(input: {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/accounts/staff", {
      method: "POST",
      body: JSON.stringify(input),
      token,
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function setAccountLocked(userId: string, locked: boolean): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/accounts/staff/${userId}/lock`, {
      method: "PATCH",
      body: JSON.stringify({ locked }),
      token,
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
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/accounts/staff/${userId}/password`, {
      method: "PATCH",
      body: JSON.stringify({ newPassword }),
      token,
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
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>(`/api/accounts/staff/${userId}/profile`, {
      method: "PATCH",
      body: JSON.stringify(input),
      token,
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
  const token = await getAuthToken();
  const res = await apiRequest<{
    ok: boolean;
    data: {
      name: string;
      inviteCode: string;
      apiKey: string;
      serveBreakfast: boolean;
      serveDinner: boolean;
    };
  }>("/api/accounts/workspace-secrets", { token });
  return res.data;
}

export async function regenerateInviteCode(): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/accounts/workspace/regenerate-invite-code", {
      method: "POST",
      token,
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function regenerateApiKey(): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/accounts/workspace/regenerate-api-key", {
      method: "POST",
      token,
    });
    revalidatePath("/quan-ly/tai-khoan");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function renameWorkspace(name: string): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/accounts/workspace/name", {
      method: "PATCH",
      body: JSON.stringify({ name }),
      token,
    });
    revalidatePath("/", "layout");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

// Xoá tài khoản của chính mình (yêu cầu của CH Play/App Store).
export async function deleteMyAccount(confirmText: string): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    return await apiRequest<ActionResult>("/api/accounts/delete-me", {
      method: "POST",
      body: JSON.stringify({ confirmText }),
      token,
    });
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function updateMealSettings(input: {
  serveBreakfast: boolean;
  serveDinner: boolean;
}): Promise<ActionResult> {
  const token = await getAuthToken();
  try {
    const res = await apiRequest<ActionResult>("/api/accounts/workspace/meals", {
      method: "PATCH",
      body: JSON.stringify(input),
      token,
    });
    revalidatePath("/viec-hom-nay");
    return res;
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
