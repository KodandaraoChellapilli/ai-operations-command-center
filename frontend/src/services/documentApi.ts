import type { DocumentItem } from "../types/document";

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

async function parseError(response: Response): Promise<never> {
  let message = "Request failed.";
  try {
    const data = await response.json();
    message = data.detail || data.message || message;
  } catch {
    // Fall back to default message when body is not JSON.
  }
  throw new Error(message);
}

export async function listDocuments(token: string): Promise<DocumentItem[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/documents`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  if (!response.ok) {
    return parseError(response);
  }
  return response.json() as Promise<DocumentItem[]>;
}

export async function uploadDocument(token: string, file: File): Promise<DocumentItem> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/api/v1/documents/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  });
  if (!response.ok) {
    return parseError(response);
  }
  return response.json() as Promise<DocumentItem>;
}

export async function deleteDocument(token: string, documentId: number): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/documents/${documentId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  if (!response.ok) {
    return parseError(response);
  }
}

export async function downloadDocument(token: string, documentId: number, filename: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/documents/${documentId}/download`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  if (!response.ok) {
    return parseError(response);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = filename;
  window.document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function getDocumentMetadata(token: string, documentId: number): Promise<DocumentItem> {
  const response = await fetch(`${API_BASE_URL}/api/v1/documents/${documentId}`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  if (!response.ok) {
    return parseError(response);
  }
  return response.json() as Promise<DocumentItem>;
}
