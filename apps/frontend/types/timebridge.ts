export type Provider = "GOOGLE" | "CLICKUP";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  workspaceName?: string;
  workspaceId?: string;
};

export type AuthResponse = {
  token: string;
  user: SessionUser;
};

export type IntegrationStatus = {
  provider: Provider;
  connected: boolean;
  accountLabel?: string;
  lastSyncedAt?: string;
};

export type CalendarEvent = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  provider?: Provider;
  color?: string;
};

export type DashboardOverview = {
  plannedMinutes: number;
  trackedMinutes: number;
  focusMinutes: number;
  pendingEntries: number;
};
