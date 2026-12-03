import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { token } = await req.json();

  const res = NextResponse.json({ ok: true });
  res.cookies.set("sb-access-token", token, {
    httpOnly: false,
    path: "/",
    maxAge: 86400,
    sameSite: "lax",
  });
  return res;
}
