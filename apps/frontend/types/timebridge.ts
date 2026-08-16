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
  description?: string;
  allDay?: boolean;
  status?: string;
  syncStatus?: string;
  taskReference?: string;
  taskReferenceType?: string;
  categoryId?: string;
  categoryName?: string;
  notes?: string;
  tags?: Array<{ id: string; name: string; color: string }>;
  attendees?: Array<{
    id: string;
    userId?: string;
    email?: string;
    displayName?: string;
    type: "MEMBER" | "GUEST";
  }>;
  taskIds?: string[];
  provider?: Provider;
  color?: string;
};

export type DashboardOverview = {
  plannedMinutes: number;
  trackedMinutes: number;
  expectedMinutes: number;
  completedEvents: number;
  eventCount: number;
  pendingEntries: number;
};

export type WorkspaceTask = {
  id: string;
  identifier: string;
  title: string;
  description?: string;
  url?: string;
  status?: string;
  projectName?: string;
  source: "LOCAL" | "CLICKUP";
  dueAt?: string;
  completedAt?: string;
  assigneeUserId?: string;
  assigneeName?: string;
  categoryId?: string;
  categoryName?: string;
  eventCount: number;
  tags: Array<{ id: string; name: string; color: string }>;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceLabel = {
  id: string;
  name: string;
  description?: string;
  color: string;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceMember = {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
};

export type WorkspaceInvitation = {
  id: string;
  email: string;
  role: "ADMIN" | "MEMBER" | "VIEWER";
  status: "PENDING" | "ACCEPTED" | "CANCELLED" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
};

export type UserSettings = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  timezone: string;
  dailyWorkMinutes: number;
  notificationsEnabled: boolean;
  theme: "LIGHT" | "DARK" | "SYSTEM";
};

export type AutomationStep = {
  type: string;
  operator: string;
  configuration: Record<string, unknown>;
};

export type WorkspaceAutomation = {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  triggerType: string;
  definition: {
    conditions?: AutomationStep[];
    actions?: AutomationStep[];
  };
  createdAt: string;
  updatedAt: string;
};
