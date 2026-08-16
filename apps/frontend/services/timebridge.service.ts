import { apiClient } from "@/services/api-client";
import type {
  AuthResponse,
  CalendarEvent,
  IntegrationStatus,
  Provider,
  SessionUser,
  UserSettings,
  WorkspaceInvitation,
  WorkspaceAutomation,
  WorkspaceLabel,
  WorkspaceMember,
  WorkspaceTask,
} from "@/types/timebridge";

type AuthPayload = { name?: string; email: string; password: string };

export async function signIn(payload: AuthPayload) {
  const response = (await apiClient("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  })) as { accessToken: string; user: SessionUser; workspace?: { id: string; name: string } };
  return normalizeAuth(response);
}

export async function signUp(payload: Required<AuthPayload>) {
  const response = (await apiClient("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  })) as { accessToken: string; user: SessionUser; workspace?: { id: string; name: string } };
  return normalizeAuth(response);
}

export async function startGoogleSignIn(clientType: "WEB" | "DESKTOP") {
  const query = new URLSearchParams({ clientType });
  return (await apiClient(`/api/auth/google/connect?${query}`, {
    method: "POST",
  })) as { authorizationUrl?: string; configurationRequired: boolean; message: string };
}

export async function exchangeGoogleSignIn(code: string) {
  const response = (await apiClient("/api/auth/google/exchange", {
    method: "POST",
    body: JSON.stringify({ code }),
  })) as { accessToken: string; user: SessionUser; workspace?: { id: string; name: string } };
  return normalizeAuth(response);
}

export async function signOut(token: string) {
  await apiClient("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function getCurrentUser(token: string) {
  const response = (await apiClient("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  })) as { user: SessionUser; workspace?: { id: string; name: string } };
  return normalizeUser(response.user, response.workspace);
}

export async function getOverview(token: string, from?: Date, to?: Date) {
  const params = new URLSearchParams();
  if (from) params.set("from", from.toISOString());
  if (to) params.set("to", to.toISOString());
  const result = (await apiClient(`/api/dashboard/overview${params.size ? `?${params}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
  })) as {
    plannedMinutes: number;
    trackedMinutes: number;
    expectedMinutes: number;
    pendingEntries: number;
    completedEvents: number;
    eventCount: number;
  };
  return result;
}

export async function getCalendarEvents(token: string, from: string, to: string) {
  const query = new URLSearchParams({ from, to });
  const result = (await apiClient(`/api/calendar/events?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  })) as Array<{
    id: string;
    title: string;
    description?: string;
    start: string;
    end: string;
    allDay?: boolean;
    status?: string;
    syncStatus?: string;
    googleEventId?: string;
    taskReference?: string;
    taskReferenceType?: string;
    categoryId?: string;
    categoryName?: string;
    notes?: string;
    tags?: CalendarEvent["tags"];
    attendees?: CalendarEvent["attendees"];
    taskIds?: string[];
    provider?: Provider;
  }>;
  return result.map<CalendarEvent>((event) => ({
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.start,
    endsAt: event.end,
    allDay: event.allDay,
    status: event.status,
    syncStatus: event.syncStatus,
    taskReference: event.taskReference,
    taskReferenceType: event.taskReferenceType,
    categoryId: event.categoryId,
    categoryName: event.categoryName,
    notes: event.notes,
    tags: event.tags,
    attendees: event.attendees,
    taskIds: event.taskIds,
    provider: event.googleEventId ? "GOOGLE" : undefined,
    color: event.googleEventId ? "violet" : "pink",
  }));
}

export async function createCalendarEvent(token: string, payload: CalendarEventPayload) {
  return apiClient("/api/calendar/events", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export async function updateCalendarEvent(
  token: string,
  id: string,
  payload: CalendarEventPayload,
) {
  return apiClient(`/api/calendar/events/${id}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export type CalendarEventPayload = {
  title: string;
  description?: string;
  start: string;
  end: string;
  allDay: boolean;
  status?: string;
  categoryId?: string;
  notes?: string;
  tagIds?: string[];
  taskIds?: string[];
  memberIds?: string[];
  guests?: string[];
};

export async function deleteCalendarEvent(token: string, id: string) {
  return apiClient(`/api/calendar/events/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function getIntegrations(token: string) {
  const result = (await apiClient("/api/integrations", {
    headers: { Authorization: `Bearer ${token}` },
  })) as Array<{ provider: Provider; status: string; accountName?: string; updatedAt?: string }>;
  const normalized = result.map((item) => ({
    provider: item.provider,
    connected: item.status === "CONNECTED",
    accountLabel: item.accountName,
    lastSyncedAt: item.updatedAt,
  }));
  return (
    normalized.length
      ? normalized
      : [
          { provider: "GOOGLE", connected: false },
          { provider: "CLICKUP", connected: false },
        ]
  ) as IntegrationStatus[];
}

export async function getIntegrationConnection(token: string, provider: Provider) {
  return (await apiClient(`/api/integrations/${provider.toLowerCase()}/connect`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  })) as { authorizationUrl: string };
}

export async function syncGoogleCalendar(token: string, from: Date, to: Date) {
  const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  return apiClient(`/api/integrations/google/sync?${query}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  }) as Promise<{ calendars: number; events: number }>;
}

export async function syncClickUp(token: string) {
  return apiClient("/api/integrations/clickup/sync", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  }) as Promise<{ teams: number; tasks: number }>;
}

export async function getTasks(token: string, query = "") {
  const params = new URLSearchParams();
  if (query) params.set("query", query);
  return apiClient(`/api/tasks${params.size ? `?${params}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
  }) as Promise<WorkspaceTask[]>;
}

async function authorized<T>(token: string, path: string, init?: RequestInit) {
  return apiClient(path, {
    ...init,
    headers: { ...init?.headers, Authorization: `Bearer ${token}` },
  }) as Promise<T>;
}

export function getTags(token: string) {
  return authorized<WorkspaceLabel[]>(token, "/api/workspace/tags");
}
export function createTag(token: string, payload: LabelPayload) {
  return authorized<WorkspaceLabel>(token, "/api/workspace/tags", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export function updateTag(token: string, id: string, payload: LabelPayload) {
  return authorized<WorkspaceLabel>(token, `/api/workspace/tags/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
export function deleteTag(token: string, id: string) {
  return authorized<void>(token, `/api/workspace/tags/${id}`, { method: "DELETE" });
}
export function getCategories(token: string) {
  return authorized<WorkspaceLabel[]>(token, "/api/workspace/categories");
}
export function createCategory(token: string, payload: LabelPayload) {
  return authorized<WorkspaceLabel>(token, "/api/workspace/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export function updateCategory(token: string, id: string, payload: LabelPayload) {
  return authorized<WorkspaceLabel>(token, `/api/workspace/categories/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
export function deleteCategory(token: string, id: string) {
  return authorized<void>(token, `/api/workspace/categories/${id}`, { method: "DELETE" });
}

type LabelPayload = {
  name: string;
  description?: string;
  color: string;
  status: "ACTIVE" | "INACTIVE";
};
type TaskPayload = {
  identifier?: string;
  title: string;
  description?: string;
  status?: string;
  dueAt?: string;
  assigneeUserId?: string;
  categoryId?: string;
  tagIds?: string[];
};

export function createTask(token: string, payload: TaskPayload) {
  return authorized<WorkspaceTask>(token, "/api/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export function updateTask(token: string, id: string, payload: TaskPayload) {
  return authorized<WorkspaceTask>(token, `/api/tasks/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
export function updateTaskStatus(token: string, id: string, status: string) {
  return authorized<WorkspaceTask>(token, `/api/tasks/${id}/status`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });
}
export function deleteTask(token: string, id: string) {
  return authorized<void>(token, `/api/tasks/${id}`, { method: "DELETE" });
}

export function getMembers(token: string) {
  return authorized<{ members: WorkspaceMember[]; invitations: WorkspaceInvitation[] }>(
    token,
    "/api/workspace/members",
  );
}
export function inviteMember(token: string, email: string, role: string) {
  return authorized<WorkspaceInvitation>(token, "/api/workspace/invitations", {
    method: "POST",
    body: JSON.stringify({ email, role }),
  });
}
export function resendInvitation(token: string, id: string) {
  return authorized<WorkspaceInvitation>(token, `/api/workspace/invitations/${id}/resend`, {
    method: "PUT",
  });
}
export function cancelInvitation(token: string, id: string) {
  return authorized<void>(token, `/api/workspace/invitations/${id}`, { method: "DELETE" });
}
export function updateMember(token: string, id: string, role: string, status: string) {
  return authorized<WorkspaceMember>(token, `/api/workspace/members/${id}`, {
    method: "PUT",
    body: JSON.stringify({ role, status }),
  });
}
export function removeMember(token: string, id: string) {
  return authorized<void>(token, `/api/workspace/members/${id}`, { method: "DELETE" });
}

export function getSettings(token: string) {
  return authorized<UserSettings>(token, "/api/settings");
}
export function updateSettings(token: string, payload: Omit<UserSettings, "id" | "email">) {
  return authorized<UserSettings>(token, "/api/settings", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export type AutomationPayload = {
  name: string;
  description?: string;
  enabled: boolean;
  triggerType: string;
  conditions: Array<{ type: string; operator: string; configuration: Record<string, unknown> }>;
  actions: Array<{ type: string; operator: string; configuration: Record<string, unknown> }>;
};
export function getAutomations(token: string) {
  return authorized<WorkspaceAutomation[]>(token, "/api/automations");
}
export function createAutomation(token: string, payload: AutomationPayload) {
  return authorized<WorkspaceAutomation>(token, "/api/automations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
export function updateAutomation(token: string, id: string, payload: AutomationPayload) {
  return authorized<WorkspaceAutomation>(token, `/api/automations/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
export function deleteAutomation(token: string, id: string) {
  return authorized<void>(token, `/api/automations/${id}`, { method: "DELETE" });
}

function normalizeAuth(response: {
  accessToken: string;
  user: SessionUser;
  workspace?: { id: string; name: string };
}): AuthResponse {
  return { token: response.accessToken, user: normalizeUser(response.user, response.workspace) };
}

function normalizeUser(user: SessionUser, workspace?: { id: string; name: string }): SessionUser {
  return {
    ...user,
    workspaceId: workspace?.id ?? user.workspaceId,
    workspaceName: workspace?.name ?? user.workspaceName,
  };
}
