import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { deleteDocument, downloadDocument, listDocuments, uploadDocument } from "../services/documentApi";
import type { DocumentItem } from "../types/document";

export function DashboardPage() {
  const { user, token, logout } = useAuth();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [activeDocumentId, setActiveDocumentId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const allowedExtensions = useMemo(() => [".pdf", ".docx", ".txt"], []);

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
    } finally {
      setIsLoadingDocuments(false);
    }
  }

  useEffect(() => {
    loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onLogout() {
    await logout();
  }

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
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Upload failed.");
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
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Delete failed.");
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
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setActiveDocumentId(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold text-slate-900">Company Dashboard</h1>
        <div className="flex items-center gap-2">
          <Link className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700" to="/assistant">
            Open Assistant
          </Link>
          <button className="rounded-md bg-slate-900 px-4 py-2 text-white" onClick={onLogout} type="button">
            Logout
          </button>
        </div>
      </div>
      <p className="mt-4 text-slate-700">
        Welcome, <span className="font-medium">{user?.name}</span>.
      </p>
      <div className="mt-6 rounded-xl bg-white p-5 shadow">
        <h2 className="text-lg font-semibold text-slate-900">Session</h2>
        <p className="mt-2 text-sm text-slate-700">Email: {user?.email}</p>
        <p className="text-sm text-slate-700">Role: {user?.role}</p>
        <p className="text-sm text-slate-700">Organization: {user?.organization_name}</p>
      </div>

      <section className="mt-6 rounded-xl bg-white p-5 shadow">
        <h2 className="text-lg font-semibold text-slate-900">Upload Document</h2>
        <p className="mt-1 text-sm text-slate-600">Supported file types: PDF, DOCX, TXT.</p>
        <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center" onSubmit={onUpload}>
          <input
            type="file"
            accept={allowedExtensions.join(",")}
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setSelectedFile(file);
            }}
            className="block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-60"
            disabled={isUploading}
          >
            {isUploading ? "Uploading..." : "Upload"}
          </button>
        </form>
        {errorMessage ? <p className="mt-3 text-sm text-red-600">{errorMessage}</p> : null}
        {successMessage ? <p className="mt-3 text-sm text-emerald-600">{successMessage}</p> : null}
      </section>

      <section className="mt-6 rounded-xl bg-white p-5 shadow">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Documents</h2>
          <button
            type="button"
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
            onClick={loadDocuments}
            disabled={isLoadingDocuments}
          >
            Refresh
          </button>
        </div>

        {isLoadingDocuments ? <p className="mt-4 text-sm text-slate-600">Loading documents...</p> : null}

        {!isLoadingDocuments && documents.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">No documents uploaded yet.</p>
        ) : null}

        {!isLoadingDocuments && documents.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead>
                <tr className="text-left text-slate-600">
                  <th className="px-2 py-2">File</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="px-2 py-2">Type</th>
                  <th className="px-2 py-2">Size</th>
                  <th className="px-2 py-2">Created</th>
                  <th className="px-2 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {documents.map((document) => (
                  <tr key={document.id}>
                    <td className="px-2 py-2 text-slate-900">{document.filename}</td>
                    <td className="px-2 py-2">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          document.status === "indexed"
                            ? "bg-emerald-100 text-emerald-700"
                            : document.status === "processing"
                              ? "bg-amber-100 text-amber-700"
                              : document.status === "failed"
                                ? "bg-red-100 text-red-700"
                                : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {document.status}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-slate-700">{document.content_type}</td>
                    <td className="px-2 py-2 text-slate-700">{Math.ceil(document.file_size / 1024)} KB</td>
                    <td className="px-2 py-2 text-slate-700">{new Date(document.created_at).toLocaleString()}</td>
                    <td className="px-2 py-2">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 disabled:opacity-60"
                          onClick={() => onDownload(document.id, document.filename)}
                          disabled={activeDocumentId === document.id || document.status === "deleted"}
                        >
                          Download
                        </button>
                        <button
                          type="button"
                          className="rounded-md border border-red-300 px-2 py-1 text-xs text-red-600 disabled:opacity-60"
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
        ) : null}
      </section>
    </main>
  );
}
