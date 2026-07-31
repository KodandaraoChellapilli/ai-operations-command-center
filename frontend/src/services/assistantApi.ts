import type { ConversationItem } from "../types/assistant";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function parseError(response: Response): Promise<never> {
  let message = "Request failed.";
  try {
    const body = await response.json();
    message = body.detail || body.message || message;
  } catch {
    // Keep default message.
  }
  throw new Error(message);
}

export type HistorySource = "initial" | "manual" | "post-stream";

export async function fetchConversationHistory(
  token: string,
  source: HistorySource = "manual",
): Promise<ConversationItem[]> {
  const cacheBuster = Date.now();
  const url = `${API_BASE_URL}/api/v1/assistant/history?ts=${cacheBuster}&source=${source}`;
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    return parseError(response);
  }
  const body = (await response.json()) as ConversationItem[];
  return body;
}

export async function streamAssistantResponse(
  token: string,
  question: string,
  onToken: (tokenChunk: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/assistant/chat/stream`, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ question }),
  });

  if (!response.ok || !response.body) {
    return parseError(response);
  }

  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const eventBlock of events) {
      const lines = eventBlock.split("\n");
      const eventType = lines.find((line) => line.startsWith("event:"))?.replace("event:", "").trim();
      const dataLine = lines.find((line) => line.startsWith("data:"))?.replace("data:", "").trim() ?? "";

      if (eventType === "token") {
        onToken(dataLine);
      }
      if (eventType === "done") {
        return;
      }
    }
  }
}
