import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Profile } from "./supabase/types.js";
import { createAuthClient, createAdminClient } from "./supabase/admin.js";
import { LEGACY_WORKSPACE_ID } from "./workspace.js";

export interface CurrentUser {
  id: string;
  email: string | null;
  profile: Profile | null;
  workspaceName: string | null;
}

export async function getUserFromToken(token?: string): Promise<{ user: CurrentUser | null; supabase: SupabaseClient<Database> }> {
  if (!token) {
    return { user: null, supabase: createAuthClient() };
  }

  const supabase = createAuthClient(token);
  const { data: authData, error } = await supabase.auth.getUser(token);
  if (error || !authData.user) {
    return { user: null, supabase };
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", authData.user.id)
    .single();

  let workspaceName: string | null = null;
  if (profile) {
    const { data: ws } = await admin
      .from("workspaces")
      .select("name")
      .eq("id", profile.workspace_id)
      .maybeSingle();
    workspaceName = ws?.name ?? null;
  }

  return {
    user: {
      id: authData.user.id,
      email: authData.user.email ?? null,
      profile: profile ?? null,
      workspaceName,
    },
    supabase,
  };
}

export function isSuperAdmin(profile: Profile | null): boolean {
  return !!profile && profile.role === "admin" && profile.workspace_id === LEGACY_WORKSPACE_ID;
}
