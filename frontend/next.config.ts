import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Font cho phiếu xác nhận (đọc bằng fs lúc chạy) phải được đóng gói cùng route.
  outputFileTracingIncludes: {
    "/api/integrations/bookings/[bookingId]/card": ["./src/assets/fonts/**"],
  },
};

export default nextConfig;
