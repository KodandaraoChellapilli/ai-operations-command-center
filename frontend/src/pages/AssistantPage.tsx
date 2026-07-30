import { useEffect, useRef, useState, type FormEvent } from "react";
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
  const [refreshMessage, setRefreshMessage] = useState("");
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>("");
  const conversationRef = useRef<HTMLDivElement | null>(null);
  const refreshInFlightRef = useRef(false);
  const streamAbortRef = useRef<AbortController | null>(null);

  async function loadHistory(source: "initial" | "manual" | "post-stream" = "manual") {
    if (!token) {
      if (source === "manual") {
        setRefreshMessage("You are not authenticated. Please sign in again.");
      }
      return;
    }

    if (refreshInFlightRef.current) {
      if (source === "manual") {
        setRefreshMessage("Refresh already in progress...");
      }
      return;
    }

    const startedAt = Date.now();
    refreshInFlightRef.current = true;
    const container = conversationRef.current;
    const previousScrollTop = container?.scrollTop ?? 0;
    const previousScrollHeight = container?.scrollHeight ?? 0;
    const previousClientHeight = container?.clientHeight ?? 0;
    const wasNearBottom = previousScrollHeight - previousScrollTop - previousClientHeight < 48;

    setIsLoadingHistory(true);
    if (source === "manual") {
      console.info("[AssistantRefresh] button click accepted", { source, at: startedAt });
      setRefreshMessage("Refreshing conversation...");
    }

    try {
      const records = await fetchConversationHistory(token);
      console.info("[AssistantRefresh] applying history to state", {
        source,
        records: records.length,
        at: Date.now(),
      });
      setHistory(records);
      const mapped = records
        .slice()
        .reverse()
        .flatMap((item) => [
          { role: "user" as const, content: item.question },
          { role: "assistant" as const, content: item.answer },
        ]);
      setMessages(mapped);
      requestAnimationFrame(() => {
        const currentContainer = conversationRef.current;
        if (!currentContainer) {
          return;
        }
        if (wasNearBottom) {
          currentContainer.scrollTop = currentContainer.scrollHeight;
          return;
        }
        const scrollDelta = currentContainer.scrollHeight - previousScrollHeight;
        currentContainer.scrollTop = previousScrollTop + scrollDelta;
      });
      if (source === "manual") {
        setRefreshMessage("Conversation updated.");
        setLastRefreshedAt(new Date().toLocaleTimeString());
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to load history.");
      if (source === "manual") {
        setRefreshMessage("Refresh failed. Please try again.");
      }
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 350) {
        await new Promise((resolve) => {
          window.setTimeout(resolve, 350 - elapsed);
        });
      }
      setIsLoadingHistory(false);
      refreshInFlightRef.current = false;
      if (source === "manual") {
        window.setTimeout(() => {
          setRefreshMessage("");
        }, 2000);
      }
    }
  }

  useEffect(() => {
    loadHistory("initial");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !question.trim()) {
      return;
    }

    setErrorMessage("");
    setIsStreaming(true);
    streamAbortRef.current = new AbortController();
    const currentQuestion = question.trim();
    setQuestion("");

    setMessages((prev) => [...prev, { role: "user", content: currentQuestion }, { role: "assistant", content: "" }]);

    try {
      await streamAssistantResponse(
        token,
        currentQuestion,
        (tokenChunk) => {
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
        },
        streamAbortRef.current.signal,
      );
      await loadHistory("post-stream");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setRefreshMessage("Streaming canceled. Conversation refreshed.");
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : "Assistant request failed.");
    } finally {
      setIsStreaming(false);
      streamAbortRef.current = null;
    }
  }

  async function onRefreshClick() {
    setErrorMessage("");
    console.info("[AssistantRefresh] refresh button clicked", {
      isStreaming,
      isLoadingHistory,
      at: Date.now(),
    });
    if (isStreaming && streamAbortRef.current) {
      console.info("[AssistantRefresh] aborting active stream before refresh");
      streamAbortRef.current.abort();
    }
    await loadHistory("manual");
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
          <div className="flex items-center gap-3">
            {lastRefreshedAt ? (
              <span className="text-xs text-slate-500" aria-live="polite">
                Last refreshed: {lastRefreshedAt}
              </span>
            ) : null}
            <button
              type="button"
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
              onClick={onRefreshClick}
              disabled={isLoadingHistory}
            >
              {isLoadingHistory ? "Refreshing..." : isStreaming ? "Stop & Refresh" : "Refresh"}
            </button>
          </div>
        </div>

        <div ref={conversationRef} className="h-[420px] overflow-y-auto rounded-md border border-slate-200 bg-slate-50 p-4">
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
        {refreshMessage ? (
          <p className={`mt-3 text-sm ${refreshMessage.includes("failed") ? "text-red-600" : "text-emerald-700"}`}>
            {refreshMessage}
          </p>
        ) : null}
        {errorMessage ? <p className="mt-3 text-sm text-red-600">{errorMessage}</p> : null}
      </section>
    </main>
  );
}
