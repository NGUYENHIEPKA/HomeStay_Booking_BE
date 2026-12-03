// Viết lại bản tin ngày bằng giọng văn tự nhiên, NẾU chủ nhà bật bằng cách
// thêm biến môi trường trên Vercel: OPENAI_API_KEY (khoá GPT) hoặc
// ANTHROPIC_API_KEY (khoá Claude); có cả hai thì ưu tiên OpenAI. Không có khoá
// thì trả null và app dùng bản tin tính bằng luật (miễn phí, luôn chạy). Mỗi ngày chỉ
// gọi 1 lần (từ cron buổi sáng) nên chi phí rất nhỏ. Mọi lỗi/quá thời gian đều
// trả null - AI không bao giờ được làm hỏng việc gửi nhắc nhở.
export async function polishBriefing(facts: {
  briefing: string;
  tasks: string[];
  warnings: string[];
}): Promise<string | null> {
  const openaiKey = process.env.OPENAI_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (!openaiKey && !anthropicKey) return null;

  const prompt = [
    "Bạn là trợ lý vận hành của một homestay. Hãy viết lại bản tin buổi sáng dưới đây thành 2-4 câu tiếng Việt thân thiện, rõ ràng, gửi cho chủ nhà và nhân viên.",
    "Chỉ dùng đúng thông tin được cung cấp, không bịa thêm tên, số liệu hay giờ giấc. Nêu việc gấp trước.",
    "",
    `Bản tin gốc: ${facts.briefing}`,
    `Việc cần làm: ${facts.tasks.slice(0, 15).join("; ") || "không có"}`,
    `Cảnh báo: ${facts.warnings.slice(0, 3).join("; ") || "không có"}`,
  ].join("\n");

  try {
    if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          max_tokens: 400,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = data.choices?.[0]?.message?.content?.trim();
      return text && text.length > 0 ? text : null;
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": anthropicKey!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
        max_tokens: 400,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = data.content?.find((c) => c.type === "text")?.text?.trim();
    return text && text.length > 0 ? text : null;
  } catch {
    return null;
  }
}
