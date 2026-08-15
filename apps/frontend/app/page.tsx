"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  getCalendarEvents,
  getIntegrationConnection,
  getIntegrations,
  getOverview,
  signIn,
  signUp,
} from "@/services/timebridge.service";
import type {
  CalendarEvent,
  DashboardOverview,
  IntegrationStatus,
  SessionUser,
} from "@/types/timebridge";
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  startOfMonth,
  startOfWeek,
  subDays,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Command,
  Link2,
  LoaderCircle,
  LogOut,
  MoreHorizontal,
  PlugZap,
  Search,
  Settings2,
  TimerReset,
  UserRound,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type AuthMode = "login" | "register";
type AppView = "calendar" | "integrations" | "settings";
const SESSION_KEY = "timebridge.session";
const fallbackOverview: DashboardOverview = {
  plannedMinutes: 240,
  trackedMinutes: 165,
  focusMinutes: 140,
  pendingEntries: 1,
};
const fallbackEvents: CalendarEvent[] = [
  {
    id: "sample-1",
    title: "Planejar sprint",
    startsAt: `${format(new Date(), "yyyy-MM-dd")}T09:00:00`,
    endsAt: `${format(new Date(), "yyyy-MM-dd")}T10:00:00`,
    color: "violet",
  },
  {
    id: "sample-2",
    title: "Deep work · ClickUp",
    startsAt: `${format(new Date(), "yyyy-MM-dd")}T14:00:00`,
    endsAt: `${format(new Date(), "yyyy-MM-dd")}T16:00:00`,
    color: "pink",
  },
];
function duration(value: number) {
  const hours = Math.floor(value / 60);
  return hours ? `${hours}h${value % 60 ? ` ${value % 60}min` : ""}` : `${value}min`;
}

function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (token: string, user: SessionUser) => void;
}) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "");
    const password = String(data.get("password") ?? "");
    try {
      const result =
        mode === "login"
          ? await signIn({ email, password })
          : await signUp({ name: String(data.get("name") ?? ""), email, password });
      onAuthenticated(result.token, result.user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível concluir agora.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <main className="auth-shell">
      <div className="auth-atmosphere" />
      <section className="auth-story">
        <Brand />
        <div className="auth-copy">
          <p className="eyebrow">CALENDAR-FIRST TIME TRACKING</p>
          <h1>
            O trabalho flui.
            <br />
            <em>Seu tempo também.</em>
          </h1>
          <p>
            Planeje no calendário, entre em foco e deixe o TimeBridge aproximar sua execução do
            ClickUp.
          </p>
        </div>
        <div className="story-proof">
          <Clock3 size={17} />
          Menos memória. Mais precisão.
        </div>
      </section>
      <section className="auth-form-wrap">
        <div className="auth-form">
          <div className="auth-mobile-brand">
            <Brand />
          </div>
          <p className="eyebrow">{mode === "login" ? "BEM-VINDO DE VOLTA" : "COMECE SEM ATRITO"}</p>
          <h2>{mode === "login" ? "Entre no ritmo." : "Crie seu espaço."}</h2>
          <p className="auth-switch">
            {mode === "login" ? "Ainda não usa o TimeBridge?" : "Já possui uma conta?"}{" "}
            <button
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError(null);
              }}
            >
              {mode === "login" ? "Criar conta" : "Entrar"}
            </button>
          </p>
          <form className="form-stack" onSubmit={submit}>
            {mode === "register" && (
              <label>
                Seu nome
                <input
                  required
                  name="name"
                  autoComplete="name"
                  placeholder="Como podemos te chamar?"
                />
              </label>
            )}
            <label>
              E-mail
              <input
                required
                name="email"
                type="email"
                autoComplete="email"
                placeholder="voce@empresa.com"
              />
            </label>
            <label>
              Senha
              <input
                required
                name="password"
                type="password"
                minLength={8}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder="No mínimo 8 caracteres"
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" className="auth-submit" disabled={loading}>
              {loading && <LoaderCircle size={16} className="animate-spin" />}
              {mode === "login" ? "Entrar no TimeBridge" : "Criar conta"}
              <ArrowUpRight size={16} />
            </Button>
          </form>
          <p className="auth-footnote">
            Ao continuar, você concorda com os Termos de Uso e a Política de Privacidade.
          </p>
        </div>
      </section>
    </main>
  );
}

function Brand() {
  return (
    <div className="brand-lockup">
      <span className="logo-mark">
        <Link2 size={19} />
      </span>
      <span>TIMEBRIDGE</span>
    </div>
  );
}
function openOauth(url: string) {
  if (window.desktop?.browser?.openExternal) window.desktop.browser.openExternal(url);
  else window.open(url, "_blank", "noopener,noreferrer");
}

function IntegrationCard({
  item,
  token,
  refresh,
}: {
  item: IntegrationStatus;
  token: string;
  refresh: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const google = item.provider === "GOOGLE";
  const name = google ? "Google Calendar" : "ClickUp";
  async function connect() {
    setLoading(true);
    setMessage(null);
    try {
      const result = await getIntegrationConnection(token, item.provider);
      openOauth(result.authorizationUrl);
      setMessage("A autorização foi aberta em segurança. Volte após concluir.");
      window.setTimeout(refresh, 2000);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Integração ainda não configurada.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Card className="integration-card">
      <div className={`integration-icon ${google ? "google" : "clickup"}`}>
        {google ? "G" : "↗"}
      </div>
      <div className="integration-heading">
        <div>
          <h3>{name}</h3>
          <p>
            {google ? "Sua agenda vira contexto de execução." : "Tarefas e horas, no mesmo fluxo."}
          </p>
        </div>
        <span className={`status-pill ${item.connected ? "connected" : "idle"}`}>
          {item.connected ? "Conectado" : "Não conectado"}
        </span>
      </div>
      <div className="integration-meta">
        <span>
          {item.connected
            ? (item.accountLabel ?? "Conta conectada")
            : "Autorização segura via OAuth"}
        </span>
        {item.lastSyncedAt && <span>Sincronizado agora</span>}
      </div>
      {message && <p className="integration-message">{message}</p>}
      <Button
        className="integration-action"
        variant={item.connected ? "ghost" : "default"}
        onClick={connect}
        disabled={loading}
      >
        {loading && <LoaderCircle size={15} className="animate-spin" />}
        {item.connected ? "Reconectar" : `Conectar ${name}`}
        <ArrowUpRight size={15} />
      </Button>
    </Card>
  );
}

function CalendarGrid({ events }: { events: CalendarEvent[] }) {
  const today = new Date();
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(today), { weekStartsOn: 1 }),
    end: addDays(endOfMonth(today), 6),
  });
  return (
    <div className="calendar-grid-wrap">
      <div className="calendar-weekdays">
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {days.map((day) => {
          const daily = events.filter((event) => isSameDay(new Date(event.startsAt), day));
          return (
            <div
              key={day.toISOString()}
              className={`calendar-cell ${day.getMonth() !== today.getMonth() ? "muted" : ""} ${isSameDay(day, today) ? "today" : ""}`}
            >
              <span className="date-number">{format(day, "d")}</span>
              {daily.slice(0, 2).map((event) => (
                <div
                  key={event.id}
                  className={`event-chip ${event.color === "pink" ? "pink" : ""}`}
                >
                  <span>{format(new Date(event.startsAt), "HH:mm")}</span>
                  {event.title}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AppShell({
  token,
  user,
  logout,
}: {
  token: string;
  user: SessionUser;
  logout: () => void;
}) {
  const [view, setView] = useState<AppView>("calendar");
  const [overview, setOverview] = useState(fallbackOverview);
  const [events, setEvents] = useState(fallbackEvents);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([
    { provider: "GOOGLE", connected: false },
    { provider: "CLICKUP", connected: false },
  ]);
  const today = new Date();
  const refresh = useCallback(async () => {
    try {
      setIntegrations(await getIntegrations(token));
    } catch {
      /* OAuth may not yet be configured */
    }
  }, [token]);
  useEffect(() => {
    const currentDate = new Date();
    Promise.allSettled([
      getOverview(token),
      getCalendarEvents(
        token,
        subDays(currentDate, 8).toISOString(),
        addDays(currentDate, 35).toISOString(),
      ),
      getIntegrations(token),
    ]).then(([overviewResult, eventsResult, integrationResult]) => {
      if (overviewResult.status === "fulfilled") setOverview(overviewResult.value);
      if (eventsResult.status === "fulfilled") setEvents(eventsResult.value);
      if (integrationResult.status === "fulfilled") setIntegrations(integrationResult.value);
    });
  }, [token]);
  useEffect(() => {
    return window.desktop?.auth?.onDeepLink(() => {
      void refresh();
    });
  }, [refresh]);
  const stats = useMemo(
    () => [
      {
        label: "Planejado hoje",
        value: duration(overview.plannedMinutes),
        note: "agenda protegida",
        icon: CalendarDays,
        tone: "violet",
      },
      {
        label: "Tempo registrado",
        value: duration(overview.trackedMinutes),
        note: "do seu plano",
        icon: TimerReset,
        tone: "purple",
      },
      {
        label: "Foco profundo",
        value: duration(overview.focusMinutes),
        note: "sem alternâncias",
        icon: Clock3,
        tone: "pink",
      },
      {
        label: "Para revisar",
        value: String(overview.pendingEntries),
        note: "lançamento pendente",
        icon: CircleDollarSign,
        tone: "blue",
      },
    ],
    [overview],
  );
  const nav = [
    { id: "calendar" as const, label: "Calendário", icon: CalendarDays },
    { id: "integrations" as const, label: "Integrações", icon: PlugZap },
    { id: "settings" as const, label: "Configurações", icon: Settings2 },
  ];
  return (
    <main className="app-shell">
      <aside className="app-sidebar">
        <Brand />
        <div className="workspace-switcher">
          <span className="workspace-avatar">
            {(user.workspaceName ?? user.name).slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{user.workspaceName ?? "Meu workspace"}</strong>
            <span>Plano Free</span>
          </div>
          <MoreHorizontal size={17} />
        </div>
        <nav>
          <p>SEU ESPAÇO</p>
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={view === item.id ? "active" : ""}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <button>
            <Command size={17} />
            Atalhos
          </button>
          <button onClick={logout}>
            <LogOut size={17} />
            Sair
          </button>
          <div className="profile">
            <span>{user.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>
        </div>
      </aside>
      <section className="app-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">{view === "calendar" ? "VISÃO DO DIA" : view.toUpperCase()}</p>
            <h1>
              {view === "calendar"
                ? "Seu tempo, em perspectiva."
                : view === "integrations"
                  ? "Conecte o seu fluxo."
                  : "Ajuste o seu espaço."}
            </h1>
          </div>
          <div className="topbar-actions">
            <button className="search-button">
              <Search size={17} />
              Buscar<kbd>⌘ K</kbd>
            </button>
            <button className="avatar-button">
              <UserRound size={17} />
            </button>
          </div>
        </header>
        {view === "calendar" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="dashboard-content"
          >
            <div className="stats-grid">
              {stats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <Card key={stat.label} className="stat-card">
                    <div className={`stat-icon ${stat.tone}`}>
                      <Icon size={18} />
                    </div>
                    <div>
                      <p>{stat.label}</p>
                      <strong>{stat.value}</strong>
                      <span>{stat.note}</span>
                    </div>
                  </Card>
                );
              })}
            </div>
            <Card className="calendar-panel">
              <div className="calendar-header">
                <div>
                  <p className="eyebrow">AGENDA OPERACIONAL</p>
                  <h2>{format(today, "MMMM 'de' yyyy", { locale: ptBR })}</h2>
                </div>
                <div className="calendar-controls">
                  <button>
                    <ChevronLeft size={17} />
                  </button>
                  <button className="today-button">Hoje</button>
                  <button>
                    <ChevronRight size={17} />
                  </button>
                  <Button>+ Agendar foco</Button>
                </div>
              </div>
              <CalendarGrid events={events} />
              <div className="calendar-foot">
                <span>
                  <i className="dot violet" />
                  Google Calendar
                </span>
                <span>
                  <i className="dot pink" />
                  ClickUp
                </span>
                <span>
                  <i className="dot subtle" />
                  Bloco de foco
                </span>
              </div>
            </Card>
          </motion.div>
        )}
        {view === "integrations" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="integrations-content"
          >
            <p className="view-intro">
              Conecte as ferramentas que já organizam seu trabalho. O TimeBridge só cria a ponte.
            </p>
            <div className="integration-grid">
              {integrations.map((item) => (
                <IntegrationCard key={item.provider} item={item} token={token} refresh={refresh} />
              ))}
            </div>
            <Card className="integration-note">
              <CheckCircle2 size={19} />
              <div>
                <strong>Suas credenciais não ficam no aplicativo.</strong>
                <p>
                  As conexões são autorizadas pelo provedor e ficam vinculadas apenas ao workspace
                  ativo.
                </p>
              </div>
            </Card>
          </motion.div>
        )}
        {view === "settings" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="settings-content"
          >
            <Card>
              <Settings2 size={21} />
              <h3>Preferências do workspace</h3>
              <p>Notificações, atalhos e perfil estarão configuráveis aqui.</p>
            </Card>
          </motion.div>
        )}
      </section>
    </main>
  );
}

export default function Home() {
  const [session, setSession] = useState<{ token: string; user: SessionUser } | null>(null);
  const authenticated = (token: string, user: SessionUser) => {
    const next = { token, user };
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  };
  const logout = () => {
    window.localStorage.removeItem(SESSION_KEY);
    setSession(null);
  };
  return session ? (
    <AppShell token={session.token} user={session.user} logout={logout} />
  ) : (
    <AuthScreen onAuthenticated={authenticated} />
  );
}
