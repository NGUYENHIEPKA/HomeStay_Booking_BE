"use client";

import { useEffect } from "react";

export function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Bỏ qua nếu trình duyệt không hỗ trợ hoặc lỗi mạng.
      });
    }
  }, []);

  return null;
}
