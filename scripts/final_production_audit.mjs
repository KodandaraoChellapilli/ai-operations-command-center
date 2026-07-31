import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = "http://localhost:8000/api/v1";
const fallbackMarker = "internal retrieval context without an external llm key";

function nowTs() {
  return Date.now();
}

async function requestJson(url, options = {}) {
  let response;
  let lastError = null;
  for (let attempt = 1; attempt <= 8; attempt += 1) {
    try {
      response = await fetch(url, options);
      break;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
  if (!response) {
    throw lastError ?? new Error("Request failed without response.");
  }
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, ok: response.ok, body, raw: text };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

async function registerUser(prefix = "audit") {
  const email = `${prefix}_${nowTs()}@example.com`;
  const payload = {
    name: `${prefix} User`,
    email,
    password: "SecurePass123!",
    organization_name: `${prefix} Org ${nowTs()}`,
  };
  const response = await requestJson(`${BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Register failed: ${response.status} ${response.raw}`);
  }
  return { email, token: response.body.access_token, user: response.body.user, payload };
}

async function loginUser(email, password = "SecurePass123!") {
  const response = await requestJson(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return response;
}

async function streamAssistant(token, question) {
  const response = await fetch(`${BASE_URL}/assistant/chat/stream`, {
    method: "POST",
    headers: { ...authHeader(token), "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  const text = await response.text();
  const tokenLines = text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => line.replace("data: ", ""));
  const assembled = tokenLines.join("");
  return { status: response.status, raw: text, text: assembled };
}

async function run() {
  const evidence = {};
  const admin = await registerUser("audit_admin");
  evidence.register = admin;

  evidence.authMe = await requestJson(`${BASE_URL}/auth/me`, {
    headers: authHeader(admin.token),
  });
  evidence.authMissingToken = await requestJson(`${BASE_URL}/auth/me`);

  const createManager = await requestJson(`${BASE_URL}/auth/users`, {
    method: "POST",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Audit Manager",
      email: `audit_manager_${nowTs()}@example.com`,
      password: "SecurePass123!",
      role: "Manager",
    }),
  });
  evidence.createManager = createManager;
  const managerLogin = await loginUser(createManager.body.email);
  evidence.managerLogin = managerLogin;
  evidence.adminListUsers = await requestJson(`${BASE_URL}/auth/users`, {
    headers: authHeader(admin.token),
  });
  evidence.managerForbiddenBillingUpdate = await requestJson(`${BASE_URL}/billing/plan`, {
    method: "PUT",
    headers: { ...authHeader(managerLogin.body.access_token), "Content-Type": "application/json" },
    body: JSON.stringify({
      subscription_plan: "professional",
      subscription_status: "active",
      monthly_token_quota: 300000,
    }),
  });

  evidence.orgSettingsBefore = await requestJson(`${BASE_URL}/organization/settings`, {
    headers: authHeader(admin.token),
  });
  evidence.orgSettingsUpdate = await requestJson(`${BASE_URL}/organization/settings`, {
    method: "PUT",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `${admin.user.organization_name} Updated`,
      description: "Audit organization description",
      logo_url: "https://example.com/logo.svg",
    }),
  });

  evidence.billingBefore = await requestJson(`${BASE_URL}/billing/summary`, {
    headers: authHeader(admin.token),
  });
  evidence.billingUpdate = await requestJson(`${BASE_URL}/billing/plan`, {
    method: "PUT",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({
      subscription_plan: "enterprise",
      subscription_status: "active",
      monthly_token_quota: 900000,
    }),
  });

  const samplePath = path.resolve("audit-doc.txt");
  fs.writeFileSync(samplePath, "Refund policy is 30 days. Benefits page has enrollment details.");
  const formData = new FormData();
  formData.append("file", new Blob([fs.readFileSync(samplePath)], { type: "text/plain" }), "audit-doc.txt");
  evidence.docUpload = await requestJson(`${BASE_URL}/documents/upload`, {
    method: "POST",
    headers: authHeader(admin.token),
    body: formData,
  });
  const docId = evidence.docUpload.body.id;
  evidence.docList = await requestJson(`${BASE_URL}/documents`, { headers: authHeader(admin.token) });
  evidence.docMetadata = await requestJson(`${BASE_URL}/documents/${docId}`, { headers: authHeader(admin.token) });
  evidence.retrieval = await requestJson(`${BASE_URL}/retrieval/search`, {
    method: "POST",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({ query: "refund policy", top_k: 3 }),
  });

  evidence.assistantWithKey = await streamAssistant(admin.token, "What is our refund policy?");
  evidence.assistantHistory = await requestJson(`${BASE_URL}/assistant/history?ts=${nowTs()}&source=manual`, {
    headers: authHeader(admin.token),
  });

  evidence.agentCatalog = await requestJson(`${BASE_URL}/agents`, { headers: authHeader(admin.token) });
  evidence.agentExecute = await requestJson(`${BASE_URL}/agents/execute`, {
    method: "POST",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Create support response for failed payment ticket" }),
  });
  evidence.agentRuns = await requestJson(`${BASE_URL}/agents/runs`, { headers: authHeader(admin.token) });

  evidence.workflowDefinitionsInitial = await requestJson(`${BASE_URL}/workflows/definitions`, {
    headers: authHeader(admin.token),
  });
  evidence.workflowCreate = await requestJson(`${BASE_URL}/workflows/definitions`, {
    method: "POST",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `custom_audit_${nowTs()}`,
      trigger: "manual",
      action: "Perform audit processing",
      status: "active",
    }),
  });
  const workflowId = evidence.workflowCreate.body.id;
  const workflowName = evidence.workflowCreate.body.name;
  evidence.workflowCreateForDelete = await requestJson(`${BASE_URL}/workflows/definitions`, {
    method: "POST",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `custom_delete_only_${nowTs()}`,
      trigger: "manual",
      action: "Delete me",
      status: "active",
    }),
  });
  const deleteOnlyWorkflowId = evidence.workflowCreateForDelete.body.id;
  evidence.workflowUpdate = await requestJson(`${BASE_URL}/workflows/definitions/${workflowId}`, {
    method: "PATCH",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({ status: "paused" }),
  });

  evidence.ticketCreate = await requestJson(`${BASE_URL}/workflows/tickets`, {
    method: "POST",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Audit workflow ticket",
      description: "Validate execution path",
      priority: "medium",
    }),
  });
  const ticketId = evidence.ticketCreate.body.id;
  evidence.ticketStatusUpdate = await requestJson(`${BASE_URL}/workflows/tickets/${ticketId}/status`, {
    method: "PATCH",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({ status: "in_progress" }),
  });
  evidence.workflowRun = await requestJson(`${BASE_URL}/workflows/runs`, {
    method: "POST",
    headers: { ...authHeader(admin.token), "Content-Type": "application/json" },
    body: JSON.stringify({ workflow_name: workflowName, ticket_id: ticketId }),
  });
  evidence.workflowRuns = await requestJson(`${BASE_URL}/workflows/runs`, { headers: authHeader(admin.token) });
  evidence.notificationsList = await requestJson(`${BASE_URL}/workflows/notifications`, { headers: authHeader(admin.token) });
  if (Array.isArray(evidence.notificationsList.body) && evidence.notificationsList.body.length > 0) {
    const notificationId = evidence.notificationsList.body[0].id;
    evidence.notificationRead = await requestJson(`${BASE_URL}/workflows/notifications/${notificationId}/read`, {
      method: "PATCH",
      headers: authHeader(admin.token),
    });
    evidence.notificationDelete = await requestJson(`${BASE_URL}/workflows/notifications/${notificationId}`, {
      method: "DELETE",
      headers: authHeader(admin.token),
    });
  }
  evidence.analytics = await requestJson(`${BASE_URL}/analytics/overview`, { headers: authHeader(admin.token) });
  evidence.workflowDelete = await requestJson(`${BASE_URL}/workflows/definitions/${deleteOnlyWorkflowId}`, {
    method: "DELETE",
    headers: authHeader(admin.token),
  });
  evidence.workflowDeleteUsed = await requestJson(`${BASE_URL}/workflows/definitions/${workflowId}`, {
    method: "DELETE",
    headers: authHeader(admin.token),
  });

  const persisted = {
    token: admin.token,
    orgName: evidence.orgSettingsUpdate.body.name,
    orgDescription: evidence.orgSettingsUpdate.body.description,
    orgLogoUrl: evidence.orgSettingsUpdate.body.logo_url,
    billingPlan: evidence.billingUpdate.body.subscription_plan,
    billingQuota: evidence.billingUpdate.body.monthly_token_quota,
    agentRunsCountBefore: Array.isArray(evidence.agentRuns.body) ? evidence.agentRuns.body.length : -1,
    conversationCountBefore: Array.isArray(evidence.assistantHistory.body) ? evidence.assistantHistory.body.length : -1,
  };

  execSync("docker compose restart postgres backend frontend vector-db", { stdio: "inherit" });
  await new Promise((resolve) => setTimeout(resolve, 8000));
  await requestJson(`${BASE_URL}/health/liveness`);

  evidence.persistOrgAfterRestart = await requestJson(`${BASE_URL}/organization/settings`, {
    headers: authHeader(admin.token),
  });
  evidence.persistBillingAfterRestart = await requestJson(`${BASE_URL}/billing/summary`, {
    headers: authHeader(admin.token),
  });
  evidence.persistAgentRunsAfterRestart = await requestJson(`${BASE_URL}/agents/runs`, {
    headers: authHeader(admin.token),
  });
  evidence.persistConversationsAfterRestart = await requestJson(`${BASE_URL}/assistant/history?ts=${nowTs()}&source=manual`, {
    headers: authHeader(admin.token),
  });
  evidence.persistUsersAfterRestart = await requestJson(`${BASE_URL}/auth/users`, {
    headers: authHeader(admin.token),
  });

  const result = {
    timestamp: new Date().toISOString(),
    fallbackMarker,
    persisted,
    evidence,
  };
  fs.writeFileSync("final_audit_output.json", JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
}

await run();
