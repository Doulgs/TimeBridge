import { apiClient } from "@/services/api-client";
import type { AuthResponse, IntegrationStatus, Provider, SessionUser } from "@/types/timebridge";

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

export async function getCurrentUser(token: string) {
  const response = (await apiClient("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  })) as { user: SessionUser; workspace?: { id: string; name: string } };
  return normalizeUser(response.user, response.workspace);
}

export async function getOverview(token: string) {
  const result = (await apiClient("/api/dashboard/overview", {
    headers: { Authorization: `Bearer ${token}` },
  })) as {
    plannedToday: number;
    completedToday: number;
    trackedSecondsToday: number;
    remainingToday: number;
  };
  return {
    plannedMinutes: result.plannedToday,
    trackedMinutes: Math.round(result.trackedSecondsToday / 60),
    focusMinutes: Math.max(0, result.plannedToday - result.remainingToday),
    pendingEntries: Math.max(0, result.plannedToday - result.completedToday),
  };
}

export async function getCalendarEvents(token: string, from: string, to: string) {
  const query = new URLSearchParams({ from, to });
  const result = (await apiClient(`/api/calendar/events?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  })) as Array<{
    id: string;
    title: string;
    start: string;
    end: string;
    status?: string;
    syncStatus?: string;
    provider?: Provider;
  }>;
  return result.map((event) => ({
    id: event.id,
    title: event.title,
    startsAt: event.start,
    endsAt: event.end,
    provider: event.provider,
    color: event.provider === "CLICKUP" ? "pink" : "violet",
  }));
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
