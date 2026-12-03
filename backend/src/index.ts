import dotenv from "dotenv";
dotenv.config();

// Fix SSL certificate verification issue in development
if (process.env.NODE_ENV !== "production") {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

import express from "express";
import cors from "cors";
import { authMiddleware } from "./middlewares/auth";
import { bookingsRouter } from "./routes/bookings";
import { cleaningRouter } from "./routes/cleaning";
import { assistantRouter } from "./routes/assistant";
import { financeRouter } from "./routes/finance";
import { publicRouter } from "./routes/public";
import { exportRouter } from "./routes/export";
import { integrationsRouter } from "./routes/integrations";
import { cronRouter, setupScheduledJobs } from "./routes/cron";
import { accountsRouter } from "./routes/accounts";
import { authRouter } from "./routes/auth";
import { purchasingRouter } from "./routes/purchasing";
import { operationsRouter } from "./routes/operations";
import { pushRouter } from "./routes/push";
import { systemRouter } from "./routes/system";

const app = express();
const PORT = process.env.PORT || 5000;

// CORS setup: Cho phép Frontend Next.js gọi sang
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);

app.use(express.json());

// Tự động phân tích Token Supabase từ Authorization Header hoặc Query
app.use(authMiddleware);

// Các Routes nghiệp vụ
app.use("/api/public", publicRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/cleaning", cleaningRouter);
app.use("/api/assistant", assistantRouter);
app.use("/api/finance", financeRouter);
app.use("/api/export", exportRouter);
app.use("/api/integrations", integrationsRouter);
app.use("/api/cron", cronRouter);
app.use("/api/accounts", accountsRouter);
app.use("/api/auth", authRouter);
app.use("/api/purchasing", purchasingRouter);
app.use("/api/operations", operationsRouter);
app.use("/api/system", systemRouter);
app.use("/api/push", pushRouter);

// Root
app.get("/", (_req, res) => {
  res.json({
    message: "Homestay Booking Backend API is running",
    version: "1.0.0",
    endpoints: [
      "/api/public/health",
      "/api/public/availability",
      "/api/public/occupancy",
      "/api/bookings",
      "/api/cleaning",
      "/api/assistant",
      "/api/finance",
      "/api/export/:kind",
      "/api/integrations/bookings",
      "/api/integrations/bookings/arrivals",
      "/api/cron/dong-bo-ical",
      "/api/cron/nhac-nho-hang-ngay",
      "/api/cron/nhac-viec",
    ],
  });
});

app.listen(PORT, () => {
  console.log(`Backend server listening on port ${PORT}`);
  // Kích hoạt các tác vụ lập lịch ngầm định kỳ
  setupScheduledJobs();
});
