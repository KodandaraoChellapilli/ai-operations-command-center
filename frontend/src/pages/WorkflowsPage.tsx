import { useEffect, useState } from "react";
import { AppShell } from "../components/AppShell";
import { StateBlock } from "../components/StateBlock";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";
import {
  createTicket,
  createWorkflowDefinition,
  deleteWorkflowDefinition,
  executeWorkflow,
  listTickets,
  listWorkflowDefinitions,
  listWorkflowRuns,
  updateTicketStatus,
  updateWorkflowDefinition,
} from "../services/workflowApi";
import type { TicketPriority, TicketStatus, WorkflowDefinition, WorkflowRun, Ticket } from "../types/workflow";

export function WorkflowsPage() {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const [definitions, setDefinitions] = useState<WorkflowDefinition[]>([]);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedWorkflowName, setSelectedWorkflowName] = useState("");
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [newWorkflow, setNewWorkflow] = useState({ name: "", trigger: "", action: "", status: "active" });
  const [workflowDrafts, setWorkflowDrafts] = useState<Record<number, { trigger: string; action: string; status: string }>>({});
  const [newTicket, setNewTicket] = useState({
    title: "",
    description: "",
    priority: "medium" as TicketPriority,
  });
  const canManageDefinitions = user?.role === "Admin" || user?.role === "Manager";

  async function loadData() {
    if (!token) return;
    setIsLoading(true);
    try {
      const [definitionsData, runsData, ticketsData] = await Promise.all([
        listWorkflowDefinitions(token),
        listWorkflowRuns(token),
        listTickets(token),
      ]);
      setDefinitions(definitionsData);
      setRuns(runsData);
      setTickets(ticketsData);
      if (!selectedWorkflowName && definitionsData.length > 0) {
        setSelectedWorkflowName(definitionsData[0].name);
      }
      setWorkflowDrafts((prev) => {
        const next: Record<number, { trigger: string; action: string; status: string }> = {};
        for (const item of definitionsData) {
          next[item.id] = prev[item.id] ?? { trigger: item.trigger, action: item.action, status: item.status };
        }
        return next;
      });
      if (!selectedTicketId && ticketsData.length > 0) {
        setSelectedTicketId(ticketsData[0].id);
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load workflows.", "error");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function onCreateWorkflow() {
    if (!token || !canManageDefinitions || !newWorkflow.name.trim() || !newWorkflow.trigger.trim() || !newWorkflow.action.trim()) return;
    try {
      await createWorkflowDefinition(token, newWorkflow);
      setNewWorkflow({ name: "", trigger: "", action: "", status: "active" });
      showToast("Workflow created.", "success");
      await loadData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to create workflow.", "error");
    }
  }

  async function onUpdateWorkflow(workflow: WorkflowDefinition) {
    if (!token || !canManageDefinitions) return;
    try {
      const draft = workflowDrafts[workflow.id] ?? {
        trigger: workflow.trigger,
        action: workflow.action,
        status: workflow.status,
      };
      await updateWorkflowDefinition(token, workflow.id, {
        trigger: draft.trigger,
        action: draft.action,
        status: draft.status,
      });
      showToast("Workflow updated.", "success");
      await loadData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to update workflow.", "error");
    }
  }

  async function onDeleteWorkflow(workflowId: number) {
    if (!token || !canManageDefinitions) return;
    try {
      await deleteWorkflowDefinition(token, workflowId);
      showToast("Workflow deleted.", "success");
      await loadData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to delete workflow.", "error");
    }
  }

  async function onCreateTicket() {
    if (!token || !newTicket.title.trim() || !newTicket.description.trim()) return;
    try {
      await createTicket(token, newTicket);
      setNewTicket({ title: "", description: "", priority: "medium" });
      showToast("Ticket created.", "success");
      await loadData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to create ticket.", "error");
    }
  }

  async function onUpdateTicketStatus(ticketId: number, status: TicketStatus) {
    if (!token) return;
    try {
      await updateTicketStatus(token, ticketId, status);
      showToast("Ticket status updated.", "success");
      await loadData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to update ticket status.", "error");
    }
  }

  async function onExecuteWorkflow() {
    if (!token || !selectedWorkflowName || !selectedTicketId) return;
    try {
      await executeWorkflow(token, { workflow_name: selectedWorkflowName, ticket_id: selectedTicketId });
      showToast("Workflow executed.", "success");
      await loadData();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to execute workflow.", "error");
    }
  }

  return (
    <AppShell
      title="Workflows"
      subtitle="Create, manage, and execute organization workflows with ticket-linked history."
      actions={
        <button className="btn-secondary" type="button" onClick={() => void loadData()} disabled={isLoading}>
          {isLoading ? "Refreshing..." : "Refresh"}
        </button>
      }
    >
      <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Workflow definitions</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <input
              className="input-base"
              placeholder="Workflow name"
              value={newWorkflow.name}
              onChange={(event) => setNewWorkflow((prev) => ({ ...prev, name: event.target.value }))}
            />
            <input
              className="input-base"
              placeholder="Trigger"
              value={newWorkflow.trigger}
              onChange={(event) => setNewWorkflow((prev) => ({ ...prev, trigger: event.target.value }))}
            />
            <textarea
              className="input-base md:col-span-2 min-h-20"
              placeholder="Action steps / instructions"
              value={newWorkflow.action}
              onChange={(event) => setNewWorkflow((prev) => ({ ...prev, action: event.target.value }))}
            />
          </div>
          <button className="btn-primary mt-3" type="button" onClick={() => void onCreateWorkflow()} disabled={!canManageDefinitions}>
            Create workflow
          </button>
          {!canManageDefinitions ? <p className="mt-2 text-sm text-amber-700">Manager or Admin role required to manage workflow definitions.</p> : null}

          {isLoading ? (
            <div className="mt-4 space-y-2">
              <div className="skeleton h-12" />
              <div className="skeleton h-12" />
            </div>
          ) : definitions.length === 0 ? (
            <div className="mt-4">
              <StateBlock
                title="No workflows yet"
                description="Create your first workflow definition to start automation runs."
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {definitions.map((workflow) => (
                <div key={workflow.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">
                      {workflow.name} {workflow.is_system ? "(System)" : ""}
                    </p>
                    <span className={`badge ${workflow.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                      {workflow.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">Trigger: {workflow.trigger}</p>
                  <p className="mt-1 text-sm text-slate-600 line-clamp-2">Action: {workflow.action}</p>
                  {!workflow.is_system ? (
                    <div className="mt-3 space-y-2">
                      <input
                        className="input-base"
                        value={workflowDrafts[workflow.id]?.trigger ?? workflow.trigger}
                        onChange={(event) =>
                          setWorkflowDrafts((prev) => ({
                            ...prev,
                            [workflow.id]: {
                              trigger: event.target.value,
                              action: prev[workflow.id]?.action ?? workflow.action,
                              status: prev[workflow.id]?.status ?? workflow.status,
                            },
                          }))
                        }
                      />
                      <textarea
                        className="input-base min-h-16"
                        value={workflowDrafts[workflow.id]?.action ?? workflow.action}
                        onChange={(event) =>
                          setWorkflowDrafts((prev) => ({
                            ...prev,
                            [workflow.id]: {
                              trigger: prev[workflow.id]?.trigger ?? workflow.trigger,
                              action: event.target.value,
                              status: prev[workflow.id]?.status ?? workflow.status,
                            },
                          }))
                        }
                      />
                      <select
                        className="input-base"
                        value={workflowDrafts[workflow.id]?.status ?? workflow.status}
                        onChange={(event) =>
                          setWorkflowDrafts((prev) => ({
                            ...prev,
                            [workflow.id]: {
                              trigger: prev[workflow.id]?.trigger ?? workflow.trigger,
                              action: prev[workflow.id]?.action ?? workflow.action,
                              status: event.target.value,
                            },
                          }))
                        }
                      >
                        <option value="active">active</option>
                        <option value="paused">paused</option>
                      </select>
                    <div className="flex gap-2">
                      <button className="btn-secondary px-3 py-1 text-xs" type="button" onClick={() => void onUpdateWorkflow(workflow)} disabled={!canManageDefinitions}>
                        Save
                      </button>
                      <button className="btn-danger px-3 py-1 text-xs" type="button" onClick={() => void onDeleteWorkflow(workflow.id)} disabled={!canManageDefinitions}>
                        Delete
                      </button>
                    </div>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="panel-card">
          <h2 className="text-lg font-semibold">Execute workflow</h2>
          <div className="mt-3 space-y-3">
            <select className="input-base" value={selectedWorkflowName} onChange={(event) => setSelectedWorkflowName(event.target.value)}>
              {definitions.map((item) => (
                <option key={item.id} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
            <select
              className="input-base"
              value={selectedTicketId ?? ""}
              onChange={(event) => setSelectedTicketId(Number(event.target.value))}
            >
              {tickets.map((ticket) => (
                <option key={ticket.id} value={ticket.id}>
                  #{ticket.id} {ticket.title}
                </option>
              ))}
            </select>
            <button
              className="btn-primary w-full"
              type="button"
              onClick={() => void onExecuteWorkflow()}
              disabled={!selectedWorkflowName || !selectedTicketId}
            >
              Execute
            </button>
            {definitions.length === 0 || tickets.length === 0 ? (
              <StateBlock
                title="Execution requires workflow + ticket"
                description="Create at least one workflow definition and one ticket before running automation."
                tone="warning"
              />
            ) : null}
          </div>

          <h3 className="mt-5 text-sm font-semibold text-slate-700">Create ticket</h3>
          <div className="mt-2 space-y-2">
            <input
              className="input-base"
              placeholder="Ticket title"
              value={newTicket.title}
              onChange={(event) => setNewTicket((prev) => ({ ...prev, title: event.target.value }))}
            />
            <textarea
              className="input-base min-h-16"
              placeholder="Ticket description"
              value={newTicket.description}
              onChange={(event) => setNewTicket((prev) => ({ ...prev, description: event.target.value }))}
            />
            <select
              className="input-base"
              value={newTicket.priority}
              onChange={(event) => setNewTicket((prev) => ({ ...prev, priority: event.target.value as TicketPriority }))}
            >
              <option value="low">low</option>
              <option value="medium">medium</option>
              <option value="high">high</option>
            </select>
            <button className="btn-secondary w-full" type="button" onClick={() => void onCreateTicket()}>
              Create ticket
            </button>
          </div>
        </article>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-2">
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Workflow history</h2>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {runs.length === 0 ? <p className="text-sm text-slate-500">No workflow runs yet.</p> : null}
            {runs.map((run) => (
              <div key={run.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <p className="font-semibold text-slate-800">
                  Run #{run.id} · Workflow ID {run.workflow_id}
                </p>
                <p className="text-slate-600">
                  Ticket #{run.ticket_id} · {run.status} · {run.current_step}
                </p>
                <p className="text-xs text-slate-500">{new Date(run.created_at).toLocaleString()}</p>
              </div>
            ))}
          </div>
        </article>
        <article className="panel-card">
          <h2 className="text-lg font-semibold">Tickets</h2>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
            {tickets.length === 0 ? <p className="text-sm text-slate-500">No tickets yet.</p> : null}
            {tickets.map((ticket) => (
              <div key={ticket.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <p className="font-semibold text-slate-800">#{ticket.id} {ticket.title}</p>
                <p className="text-slate-600 line-clamp-2">{ticket.description}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="badge bg-blue-100 text-blue-700">{ticket.priority}</span>
                  <select
                    className="input-base max-w-40 px-2 py-1 text-xs"
                    value={ticket.status}
                    onChange={(event) => void onUpdateTicketStatus(ticket.id, event.target.value as TicketStatus)}
                  >
                    <option value="open">open</option>
                    <option value="in_progress">in_progress</option>
                    <option value="waiting_approval">waiting_approval</option>
                    <option value="approved">approved</option>
                    <option value="rejected">rejected</option>
                    <option value="resolved">resolved</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </AppShell>
  );
}
