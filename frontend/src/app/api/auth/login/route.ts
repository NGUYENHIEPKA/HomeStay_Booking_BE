import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL, applySessionCookiesToResponse, type SessionTokens } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const backendRes = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = (await backendRes.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      session?: SessionTokens;
    } | null;

    if (!backendRes.ok || !data?.ok || !data.session?.accessToken) {
      return NextResponse.json(
        { ok: false, error: data?.error || "Đăng nhập thất bại." },
        { status: backendRes.status || 401 }
      );
    }

    const res = NextResponse.json({
      ok: true,
      user: data.session.user ?? null,
    });
    applySessionCookiesToResponse(res, data.session);
    return res;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Không thể kết nối máy chủ.";
    return NextResponse.json(
      { ok: false, error: message },
      { status: 500 }
    );
  }
}
