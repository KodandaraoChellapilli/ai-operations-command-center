import { useEffect, useMemo, useState } from "react";
import agentsImage from "../assets/illustrations/agents-network.svg";
import analyticsImage from "../assets/illustrations/analytics-overview.svg";
import knowledgeImage from "../assets/illustrations/knowledge-base.svg";
import settingsImage from "../assets/illustrations/settings-shield.svg";
import { AppShell } from "../components/AppShell";
import { StateBlock } from "../components/StateBlock";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";
import { executeAgent, listAgentRuns, listAgents } from "../services/agentApi";
import { fetchAnalyticsOverview } from "../services/analyticsApi";
import { fetchBillingSummary, updateBillingPlan } from "../services/billingApi";
import { deleteDocument, downloadDocument, listDocuments } from "../services/documentApi";
import { updateOrganizationSettings, fetchOrganizationSettings } from "../services/organizationApi";
import {
  listNotifications,
  deleteNotification,
  markNotificationRead,
} from "../services/workflowApi";
import {
  deleteOrganizationUser,
  inviteOrganizationUser,
  listOrganizationUsers,
  updateOrganizationUser,
} from "../services/userManagementApi";
import type { RoleType, User } from "../types/auth";
import type { DocumentItem } from "../types/document";
import type { AgentCatalogItem, AgentExecutionResponse, AgentRun } from "../types/agent";
import type { AnalyticsOverview } from "../types/analytics";
import type { BillingSummary, OrganizationSettings } from "../types/organization";
import type { NotificationItem } from "../types/workflow";

export function KnowledgeBasePage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(false);
  const [activeDocumentId, setActiveDocumentId] = useState<number | null>(null);

  async function loadDocuments() {
    if (!token) return;
    setIsLoading(true);
    try {
      setDocuments(await listDocuments(token));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load knowledge base documents.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const documentTypes = useMemo(
    () => Array.from(new Set(documents.map((item) => item.content_type))).sort(),
    [documents],
  );
  const filteredDocuments = useMemo(
    () =>
      documents.filter((item) => {
        const matchesQuery = item.filename.toLowerCase().includes(query.toLowerCase());
        const matchesStatus = statusFilter === "all" || item.status === statusFilter;
        const matchesType = typeFilter === "all" || item.content_type === typeFilter;
        return matchesQuery && matchesStatus && matchesType;
      }),
    [documents, query, statusFilter, typeFilter],
  );

  async function onOpenDocument(document: DocumentItem) {
    if (!token) return;
    setActiveDocumentId(document.id);
    try {
      await downloadDocument(token, document.id, document.filename);
      showToast("Document download started.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to open document.", "error");
    } finally {
      setActiveDocumentId(null);
    }
  }

  async function onDeleteDocument(document: DocumentItem) {
    if (!token) return;
    setActiveDocumentId(document.id);
    try {
      await deleteDocument(token, document.id);
      showToast("Document deleted.", "success");
      await loadDocuments();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to delete document.", "error");
    } finally {
      setActiveDocumentId(null);
    }
  }

  return (
    <AppShell
      title="Knowledge Base"
      subtitle="Curate, validate, and monitor internal knowledge collections powering RAG quality."
      actions={
        <button className="btn-secondary" type="button" onClick={() => void loadDocuments()} disabled={isLoading}>
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <section className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Indexed documents</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <input className="input-base" placeholder="Search..." value={query} onChange={(event) => setQuery(event.target.value)} />
            <select className="input-base" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="indexed">Indexed</option>
              <option value="processing">Processing</option>
              <option value="failed">Failed</option>
            </select>
            <select className="input-base" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="all">All categories</option>
              {documentTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          {isLoading ? (
            <div className="mt-4 space-y-2">
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
            </div>
          ) : filteredDocuments.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">No documents found for the current filters.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="px-2 py-2">Filename</th>
                    <th className="px-2 py-2">Status</th>
                    <th className="px-2 py-2">Category</th>
                    <th className="px-2 py-2">Metadata</th>
                    <th className="px-2 py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDocuments.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100">
                      <td className="px-2 py-2">{item.filename}</td>
                      <td className="px-2 py-2">{item.status}</td>
                      <td className="px-2 py-2">{item.content_type}</td>
                      <td className="px-2 py-2">
                        {Math.ceil(item.file_size / 1024)} KB · {new Date(item.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex gap-2">
                          <button className="btn-secondary px-3 py-1 text-xs" onClick={() => void onOpenDocument(item)} disabled={activeDocumentId === item.id}>
                            Open
                          </button>
                          <button className="btn-danger px-3 py-1 text-xs" onClick={() => void onDeleteDocument(item)} disabled={activeDocumentId === item.id}>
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
          <h2 className="text-lg font-semibold">Knowledge overview</h2>
          <img src={knowledgeImage} alt="Illustration of structured enterprise knowledge base" className="mt-4 w-full rounded-xl border border-slate-200 float-soft" />
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            <p>Total docs: {documents.length}</p>
            <p>Indexed docs: {documents.filter((item) => item.status === "indexed").length}</p>
            <p>Failed docs: {documents.filter((item) => item.status === "failed").length}</p>
          </div>
        </article>
      </section>
    </AppShell>
  );
}

export function AgentsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState<AgentCatalogItem[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [message, setMessage] = useState("");
  const [latestResult, setLatestResult] = useState<AgentExecutionResponse | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function loadData() {
    if (!token) return;
    setIsLoading(true);
    try {
      const [catalogData, runsData] = await Promise.all([listAgents(token), listAgentRuns(token)]);
      setCatalog(catalogData);
      setRuns(runsData);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load agents.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onExecute() {
    if (!token || !message.trim()) return;
    setIsExecuting(true);
    try {
      const result = await executeAgent(token, message.trim());
      setLatestResult(result);
      setMessage("");
      showToast(`Executed ${result.selected_agent}.`, "success");
      await loadData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Agent execution failed.", "error");
    } finally {
      setIsExecuting(false);
    }
  }

  return (
    <AppShell
      title="AI Agents"
      subtitle="Operate specialized agents for knowledge, workflow orchestration, support, and analytics."
      actions={
        <button className="btn-secondary" type="button" onClick={() => void loadData()} disabled={isLoading}>
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <section className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Agent fleet status</h2>
          <div className="mt-4 space-y-3">
            {isLoading ? (
              <>
                <div className="skeleton h-16" />
                <div className="skeleton h-16" />
              </>
            ) : null}
            {!isLoading && catalog.length === 0 ? (
              <StateBlock
                title="No agents available"
                description="Agent catalog is empty. Verify backend startup and retry refresh."
              />
            ) : null}
            {catalog.map((row) => (
              <div key={row.name} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{row.display_name}</p>
                  <p className="text-xs text-slate-500">{row.description}</p>
                </div>
                <span className={`badge ${row.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                  {row.status}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-700">Execute agent</p>
            <textarea
              className="input-base mt-2 min-h-24"
              placeholder="Enter a request for the agent orchestrator..."
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <button className="btn-primary mt-3" type="button" onClick={onExecute} disabled={isExecuting || !message.trim()}>
              {isExecuting ? "Executing..." : "Execute"}
            </button>
            {latestResult ? (
              <div className="mt-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
                <p className="font-medium">Selected agent: {latestResult.selected_agent}</p>
                <p className="mt-1 whitespace-pre-wrap">{latestResult.response}</p>
              </div>
            ) : null}
          </div>
        </article>
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Orchestration map</h2>
          <img src={agentsImage} alt="Agent orchestration network diagram" className="mt-4 w-full rounded-xl border border-slate-200" />
          <h3 className="mt-4 text-sm font-semibold text-slate-700">Execution history</h3>
          <div className="mt-2 max-h-56 space-y-2 overflow-y-auto">
            {runs.length === 0 ? <p className="text-sm text-slate-500">No executions yet.</p> : null}
            {runs.map((run) => (
              <div key={run.id} className="rounded-lg border border-slate-200 p-2 text-xs">
                <p className="font-semibold text-slate-700">{run.selected_agent}</p>
                <p className="line-clamp-2 text-slate-500">{run.message}</p>
                <p className="mt-1 text-slate-400">{new Date(run.created_at).toLocaleString()}</p>
              </div>
            ))}
          </div>
        </article>
      </section>
    </AppShell>
  );
}

export function AnalyticsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function loadOverview() {
    if (!token) return;
    setIsLoading(true);
    try {
      setOverview(await fetchAnalyticsOverview(token));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load analytics.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const summaryCards = overview
    ? [
        ["Documents indexed", String(overview.documents_indexed)],
        ["AI conversations", String(overview.ai_conversations)],
        ["Workflow executions", String(overview.workflow_executions)],
        ["Active users (30d)", String(overview.active_users_30d)],
      ]
    : [];

  return (
    <AppShell
      title="Analytics"
      subtitle="Measure adoption, quality, workflow outcomes, and operational cost efficiency."
      actions={
        <button className="btn-secondary" type="button" onClick={() => void loadOverview()} disabled={isLoading}>
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <section className="grid gap-4 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, index) => <div key={index} className="panel-card skeleton h-24" />)
          : summaryCards.map(([label, value]) => (
          <article key={label} className="panel-card fade-in-up">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </article>
        ))}
      </section>
      {!isLoading && !overview ? (
        <section className="mt-4">
          <StateBlock
            title="Analytics not available yet"
            description="No analytics payload is available. Generate activity and refresh this page."
          />
        </section>
      ) : null}

      <section className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Usage timeline</h2>
          <img src={analyticsImage} alt="Analytics dashboard visual with trend and KPI cards" className="mt-4 w-full rounded-xl border border-slate-200" />
        </article>
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Activity trends (last 7 days)</h2>
          <div className="mt-4 space-y-3">
            {(overview?.conversations_series ?? []).map((point) => (
              <div key={point.date} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span>{point.date}</span>
                  <span>{point.value}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-blue-600"
                    style={{
                      width: `${overview && overview.ai_conversations > 0 ? Math.max(6, Math.round((point.value / overview.ai_conversations) * 100)) : 6}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </AppShell>
  );
}

export function OrganizationSettingsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [settings, setSettings] = useState<OrganizationSettings | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function loadSettings() {
    if (!token) return;
    setIsLoading(true);
    try {
      setSettings(await fetchOrganizationSettings(token));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load organization settings.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onSave() {
    if (!token || !settings) return;
    setIsSaving(true);
    try {
      const updated = await updateOrganizationSettings(token, {
        name: settings.name,
        description: settings.description,
        logo_url: settings.logo_url,
      });
      setSettings(updated);
      showToast("Organization settings saved.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to save settings.", "error");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <AppShell
      title="Organization Settings"
      subtitle="Control security posture, workspace identity, and integration behavior."
      actions={
        <button className="btn-primary" type="button" onClick={onSave} disabled={isSaving || !settings}>
          {isSaving ? "Saving..." : "Save changes"}
        </button>
      }
    >
      <section className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <article className="panel-card space-y-4">
          <h2 className="text-lg font-semibold">Workspace profile</h2>
          {isLoading ? <div className="skeleton h-24" /> : null}
          {!isLoading && !settings ? (
            <StateBlock
              title="Settings unavailable"
              description="Organization settings could not be loaded. Check permissions and retry."
              tone="warning"
            />
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm text-slate-600">
              Organization name
              <input
                className="input-base mt-1"
                value={settings?.name ?? ""}
                onChange={(event) => setSettings((prev) => (prev ? { ...prev, name: event.target.value } : prev))}
              />
            </label>
            <label className="text-sm text-slate-600">
              Logo URL
              <input className="input-base mt-1" value={settings?.logo_url ?? ""} onChange={(event) => setSettings((prev) => (prev ? { ...prev, logo_url: event.target.value } : prev))} placeholder="https://..." />
            </label>
            <label className="text-sm text-slate-600">
              Organization profile
              <textarea
                className="input-base mt-1 min-h-24"
                value={settings?.description ?? ""}
                onChange={(event) => setSettings((prev) => (prev ? { ...prev, description: event.target.value } : prev))}
              />
            </label>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
            Last sync: {settings ? new Date(settings.created_at).toLocaleString() : "Not loaded"}
          </div>
        </article>
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Security controls</h2>
          <img src={settingsImage} alt="Security and trust illustration" className="mt-4 w-full rounded-xl border border-slate-200" />
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            <p>Role-based access: Enabled</p>
            <p>Audit logging: Enabled</p>
            <p>Subscription: {settings?.subscription_plan ?? "N/A"}</p>
          </div>
        </article>
      </section>
    </AppShell>
  );
}

export function UserManagementPage() {
  const { token, user } = useAuth();
  const canManageUsers = user?.role === "Admin";

  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [inviteForm, setInviteForm] = useState({ name: "", email: "", password: "", role: "Employee" as RoleType });
  const [isInviting, setIsInviting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function loadUsers() {
    if (!token) return;
    setIsLoading(true);
    try {
      setUsers(await listOrganizationUsers(token));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load users.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (item) =>
          item.name.toLowerCase().includes(query.toLowerCase()) ||
          item.email.toLowerCase().includes(query.toLowerCase()),
      ),
    [users, query],
  );

  async function onInvite() {
    if (!token || !canManageUsers) return;
    setIsInviting(true);
    try {
      await inviteOrganizationUser(token, inviteForm);
      setInviteForm({ name: "", email: "", password: "", role: "Employee" });
      showToast("User invited successfully.", "success");
      await loadUsers();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to invite user.", "error");
    } finally {
      setIsInviting(false);
    }
  }

  async function onRoleChange(userId: number, role: RoleType) {
    if (!token || !canManageUsers) return;
    try {
      await updateOrganizationUser(token, userId, { role });
      showToast("User role updated.", "success");
      await loadUsers();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to update role.", "error");
    }
  }

  async function onDelete(userId: number) {
    if (!token || !canManageUsers) return;
    try {
      await deleteOrganizationUser(token, userId);
      showToast("User deleted.", "success");
      await loadUsers();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to delete user.", "error");
    }
  }

  return (
    <AppShell
      title="User Management"
      subtitle="Invite teammates, manage roles, and enforce access boundaries across your organization."
      actions={
        <button className="btn-secondary" type="button" onClick={() => void loadUsers()} disabled={isLoading}>
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <section className="panel-card space-y-4">
        <div className="grid gap-3 md:grid-cols-4">
          <input className="input-base" placeholder="Name" value={inviteForm.name} onChange={(event) => setInviteForm((prev) => ({ ...prev, name: event.target.value }))} />
          <input className="input-base" placeholder="Email" value={inviteForm.email} onChange={(event) => setInviteForm((prev) => ({ ...prev, email: event.target.value }))} />
          <input className="input-base" placeholder="Temp password" type="password" value={inviteForm.password} onChange={(event) => setInviteForm((prev) => ({ ...prev, password: event.target.value }))} />
          <select className="input-base" value={inviteForm.role} onChange={(event) => setInviteForm((prev) => ({ ...prev, role: event.target.value as RoleType }))}>
            <option value="Admin">Admin</option>
            <option value="Manager">Manager</option>
            <option value="Employee">Employee</option>
          </select>
        </div>
        <button className="btn-primary" type="button" onClick={onInvite} disabled={isInviting || !canManageUsers}>
          {isInviting ? "Inviting..." : "Invite user"}
        </button>
        {!canManageUsers ? <p className="text-sm text-amber-700">Admin role required to invite, update role, or delete users.</p> : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Team directory</h2>
          <input className="input-base max-w-xs" placeholder="Search users..." value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="mt-4 overflow-x-auto">
          {isLoading ? <div className="skeleton h-24" /> : null}
          {!isLoading && filteredUsers.length === 0 ? (
            <StateBlock
              title="No users found"
              description="No users match your current search. Try a different search or invite a new user."
            />
          ) : null}
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="px-2 py-2">User</th>
                <th className="px-2 py-2">Role</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2">Last active</th>
                <th className="px-2 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="px-2 py-2 font-medium text-slate-900">
                    {item.name}
                    <p className="text-xs text-slate-500">{item.email}</p>
                  </td>
                  <td className="px-2 py-2">{item.role}</td>
                  <td className="px-2 py-2">
                    <span
                      className={`badge ${
                        item.id === user?.id
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {item.id === user?.id ? "Current User" : "Active"}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-slate-600">{item.organization_name}</td>
                  <td className="px-2 py-2">
                    <div className="flex gap-2">
                      <select
                        className="input-base max-w-28 px-2 py-1 text-xs"
                        value={item.role}
                        onChange={(event) => void onRoleChange(item.id, event.target.value as RoleType)}
                        disabled={item.id === user?.id || !canManageUsers}
                      >
                        <option value="Admin">Admin</option>
                        <option value="Manager">Manager</option>
                        <option value="Employee">Employee</option>
                      </select>
                      <button className="btn-danger px-3 py-1 text-xs" type="button" onClick={() => void onDelete(item.id)} disabled={item.id === user?.id || !canManageUsers}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}

export function BillingPage() {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function loadSummary() {
    if (!token) return;
    setIsLoading(true);
    try {
      setSummary(await fetchBillingSummary(token));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load billing summary.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onPlanChange(plan: string) {
    if (!token || !summary) return;
    setIsUpdating(true);
    try {
      const updated = await updateBillingPlan(token, {
        subscription_plan: plan,
        subscription_status: summary.subscription_status,
        monthly_token_quota: summary.monthly_token_quota,
      });
      setSummary(updated);
      showToast("Plan updated.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to update plan.", "error");
    } finally {
      setIsUpdating(false);
    }
  }

  return (
    <AppShell
      title="Billing"
      subtitle="Manage plans, invoices, and usage quotas. Payment provider can remain unconfigured."
      actions={
        <button className="btn-secondary" type="button" onClick={() => void loadSummary()} disabled={isLoading}>
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <section className="grid gap-4 lg:grid-cols-3">
        <article className="panel-card lg:col-span-2">
          <h2 className="text-lg font-semibold">Current plan</h2>
          <p className="mt-2 text-3xl font-semibold text-blue-700">{summary?.subscription_plan ?? "N/A"}</p>
          <p className="mt-1 text-sm text-slate-600">
            Status: {summary?.subscription_status ?? "N/A"} · Monthly token quota: {summary?.monthly_token_quota ?? 0}
          </p>
          {user?.role === "Admin" ? (
            <select
              className="input-base mt-3 max-w-xs"
              value={summary?.subscription_plan ?? "starter"}
              onChange={(event) => void onPlanChange(event.target.value)}
              disabled={isUpdating || !summary}
            >
              <option value="starter">starter</option>
              <option value="professional">professional</option>
              <option value="enterprise">enterprise</option>
            </select>
          ) : null}
          <div className="mt-4 rounded-xl border border-dashed border-blue-300 bg-blue-50 p-4 text-sm text-blue-800">
            Payment provider: {summary?.payment_provider_status ?? "Not Configured"}
          </div>
        </article>
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Usage snapshot</h2>
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            <p>Indexed documents: {summary?.usage_documents_indexed ?? 0}</p>
            <p>AI conversations this month: {summary?.usage_ai_conversations_month ?? 0}</p>
            <p>Workflow runs this month: {summary?.usage_workflow_runs_month ?? 0}</p>
            <p>Active users (30d): {summary?.usage_active_users_30d ?? 0}</p>
          </div>
        </article>
      </section>
      {isLoading ? (
        <section className="mt-4">
          <div className="skeleton h-20" />
        </section>
      ) : null}
      {!isLoading && !summary ? (
        <section className="mt-4">
          <StateBlock
            title="Billing summary unavailable"
            description="Billing data could not be loaded. Refresh after confirming organization access."
            tone="warning"
          />
        </section>
      ) : null}
    </AppShell>
  );
}

export function NotificationsPage() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  async function loadNotifications() {
    if (!token) return;
    setIsLoading(true);
    try {
      setNotifications(await listNotifications(token));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load notifications.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onRead(item: NotificationItem) {
    if (!token) return;
    try {
      await markNotificationRead(token, item.id);
      await loadNotifications();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to mark notification read.", "error");
    }
  }

  async function onDelete(item: NotificationItem) {
    if (!token) return;
    try {
      await deleteNotification(token, item.id);
      await loadNotifications();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to delete notification.", "error");
    }
  }

  return (
    <AppShell
      title="Notifications"
      subtitle="Stay current on approvals, ingestion results, and AI operations alerts."
      actions={
        <button className="btn-secondary" onClick={() => void loadNotifications()} type="button" disabled={isLoading}>
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <section className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Recent notifications</h2>
          {isLoading ? (
            <div className="mt-4 space-y-2">
              <div className="skeleton h-12" />
              <div className="skeleton h-12" />
              <div className="skeleton h-12" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="mt-4">
              <StateBlock
                title="No notifications yet"
                description="New workflow approvals and assistant events will appear here."
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
            {notifications.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{item.channel}</p>
                  <span
                    className={`badge ${
                      item.status === "read"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.message}</p>
                <p className="mt-2 text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</p>
                <div className="mt-2 flex gap-2">
                  <button className="btn-secondary px-3 py-1 text-xs" onClick={() => void onRead(item)} type="button">
                    Mark read
                  </button>
                  <button className="btn-danger px-3 py-1 text-xs" onClick={() => void onDelete(item)} type="button">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
          )}
        </article>
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Notification insights</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <p>Total notifications: {notifications.length}</p>
            <p>Unread: {notifications.filter((item) => item.status !== "read").length}</p>
            <p>Read: {notifications.filter((item) => item.status === "read").length}</p>
          </div>
        </article>
      </section>
    </AppShell>
  );
}
