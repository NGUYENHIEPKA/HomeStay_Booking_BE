import type { Request } from "express";
import { createAdminClient } from "../supabase/admin";
import { resolveWorkspaceByApiKey } from "../workspace";

export async function authenticateApiKey(
  req: Request,
  legacyEnvKey?: string,
  allowQuery = false
): Promise<string | null> {
  const headerKey = req.headers["x-api-key"] as string | undefined;
  const queryKey = allowQuery ? (req.query.key as string | undefined) : undefined;
  const provided = headerKey ?? queryKey ?? null;
  return resolveWorkspaceByApiKey(createAdminClient(), provided, legacyEnvKey);
}
