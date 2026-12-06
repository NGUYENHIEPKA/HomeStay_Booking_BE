import { NextRequest, NextResponse } from "next/server";
import { applySessionCookiesToResponse } from "@/lib/session";

export async function POST(req: NextRequest) {
  const { token, accessToken, refreshToken } = (await req.json()) as {
    token?: string;
    accessToken?: string;
    refreshToken?: string;
  };

  const finalAccessToken = accessToken || token;
  if (!finalAccessToken) {
    return NextResponse.json({ ok: false, error: "Thiếu access token." }, { status: 400 });
  }

  const res = NextResponse.json({ ok: true });
  applySessionCookiesToResponse(res, {
    accessToken: finalAccessToken,
    refreshToken: refreshToken || "",
  });
  return res;
}
