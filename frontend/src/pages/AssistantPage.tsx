import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import assistantAvatar from "../assets/avatars/assistant-avatar.svg";
import { AppShell } from "../components/AppShell";
import { StateBlock } from "../components/StateBlock";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";
import { fetchConversationHistory, streamAssistantResponse, type HistorySource } from "../services/assistantApi";
import type { ConversationItem } from "../types/assistant";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export function AssistantPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [history, setHistory] = useState<ConversationItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [refreshMessage, setRefreshMessage] = useState("");
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>("");
  const conversationRef = useRef<HTMLDivElement | null>(null);
  const refreshInFlightRef = useRef(false);
  const streamAbortRef = useRef<AbortController | null>(null);

  async function loadHistory(source: HistorySource = "manual") {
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
      setRefreshMessage("Refreshing conversation...");
    }

    try {
      const records = await fetchConversationHistory(token, source);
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
      showToast("Conversation refresh failed.", "error");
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
      showToast("Assistant response completed.", "success");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setRefreshMessage("Streaming canceled. Conversation refreshed.");
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : "Assistant request failed.");
      showToast("Assistant request failed.", "error");
    } finally {
      setIsStreaming(false);
      streamAbortRef.current = null;
    }
  }

  async function onRefreshClick() {
    setErrorMessage("");
    if (isStreaming && streamAbortRef.current) {
      streamAbortRef.current.abort();
    }
    await loadHistory("manual");
    showToast("Conversation synchronized with backend.", "info");
  }

  const filteredHistory = useMemo(
    () =>
      history.filter(
        (item) =>
          item.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.answer.toLowerCase().includes(searchTerm.toLowerCase()),
      ),
    [history, searchTerm],
  );

  async function onRegenerate() {
    const latestQuestion = history[0]?.question ?? "";
    if (!latestQuestion) {
      return;
    }
    setQuestion(latestQuestion);
    showToast("Latest question restored. Press Send to regenerate.", "info");
  }

  function renderMessageContent(content: string) {
    if (!content.includes("```")) {
      return <p className="whitespace-pre-wrap leading-relaxed">{content}</p>;
    }
    const segments = content.split("```");
    return (
      <div className="space-y-3">
        {segments.map((segment, index) =>
          index % 2 === 0 ? (
            <p key={`${segment}-${index}`} className="whitespace-pre-wrap leading-relaxed">
              {segment}
            </p>
          ) : (
            <pre key={`${segment}-${index}`} className="overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-slate-100">
              <code>{segment}</code>
            </pre>
          ),
        )}
      </div>
    );
  }

  return (
    <AppShell
      title="AI Assistant"
      subtitle="Ask anything about your company knowledge."
      actions={
        <>
          <button type="button" className="btn-secondary" onClick={onRegenerate} disabled={isStreaming}>
            Regenerate response
          </button>
          <button type="button" className="btn-secondary" onClick={onRefreshClick} disabled={isLoadingHistory}>
            {isLoadingHistory ? "Refreshing..." : isStreaming ? "Stop & Refresh" : "Refresh"}
          </button>
        </>
      }
    >
      <section className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <article className="panel-card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Conversation</h2>
            <div className="flex items-center gap-3">
              {lastRefreshedAt ? (
                <span className="text-xs text-slate-500" aria-live="polite">
                  Last refreshed: {lastRefreshedAt}
                </span>
              ) : null}
            </div>
          </div>

          <div ref={conversationRef} className="h-[460px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
            {messages.length === 0 ? (
              <div className="mx-auto mt-20 max-w-md text-center">
                <img src={assistantAvatar} alt="AI assistant avatar" className="mx-auto h-14 w-14" />
                <p className="mt-4 text-base font-medium text-slate-900">Ask anything about your company knowledge.</p>
                <p className="mt-2 text-sm text-slate-600">Try one of the suggested prompts from the right panel.</p>
              </div>
            ) : null}
          <div className="space-y-4">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${
                  message.role === "user"
                    ? "ml-auto bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-900"
                }`}
              >
                <div className="mb-2 flex items-center gap-2 text-xs font-medium opacity-80">
                  {message.role === "assistant" ? (
                    <img src={assistantAvatar} alt="Assistant avatar" className="h-5 w-5 rounded-md" />
                  ) : (
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-blue-200 text-blue-900">U</span>
                  )}
                  {message.role === "assistant" ? "CoreBuild AI Assistant" : "You"}
                </div>
                {renderMessageContent(message.content)}
                {message.role === "assistant" && message.content ? (
                  <button
                    type="button"
                    className="mt-3 text-xs font-medium text-blue-700"
                    onClick={() => {
                      void navigator.clipboard.writeText(message.content);
                      showToast("Response copied to clipboard.", "success");
                    }}
                  >
                    Copy response
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

          <form className="mt-4 flex gap-3" onSubmit={onSubmit}>
          <input
            className="input-base"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about policies, procedures, or company documents..."
            disabled={isStreaming}
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={isStreaming || !question.trim()}
          >
            {isStreaming ? "Streaming..." : "Send"}
          </button>
          </form>
          {isStreaming ? <p className="mt-2 text-xs text-blue-700">Assistant is typing...</p> : null}
          {refreshMessage ? (
            <p className={`mt-3 text-sm ${refreshMessage.includes("failed") ? "text-red-600" : "text-emerald-700"}`}>
              {refreshMessage}
            </p>
          ) : null}
          {errorMessage ? <p className="mt-3 text-sm text-red-600">{errorMessage}</p> : null}
        </article>

        <aside className="space-y-4">
          <article className="panel-card">
            <h3 className="text-base font-semibold">Suggested prompts</h3>
            <div className="mt-3 space-y-2">
              {[
                "What are our company policies?",
                "Summarize this document",
                "Find information about benefits",
                "Explain our workflow process",
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="btn-secondary w-full justify-start text-left"
                  onClick={() => setQuestion(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </article>

          <article className="panel-card">
            <h3 className="text-base font-semibold">Conversation history</h3>
            <input
              className="input-base mt-3"
              placeholder="Search conversations..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
              {isLoadingHistory ? (
                <>
                  <div className="skeleton h-16" />
                  <div className="skeleton h-16" />
                </>
              ) : filteredHistory.length === 0 ? (
                <StateBlock
                  title="No matching conversations"
                  description={searchTerm ? "Try a broader search term." : "Start a conversation and it will appear here."}
                />
              ) : (
                filteredHistory.slice(0, 10).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-sm hover:bg-slate-100"
                    onClick={() => setQuestion(item.question)}
                  >
                    <p className="font-medium text-slate-900">{item.question}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.answer}</p>
                  </button>
                ))
              )}
            </div>
          </article>
        </aside>
      </section>
    </AppShell>
  );
}
