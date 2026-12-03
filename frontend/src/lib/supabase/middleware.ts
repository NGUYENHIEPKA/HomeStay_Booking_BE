import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/dang-nhap",
  "/dang-ky",
  "/quen-mat-khau",
  "/dat-lai-mat-khau",
  "/xoa-tai-khoan",
  "/manifest.webmanifest",
  "/icons",
  "/sw.js",
  "/chinh-sach-quyen-rieng-tu",
];

function isPublicPath(pathname: string) {
  return (
    PUBLIC_PATHS.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname === "/favicon.ico"
  );
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const token = request.cookies.get("sb-access-token")?.value;

  // Nếu chưa đăng nhập và truy cập các trang nội bộ -> chuyển hướng về /dang-nhap
  if (!token && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dang-nhap";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Nếu có token, kiểm tra có hết hạn không bằng cách decode JWT
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      const expired = payload.exp && payload.exp * 1000 < Date.now();
      if (expired) {
        // Token hết hạn → xóa cookie và redirect về đăng nhập
        const url = request.nextUrl.clone();
        url.pathname = "/dang-nhap";
        url.search = "";
        const res = NextResponse.redirect(url);
        res.cookies.delete("sb-access-token");
        return res;
      }
    } catch {
      // Token không decode được → xóa luôn
      const url = request.nextUrl.clone();
      url.pathname = "/dang-nhap";
      url.search = "";
      const res = NextResponse.redirect(url);
      res.cookies.delete("sb-access-token");
      return res;
    }
  }

  // Nếu đã có token hợp lệ mà vào trang /dang-nhap hay /dang-ky -> đưa vào trang chủ
  if (token && (pathname === "/dang-nhap" || pathname === "/dang-ky")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next({ request });
}
