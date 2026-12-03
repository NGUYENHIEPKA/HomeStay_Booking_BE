import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type DB = SupabaseClient<Database>;

// Workspace gốc chứa dữ liệu cũ (Trên Tầng Mây) - khớp migration 0010.
export const LEGACY_WORKSPACE_ID = "00000000-0000-0000-0000-000000000001";

// Khoá API → workspace. Khoá cũ trong biến môi trường trỏ vào workspace gốc.
export async function resolveWorkspaceByApiKey(
  admin: DB,
  providedKey: string | null | undefined,
  legacyEnvKey?: string
): Promise<string | null> {
  if (!providedKey) return null;
  if (legacyEnvKey && providedKey === legacyEnvKey) return LEGACY_WORKSPACE_ID;
  if (providedKey.length < 20 || providedKey.length > 128) return null;
  const { data } = await admin
    .from("workspaces")
    .select("id")
    .eq("api_key", providedKey)
    .maybeSingle();
  return data?.id ?? null;
}
