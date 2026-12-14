import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Minus,
  Send,
  Sparkles,
  Trash2,
  Loader2,
} from "lucide-react";
import { chatbotApi } from "../../services/endpoints";
import { useAuth } from "../../context/AuthContext";

const SUGGESTIONS = [
  "Which outlets are Grade A safe right now?",
  "What offers are live today?",
  "Show me cheap meals under 100 taka",
  "How do I track my complaint?",
];

/** Floating bottom-right assistant, matching the mockup widget position. */
export default function ChatbotWidget() {
  const { user, isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null);
  const scrollRef = useRef(null);

  const sessionKey = user ? `user:${user._id || user.id}` : null;

  useEffect(() => {
    chatbotApi.status().then(setStatus).catch(() => setStatus(null));
  }, []);

  // Load previous history the first time the panel is opened.
  useEffect(() => {
    if (!open || !sessionKey || messages.length > 0) return;
    chatbotApi
      .history(sessionKey)
      .then((history) => {
        setMessages(
          history.map((item) => ({
            id: item._id,
            role: item.role,
            content: item.content,
          })),
        );
      })
      .catch(() => {});
  }, [open, sessionKey, messages.length]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, sending, open]);

  const send = async (text) => {
    const question = (text ?? input).trim();
    if (!question || sending) return;

    setInput("");
    setMessages((current) => [...current, { id: `local-${Date.now()}`, role: "user", content: question }]);
    setSending(true);

    try {
      const data = await chatbotApi.send(question, sessionKey || undefined);
      setMessages((current) => [
        ...current,
        { id: `reply-${Date.now()}`, role: "assistant", content: data.reply },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: isAuthenticated
            ? `I could not reach the assistant service. ${error.message}`
            : "Please sign in so I can look up live campus food data for you.",
          tone: "error",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const clearChat = async () => {
    setMessages([]);
    if (sessionKey) await chatbotApi.clear(sessionKey).catch(() => {});
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl ring-1 ring-slate-700 transition hover:bg-slate-800"
          aria-label="Open the Campus Food Assistant"
        >
          <span className="relative">
            <Bot className="h-5 w-5 text-emerald-400" />
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <span className="hidden sm:inline">Ask Food Assistant</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-50 flex h-[30rem] w-[calc(100vw-2.5rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between gap-3 bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-500/40">
                <Bot className="h-4 w-4 text-emerald-400" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">Campus Food Assistant</p>
                <p className="text-[11px] text-slate-400">
                  {status?.external_ai_enabled
                    ? `Live AI (${status.provider})`
                    : "Built-in campus data engine"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={clearChat}
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                aria-label="Clear chat history"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                aria-label="Minimise chat"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                    <Bot className="h-4 w-4" />
                  </span>
                  <p className="rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-sm ring-1 ring-slate-200">
                    Hello{user?.full_name ? ` ${user.full_name.split(" ")[0]}` : ""}! I answer from the live campus food
                    database — safety grades, menus, complaints, offers and budget picks.
                  </p>
                </div>
                <div className="space-y-1.5 pl-9">
                  {SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => send(item)}
                      className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-600 transition hover:border-emerald-300 hover:text-emerald-700"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start gap-2.5 ${
                  message.role === "user" ? "flex-row-reverse" : ""
                }`}
              >
                {message.role === "assistant" && (
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                    <Bot className="h-4 w-4" />
                  </span>
                )}
                <p
                  className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ring-1 ${
                    message.role === "user"
                      ? "rounded-tr-sm bg-slate-900 text-white ring-slate-800"
                      : message.tone === "error"
                        ? "rounded-tl-sm bg-rose-50 text-rose-700 ring-rose-200"
                        : "rounded-tl-sm bg-white text-slate-700 ring-slate-200"
                  }`}
                >
                  {message.content}
                </p>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2.5 pl-9 text-xs font-medium text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking campus data…
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-3"
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={isAuthenticated ? "Ask about safety, menus, offers…" : "Sign in to chat"}
              className="input py-2 text-sm"
              aria-label="Message the food assistant"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="btn-primary px-3 py-2"
              aria-label="Send message"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        </div>
      )}
    </>
  );
}