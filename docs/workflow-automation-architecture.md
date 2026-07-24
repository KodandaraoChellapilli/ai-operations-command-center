# Stage 7 Workflow Automation Architecture

## Goals

Stage 7 introduces a reusable workflow automation engine for:

- Ticket creation
- Ticket status updates
- Approval workflows
- Notifications
- Audit logs

The design favors extensibility so new workflows can be added without changing API contracts.

## Core Components

### Data Models

- `Ticket`: work item lifecycle (`open`, `in_progress`, `waiting_approval`, `approved`, `rejected`, `resolved`)
- `Workflow`: workflow definition (`name`, `trigger`, `action`, `status`, `is_system`)
- `WorkflowRun`: execution record for each workflow invocation
- `Approval`: human approval step for gated workflows
- `Notification`: delivery queue for in-app notifications
- `AuditLog`: immutable activity trail for compliance and debugging

### Engine

Implemented in `backend/app/services/workflow_engine.py`.

Key abstractions:

- `WorkflowHandler` protocol
  - `name`
  - `trigger`
  - `action`
  - `execute(context)`
- `WorkflowContext`
  - execution scope (db, ticket, workflow run, requester)
- `WorkflowEngine`
  - handler registry
  - ticket operations
  - workflow triggering
  - approval decisions
  - notification and audit log generation

## Built-in Workflows

- `ticket_triage`
  - Trigger: `ticket_created`
  - Action: classify high-priority tickets into approval wait state
- `approval_gate`
  - Trigger: `manual_request`
  - Action: pause run and request manager/admin approval
- `ticket_resolution`
  - Trigger: `manual_request`
  - Action: mark ticket resolved and complete workflow run

## API Endpoints

Workflow endpoints are exposed at `/api/v1/workflows`:

- `GET /definitions`
- `POST /tickets`
- `GET /tickets`
- `PATCH /tickets/{ticket_id}/status`
- `POST /runs`
- `GET /runs`
- `GET /approvals/pending`
- `POST /approvals/{approval_id}/decision`
- `GET /notifications`
- `GET /audit-logs`

## Extensibility Pattern

To add a new workflow:

1. Implement a new `WorkflowHandler` class.
2. Register it inside `WorkflowEngine.__init__` via `register_handler(...)`.
3. Trigger it through `POST /workflows/runs` using the new workflow name.

No API schema changes are required for additional workflows following this contract.
