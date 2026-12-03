import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveWorkspaceByApiKey } from "@/lib/workspace";

// Xác thực API cho bot/máy: khoá x-api-key (hoặc ?key=) → workspace tương ứng.
// Khoá cũ trong biến môi trường BOOKING_INTEGRATION_API_KEY / BOT_API_KEY vẫn
// hoạt động và trỏ vào workspace gốc (Trên Tầng Mây).
// Trả về workspaceId, hoặc null nếu khoá sai.
export async function authenticateApiKey(
  request: NextRequest,
  legacyEnvKey: string | undefined,
  allowQuery = false
): Promise<string | null> {
  const provided =
    request.headers.get("x-api-key") ??
    (allowQuery ? new URL(request.url).searchParams.get("key") : null);
  return resolveWorkspaceByApiKey(createAdminClient(), provided, legacyEnvKey);
}
