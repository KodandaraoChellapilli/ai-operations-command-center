# Stage 6 Agent Architecture

## Overview

Stage 6 introduces a LangGraph-orchestrated multi-agent layer for operational AI tasks.

The orchestration endpoint is:

- `POST /api/v1/agents/orchestrate`

The orchestrator selects one specialized agent per request using intent routing rules.

## Agent Responsibilities

### Knowledge Agent

- Responsibility: answer knowledge questions from indexed company documents.
- Inputs: user message + organization scope.
- Uses: `RagService.similarity_search(...)`.
- Outputs: evidence-backed response and knowledge summary.

### Customer Support Agent

- Responsibility: classify support issues and produce operational support actions.
- Inputs: user message (issue context), optional knowledge context.
- Outputs: priority (`high`/`medium`/`low`) and recommended next actions.

### Workflow Agent

- Responsibility: translate operational requests into deterministic workflow steps.
- Inputs: user message (process/automation intent).
- Outputs: workflow execution plan (parse, validate, execute, notify).

### Analytics Agent

- Responsibility: produce tenant-scoped operational metrics.
- Inputs: organization scope.
- Outputs: summarized KPIs (documents total/indexed, conversation volume).

## LangGraph Orchestration Design

Implemented in:

- `backend/app/agents/orchestrator.py`

Graph nodes:

1. `route` node:
   - Performs keyword intent classification.
   - Chooses one of: `knowledge_agent`, `support_agent`, `workflow_agent`, `analytics_agent`.
2. Selected specialized node executes and writes:
   - `final_response`
   - agent-specific summary fields
3. Flow terminates at `END`.

State model:

- `backend/app/agents/state.py` (`AgentState` TypedDict)
- Includes message, organization scope, selected agent, final response, and summaries.

## Backend Integration

- Route: `backend/app/api/routes/agents.py`
- Authentication: existing JWT dependency (`get_current_user`).
- Tenant isolation: agent orchestration executes within current user's organization scope.

## Extensibility Notes

- Add new agent by:
  1. implementing an agent class with `run(state) -> state updates`,
  2. registering node in `orchestrator.py`,
  3. extending route map in conditional edges.
- Replace keyword router with LLM classifier without changing specialized node contracts.
