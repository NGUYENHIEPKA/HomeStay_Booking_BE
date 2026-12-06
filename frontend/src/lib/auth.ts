import { cookies } from "next/headers";
import { serverApiRequest } from "./server-api";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "./session";
import type { Profile } from "./supabase/types";

export interface CurrentUser {
  id: string;
  email: string | null;
  profile: Profile | null;
  workspaceName: string | null;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const hasAccess = Boolean(cookieStore.get(ACCESS_TOKEN_COOKIE)?.value);
  const hasRefresh = Boolean(cookieStore.get(REFRESH_TOKEN_COOKIE)?.value);
  if (!hasAccess && !hasRefresh) return null;

  try {
    const res = await serverApiRequest<{ ok: boolean; user: CurrentUser }>("/api/auth/me");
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
