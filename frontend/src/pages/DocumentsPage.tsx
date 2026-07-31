import { useEffect, useMemo, useState, type DragEvent } from "react";
import uploadFlow from "../assets/illustrations/upload-flow.svg";
import { AppShell } from "../components/AppShell";
import { StateBlock } from "../components/StateBlock";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";
import { deleteDocument, downloadDocument, listDocuments, uploadDocument } from "../services/documentApi";
import type { DocumentItem, DocumentStatus } from "../types/document";

export function DocumentsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | DocumentStatus>("all");
  const [activeDocumentId, setActiveDocumentId] = useState<number | null>(null);

  async function loadDocuments() {
    if (!token) {
      return;
    }
    setIsLoading(true);
    try {
      const records = await listDocuments(token);
      setDocuments(records);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Unable to load documents.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const filteredDocuments = useMemo(
    () =>
      documents.filter((document) => {
        const matchesQuery = document.filename.toLowerCase().includes(query.toLowerCase());
        const matchesStatus = statusFilter === "all" ? true : document.status === statusFilter;
        return matchesQuery && matchesStatus;
      }),
    [documents, query, statusFilter],
  );

  async function handleUpload(file: File) {
    if (!token) {
      return;
    }
    setIsUploading(true);
    try {
      await uploadDocument(token, file);
      showToast("Document uploaded. Indexing started.", "success");
      await loadDocuments();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Upload failed.", "error");
    } finally {
      setIsUploading(false);
    }
  }

  function onFileDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleUpload(file);
    }
  }

  async function onDelete(document: DocumentItem) {
    if (!token) {
      return;
    }
    setActiveDocumentId(document.id);
    try {
      await deleteDocument(token, document.id);
      showToast(`${document.filename} deleted.`, "success");
      await loadDocuments();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Delete failed.", "error");
    } finally {
      setActiveDocumentId(null);
    }
  }

  async function onDownload(document: DocumentItem) {
    if (!token) {
      return;
    }
    setActiveDocumentId(document.id);
    try {
      await downloadDocument(token, document.id, document.filename);
      showToast("Download started.", "info");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Download failed.", "error");
    } finally {
      setActiveDocumentId(null);
    }
  }

  return (
    <AppShell
      title="Documents"
      subtitle="Search, filter, upload, and monitor document indexing state."
      actions={
        <button className="btn-secondary" onClick={loadDocuments} disabled={isLoading} type="button">
          Refresh
        </button>
      }
    >
      <section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Document dashboard</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <input
              className="input-base"
              placeholder="Search by filename..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <select
              className="input-base"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "all" | DocumentStatus)}
            >
              <option value="all">All statuses</option>
              <option value="processing">Processing</option>
              <option value="indexed">Indexed</option>
              <option value="failed">Failed</option>
              <option value="deleted">Deleted</option>
            </select>
          </div>

          {isLoading ? (
            <div className="mt-4 space-y-2">
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="mt-4">
              <StateBlock
                title="No documents match current filters"
                description="Try clearing filters or upload a new document to continue."
              />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="px-2 py-2">File</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Metadata</th>
                    <th className="px-2 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDocuments.map((document) => (
                    <tr key={document.id} className="border-b border-slate-100">
                      <td className="px-2 py-2 font-medium text-slate-900">{document.filename}</td>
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
                      <td className="px-2 py-2 text-slate-600">
                        <p>{document.content_type}</p>
                        <p>{Math.ceil(document.file_size / 1024)} KB</p>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-2">
                          <button
                            className="btn-secondary px-3 py-1 text-xs"
                            type="button"
                            onClick={() => onDownload(document)}
                            disabled={activeDocumentId === document.id}
                          >
                            Download
                          </button>
                          <button
                            className="btn-danger px-3 py-1 text-xs"
                            type="button"
                            onClick={() => onDelete(document)}
                            disabled={activeDocumentId === document.id}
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
          <h2 className="text-lg font-semibold">Upload center</h2>
          <div
            className="mt-4 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-5 text-center"
            onDragOver={(event) => event.preventDefault()}
            onDrop={onFileDrop}
          >
            <p className="text-sm font-medium text-blue-700">Drag and drop documents here</p>
            <p className="mt-1 text-xs text-slate-500">Supported: PDF, DOCX, TXT</p>
            <label className="btn-primary mt-4 cursor-pointer">
              {isUploading ? "Uploading..." : "Select file"}
              <input
                type="file"
                className="hidden"
                accept=".pdf,.docx,.txt"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void handleUpload(file);
                  }
                }}
              />
            </label>
          </div>
          <img
            src={uploadFlow}
            alt="Illustration of document processing and indexing flow"
            className="mt-5 w-full rounded-xl border border-slate-200"
          />
        </article>
      </section>
    </AppShell>
  );
}
