export const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export async function parseError(response: Response): Promise<never> {
  let message = "Request failed.";
  try {
    const body = await response.json();
    message = body.detail || body.message || message;
  } catch {
    // Keep default message.
  }
  throw new Error(message);
}

export async function ensureJson<T>(response: Response): Promise<T> {
  if (!response.ok) {
    return parseError(response);
  }
  return response.json() as Promise<T>;
}
