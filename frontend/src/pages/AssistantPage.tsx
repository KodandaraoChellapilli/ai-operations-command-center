import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { fetchConversationHistory, streamAssistantResponse } from "../services/assistantApi";
import type { ConversationItem } from "../types/assistant";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export function AssistantPage() {
  const { token } = useAuth();
  const [history, setHistory] = useState<ConversationItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function loadHistory() {
    if (!token) {
      return;
    }
    setIsLoadingHistory(true);
    try {
      const records = await fetchConversationHistory(token);
      setHistory(records);
      const mapped = records
        .slice()
        .reverse()
        .flatMap((item) => [
          { role: "user" as const, content: item.question },
          { role: "assistant" as const, content: item.answer },
        ]);
      setMessages(mapped);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to load history.");
    } finally {
      setIsLoadingHistory(false);
    }
  }

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !question.trim()) {
      return;
    }

    setErrorMessage("");
    setIsStreaming(true);
    const currentQuestion = question.trim();
    setQuestion("");

    setMessages((prev) => [...prev, { role: "user", content: currentQuestion }, { role: "assistant", content: "" }]);

    try {
      await streamAssistantResponse(token, currentQuestion, (tokenChunk) => {
        setMessages((prev) => {
          const next = [...prev];
          const lastIndex = next.length - 1;
          if (lastIndex >= 0 && next[lastIndex].role === "assistant") {
            next[lastIndex] = {
              ...next[lastIndex],
              content: next[lastIndex].content + tokenChunk,
            };
          }
          return next;
        });
      });
      await loadHistory();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Assistant request failed.");
    } finally {
      setIsStreaming(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold text-slate-900">AI Assistant</h1>
        <Link className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700" to="/dashboard">
          Back to Dashboard
        </Link>
      </div>

      <p className="mt-3 text-slate-600">Ask questions and get responses grounded in indexed company documents.</p>

      <section className="mt-6 rounded-xl bg-white p-5 shadow">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Conversation</h2>
          <button
            type="button"
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
            onClick={loadHistory}
            disabled={isLoadingHistory}
          >
            Refresh
          </button>
        </div>

        <div className="h-[420px] overflow-y-auto rounded-md border border-slate-200 bg-slate-50 p-4">
          {messages.length === 0 ? <p className="text-sm text-slate-600">No messages yet.</p> : null}
          <div className="space-y-4">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[90%] rounded-lg px-3 py-2 text-sm ${
                  message.role === "user"
                    ? "ml-auto bg-slate-900 text-white"
                    : "bg-white text-slate-900 border border-slate-200"
                }`}
              >
                {message.content}
              </div>
            ))}
          </div>
        </div>

        <form className="mt-4 flex gap-3" onSubmit={onSubmit}>
          <input
            className="w-full rounded-md border border-slate-300 px-3 py-2"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about policies, procedures, or company documents..."
            disabled={isStreaming}
          />
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-4 py-2 text-white disabled:opacity-60"
            disabled={isStreaming || !question.trim()}
          >
            {isStreaming ? "Streaming..." : "Send"}
          </button>
        </form>
        {errorMessage ? <p className="mt-3 text-sm text-red-600">{errorMessage}</p> : null}
      </section>
    </main>
  );
}
