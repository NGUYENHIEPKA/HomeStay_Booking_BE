import { Router, Response } from "express";
import { AuthenticatedRequest, requireAuth } from "../middlewares/auth";
import { buildContext, fallbackAnswer, loadSnapshot, SYSTEM_PROMPT } from "../lib/assistant-context";
import { chatComplete, llmConfigured, type ChatTurn } from "../lib/llm";

export const assistantRouter = Router();

assistantRouter.use(requireAuth);

// GET /api/assistant: Thông số và chào hỏi
assistantRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const s = await loadSnapshot(req.supabase!);
    const urgent = s.pending.filter((t) => t.urgent).length;
    const warnings = s.todayData.plan.warnings.length;

    let teaser: string | null = null;
    if (urgent > 0) teaser = `${urgent} chỗ cần dọn gấp trước khi khách đến`;
    else if (s.pending.length > 0) teaser = `Hôm nay còn ${s.pending.length} việc chưa xong`;
    else if (warnings > 0) teaser = `Có ${warnings} điều cần xem lại`;

    return res.json({
      pending: s.pending.length,
      urgent,
      warnings,
      teaser,
      greeting: fallbackAnswer(s),
      aiEnabled: llmConfigured(),
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/assistant: Trò chuyện AI
assistantRouter.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const body = req.body || {};
    const messages = ((body.messages ?? []) as ChatTurn[])
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));

    if (messages.length === 0 || messages[messages.length - 1].role !== "user") {
      return res.status(400).json({ error: "Thiếu câu hỏi." });
    }

    const s = await loadSnapshot(req.supabase!);
    const context = buildContext(s, { name: user.profile?.full_name ?? "Người dùng", role: user.profile?.role ?? "staff" });

    const reply = await chatComplete({
      system: `${SYSTEM_PROMPT}\n\nDỮ LIỆU:\n${context}`,
      messages,
      maxTokens: 500,
    });

    if (reply) return res.json({ reply, ai: true });

    return res.json({
      reply:
        (llmConfigured()
          ? "Trợ lý AI đang bận, em gửi tạm tóm tắt từ dữ liệu:\n\n"
          : "Chưa bật AI nên em trả lời từ dữ liệu có sẵn:\n\n") + fallbackAnswer(s),
      ai: false,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});
