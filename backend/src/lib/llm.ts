// Gọi mô hình ngôn ngữ cho trợ lý chat. Dùng OPENAI_API_KEY nếu có (ưu tiên),
// nếu không thì ANTHROPIC_API_KEY. Không có khoá hoặc gọi lỗi/quá thời gian thì
// trả null để nơi gọi dùng câu trả lời dự phòng (không tốn tiền, không hỏng).
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export function llmConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY);
}

export async function chatComplete(opts: {
  system: string;
  messages: ChatTurn[];
  maxTokens?: number;
}): Promise<string | null> {
  const maxTokens = opts.maxTokens ?? 500;
  const openaiKey = process.env.OPENAI_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

  try {
    if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          max_tokens: maxTokens,
          messages: [{ role: "system", content: opts.system }, ...opts.messages],
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      return data.choices?.[0]?.message?.content?.trim() || null;
    }

    if (anthropicKey) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
          max_tokens: maxTokens,
          system: opts.system,
          messages: opts.messages,
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { content?: { type: string; text?: string }[] };
      return data.content?.find((c) => c.type === "text")?.text?.trim() || null;
    }
  } catch {
    return null;
  }
  return null;
}
