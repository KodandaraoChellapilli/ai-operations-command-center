import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import welcomeIllustration from "../assets/illustrations/dashboard-welcome.svg";
import { AppShell } from "../components/AppShell";
import { StateBlock } from "../components/StateBlock";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";
import { fetchConversationHistory } from "../services/assistantApi";
import { deleteDocument, downloadDocument, listDocuments, uploadDocument } from "../services/documentApi";
import type { DocumentItem } from "../types/document";

export function DashboardPage() {
  const { user, token } = useAuth();
  const { showToast } = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [conversationCount, setConversationCount] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [activeDocumentId, setActiveDocumentId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const allowedExtensions = useMemo(() => [".pdf", ".docx", ".txt"], []);
  const indexedDocuments = documents.filter((document) => document.status === "indexed").length;
  const activeWorkflows = Math.max(1, Math.floor(documents.length / 2));
  const teamMembers = user?.role === "Admin" ? 8 : 4;

  async function loadDocuments() {
    if (!token) {
      return;
    }
    setIsLoadingDocuments(true);
    try {
      const records = await listDocuments(token);
      setDocuments(records);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to load documents.");
      showToast("Unable to refresh documents.", "error");
    } finally {
      setIsLoadingDocuments(false);
    }
  }

  async function loadConversationSummary() {
    if (!token) {
      return;
    }
    try {
      const history = await fetchConversationHistory(token, "initial");
      setConversationCount(history.length);
    } catch {
      setConversationCount(0);
    }
  }

  useEffect(() => {
    loadDocuments();
    loadConversationSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedFile) {
      setErrorMessage("Select a file first.");
      return;
    }

    setErrorMessage("");
    setSuccessMessage("");
    setIsUploading(true);
    try {
      await uploadDocument(token, selectedFile);
      setSelectedFile(null);
      setSuccessMessage("Document uploaded successfully.");
      await loadDocuments();
      showToast("Document uploaded and queued for indexing.", "success");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Upload failed.");
      showToast("Upload failed. Please try again.", "error");
    } finally {
      setIsUploading(false);
    }
  }

  async function onDelete(documentId: number) {
    if (!token) {
      return;
    }
    setErrorMessage("");
    setSuccessMessage("");
    setActiveDocumentId(documentId);
    try {
      await deleteDocument(token, documentId);
      setSuccessMessage("Document deleted.");
      await loadDocuments();
      showToast("Document removed from the workspace.", "success");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Delete failed.");
      showToast("Delete failed. Please retry.", "error");
    } finally {
      setActiveDocumentId(null);
    }
  }

  async function onDownload(documentId: number, filename: string) {
    if (!token) {
      return;
    }
    setErrorMessage("");
    setSuccessMessage("");
    setActiveDocumentId(documentId);
    try {
      await downloadDocument(token, documentId, filename);
      setSuccessMessage("Download started.");
      showToast("Download started.", "info");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Download failed.");
      showToast("Download failed. Please retry.", "error");
    } finally {
      setActiveDocumentId(null);
    }
  }

  return (
    <AppShell
      title={`Good morning, ${user?.name ?? "team"}`}
      subtitle="Your AI operations overview across documents, conversations, and workflows."
      actions={
        <>
          <Link className="btn-secondary" to="/assistant">
            Ask AI
          </Link>
          <Link className="btn-primary" to="/documents">
            Upload document
          </Link>
        </>
      }
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Documents processed", value: indexedDocuments },
          { label: "AI conversations", value: conversationCount },
          { label: "Active workflows", value: activeWorkflows },
          { label: "Team members", value: teamMembers },
        ].map((stat) => (
          <article key={stat.label} className="panel-card">
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900">{stat.value}</p>
          </article>
        ))}
      </section>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">AI usage chart</h2>
          <div className="mt-4 space-y-3">
            {[
              { label: "Mon", value: 32 },
              { label: "Tue", value: 52 },
              { label: "Wed", value: 41 },
              { label: "Thu", value: 64 },
              { label: "Fri", value: 48 },
            ].map((point) => (
              <div key={point.label} className="flex items-center gap-3">
                <span className="w-8 text-xs text-slate-500">{point.label}</span>
                <div className="h-2 flex-1 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-blue-600" style={{ width: `${point.value}%` }} />
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="panel-card">
          <h2 className="text-lg font-semibold">Quick actions</h2>
          <div className="mt-4 space-y-2">
            <Link className="btn-secondary w-full justify-start" to="/documents">
              Upload document
            </Link>
            <Link className="btn-secondary w-full justify-start" to="/assistant">
              Ask AI
            </Link>
            <Link className="btn-secondary w-full justify-start" to="/workflows">
              Create workflow
            </Link>
          </div>
          <img
            src={welcomeIllustration}
            alt="Welcome illustration for operations dashboard"
            className="mt-5 w-full rounded-xl border border-slate-200"
          />
        </article>
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <article className="panel-card">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Document activity</h2>
            <button type="button" className="btn-secondary" onClick={loadDocuments} disabled={isLoadingDocuments}>
              Refresh
            </button>
          </div>
          {isLoadingDocuments ? (
            <div className="mt-4 space-y-2">
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
            </div>
          ) : documents.length === 0 ? (
            <div className="mt-4">
              <StateBlock
                title="No documents uploaded yet"
                description="Upload your first policy or SOP to activate retrieval and AI answers."
              />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="px-2 py-2">Document</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Created</th>
                    <th className="px-2 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.slice(0, 6).map((document) => (
                    <tr key={document.id} className="border-b border-slate-100">
                      <td className="px-2 py-2 text-slate-900">{document.filename}</td>
                      <td className="px-2 py-2">
                        <span
                          className={`badge ${
                            document.status === "indexed"
                              ? "bg-emerald-100 text-emerald-700"
                              : document.status === "processing"
                                ? "bg-amber-100 text-amber-700"
                                : document.status === "failed"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {document.status}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-slate-600">{new Date(document.created_at).toLocaleDateString()}</td>
                      <td className="px-2 py-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="btn-secondary px-3 py-1 text-xs"
                            onClick={() => onDownload(document.id, document.filename)}
                            disabled={activeDocumentId === document.id || document.status === "deleted"}
                          >
                            Download
                          </button>
                          <button
                            type="button"
                            className="btn-danger px-3 py-1 text-xs"
                            onClick={() => onDelete(document.id)}
                            disabled={activeDocumentId === document.id || document.status === "deleted"}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="panel-card">
          <h2 className="text-lg font-semibold">Quick upload</h2>
          <p className="mt-1 text-sm text-slate-600">Drop PDF, DOCX, or TXT files for RAG indexing.</p>
          <form className="mt-4 space-y-3" onSubmit={onUpload}>
            <input
              type="file"
              accept={allowedExtensions.join(",")}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setSelectedFile(file);
              }}
              className="input-base"
            />
            <button type="submit" className="btn-primary w-full" disabled={isUploading}>
              {isUploading ? "Uploading..." : "Upload document"}
            </button>
          </form>
          {errorMessage ? <p className="mt-3 text-sm text-red-600">{errorMessage}</p> : null}
          {successMessage ? <p className="mt-3 text-sm text-emerald-700">{successMessage}</p> : null}
        </article>
      </section>
    </AppShell>
  );
}
