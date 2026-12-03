import { cookies } from "next/headers";
import { apiRequest } from "./api-client";
import type { Role, Profile } from "./supabase/types";

export interface CurrentUser {
  id: string;
  email: string | null;
  profile: Profile | null;
  workspaceName: string | null;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("sb-access-token")?.value;
  if (!token) return null;

  try {
    const res = await apiRequest<{ ok: boolean; user: CurrentUser }>("/api/auth/me", { token });
    return res.user || null;
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !user.profile) throw new Error("UNAUTHORIZED");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireAuth();
  if (user.profile!.role !== "admin") throw new Error("FORBIDDEN");
  return user;
}

export const requirePlatformAdmin = requireAdmin;
