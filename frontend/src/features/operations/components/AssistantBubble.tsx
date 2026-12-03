"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

interface Summary {
  pending: number;
  urgent: number;
  warnings: number;
  teaser: string | null;
  greeting: string;
  aiEnabled: boolean;
}

const QUICK = [
  "Hôm nay nên làm gì?",
  "Phòng nào chưa dọn?",
  "Ngày mai cần chuẩn bị gì?",
  "Có gì cần chú ý không?",
];

const TEASER_KEY = "assistant-teaser-dismissed";
// Dấu "đã xem": số trên bong bóng chỉ hiện lại khi có thay đổi so với lần anh/chị đã mở.
const BADGE_KEY = "assistant-badge-seen";

export function AssistantBubble() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [open, setOpen] = useState(false);
  const [teaserHidden, setTeaserHidden] = useState(true);
  const [badgeSeen, setBadgeSeen] = useState(true);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const [today] = useState(() => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10));

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const token = localStorage.getItem("auth_token") || undefined;
        const data = await api.getAssistantGreeting(token);
        if (cancelled || !data) return;
        setSummary(data);
        let dismissed = false;
        try {
          dismissed = localStorage.getItem(TEASER_KEY) === `${today}:${data.teaser}`;
        } catch {
          // bỏ qua nếu trình duyệt chặn lưu trữ
        }
        setTeaserHidden(dismissed || !data.teaser);
        try {
          setBadgeSeen(localStorage.getItem(BADGE_KEY) === `${today}:${data.pending + data.warnings}`);
        } catch {
          setBadgeSeen(false);
        }
        // Bấm vào thông báo đẩy (đường dẫn có ?hoi=1) thì mở sẵn khung chat.
        if (new URLSearchParams(window.location.search).get("hoi") === "1") {
          setOpen(true);
          setTeaserHidden(true);
          setBadgeSeen(true);
          try {
            localStorage.setItem(BADGE_KEY, `${today}:${data.pending + data.warnings}`);
          } catch {
            // bỏ qua
          }
          setMessages([{ role: "assistant", content: `Chào anh/chị, em là Trợ lý Home.\n\n${data.greeting}` }]);
          window.history.replaceState(null, "", window.location.pathname);
        }
      } catch {
        // bỏ qua
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [today]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, open]);

  function openPanel() {
    setOpen(true);
    setTeaserHidden(true);
    setBadgeSeen(true);
    try {
      localStorage.setItem(BADGE_KEY, `${today}:${(summary?.pending ?? 0) + (summary?.warnings ?? 0)}`);
    } catch {
      // bỏ qua
    }
    try {
      localStorage.setItem(TEASER_KEY, `${today}:${summary?.teaser}`);
    } catch {
      // bỏ qua
    }
    if (messages.length === 0 && summary) {
      setMessages([{ role: "assistant", content: `Chào anh/chị, em là Trợ lý Home.\n\n${summary.greeting}` }]);
    }
  }

  const send = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q || busy) return;
      const next: Msg[] = [...messages, { role: "user", content: q }];
      setMessages(next);
      setInput("");
      setBusy(true);
      try {
        const token = localStorage.getItem("auth_token") || undefined;
        const data = await api.chatWithAssistant(next, token);
        setMessages([...next, { role: "assistant", content: data.reply ?? data.error ?? "Có lỗi, anh/chị thử lại giúp em." }]);
      } catch {
        setMessages([...next, { role: "assistant", content: "Mất kết nối, anh/chị thử lại giúp em." }]);
      } finally {
        setBusy(false);
      }
    },
    [busy, messages]
  );

  if (!summary) return null;

  const badge = summary.pending + summary.warnings;

  return (
    <>
      {!open && (
        <div className="fixed bottom-24 left-4 z-40 flex items-end gap-2 md:bottom-28 md:left-auto md:right-8">
          <button
            onClick={openPanel}
            aria-label="Mở trợ lý"
            className="relative flex h-14 w-14 items-center justify-center rounded-full bg-teal-600 text-2xl text-white shadow-lg"
          >
            🤖
            {badge > 0 && !badgeSeen && (
              <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-semibold text-white">
                {badge}
              </span>
            )}
          </button>
          {!teaserHidden && summary.teaser && (
            <div className="max-w-[220px] rounded-2xl rounded-bl-sm bg-white p-3 text-sm text-slate-700 shadow-lg ring-1 ring-slate-200 md:order-first md:rounded-bl-2xl md:rounded-br-sm">
              <button
                onClick={() => setTeaserHidden(true)}
                aria-label="Ẩn"
                className="float-right ml-2 text-slate-400"
              >
                ×
              </button>
              <span onClick={openPanel} className="cursor-pointer">
                {summary.urgent > 0 ? "⚠️ " : "🔔 "}
                {summary.teaser}
              </span>
            </div>
          )}
        </div>
      )}

      {open && (
        <div className="fixed inset-x-2 bottom-20 top-16 z-50 flex flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:h-[34rem] md:w-96">
          <div className="flex items-center justify-between bg-teal-600 px-4 py-3 text-white">
            <div>
              <p className="font-medium">🤖 Trợ lý Home</p>
              <p className="text-xs text-teal-100">
                {summary.aiEnabled ? "Hỏi gì về việc hôm nay cũng được" : "Chế độ cơ bản (chưa bật AI)"}
              </p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Đóng" className="text-2xl leading-none">
              ×
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${
                    m.role === "user"
                      ? "rounded-br-sm bg-teal-600 text-white"
                      : "rounded-bl-sm bg-white text-slate-800 ring-1 ring-slate-200"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {busy && <p className="text-xs text-slate-400">Trợ lý đang soạn...</p>}
            <div ref={endRef} />
          </div>

          <div className="space-y-2 border-t border-slate-200 bg-white p-3">
            <div className="flex flex-wrap gap-1.5">
              {QUICK.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  disabled={busy}
                  className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs text-teal-800 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex gap-2"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={500}
                placeholder="Nhập câu hỏi..."
                className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Gửi
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
