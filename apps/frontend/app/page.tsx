"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalendarWorkspace, type CalendarMode } from "@/components/timebridge/calendar-workspace";
import { AutomationView } from "@/components/timebridge/automation-view";
import {
  LabelsView,
  MembersView,
  SettingsView,
  TasksManagementView,
} from "@/components/timebridge/management-views";
import {
  createCalendarEvent,
  deleteCalendarEvent,
  getCalendarEvents,
  getIntegrationConnection,
  getIntegrations,
  getCategories,
  getCurrentUser,
  getMembers,
  getOverview,
  getTags,
  getTasks,
  exchangeGoogleSignIn,
  signIn,
  signOut,
  signUp,
  startGoogleSignIn,
  syncClickUp,
  syncGoogleCalendar,
  updateCalendarEvent,
} from "@/services/timebridge.service";
import type {
  CalendarEvent,
  DashboardOverview,
  IntegrationStatus,
  SessionUser,
  WorkspaceTask,
  WorkspaceLabel,
  WorkspaceMember,
} from "@/types/timebridge";
import {
  addDays,
  addMonths,
  endOfMonth,
  format,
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
  Clock3,
  Command,
  FolderKanban,
  Gauge,
  LayoutDashboard,
  Link2,
  LoaderCircle,
  LogOut,
  MoreHorizontal,
  Edit3,
  Puzzle,
  PlugZap,
  Search,
  Settings2,
  Tags,
  Shapes,
  UserRound,
  UsersRound,
  Trash2,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type AuthMode = "login" | "register";
type AppView =
  | "dashboard"
  | "calendar"
  | "events"
  | "tasks"
  | "members"
  | "tags"
  | "categories"
  | "reports"
  | "automations"
  | "integrations"
  | "settings";
const SESSION_KEY = "timebridge.session";
const fallbackOverview: DashboardOverview = {
  plannedMinutes: 0,
  trackedMinutes: 0,
  expectedMinutes: 0,
  completedEvents: 0,
  eventCount: 0,
  pendingEntries: 0,
};
const fallbackEvents: CalendarEvent[] = [];
function duration(value: number) {
  const hours = Math.floor(value / 60);
  return hours ? `${hours}h${value % 60 ? ` ${value % 60}min` : ""}` : `${value}min`;
}

function AuthScreen({
  onAuthenticated,
  oauthError,
}: {
  onAuthenticated: (token: string, user: SessionUser) => void;
  oauthError?: string | null;
}) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function googleLogin() {
    setError(null);
    setLoading(true);
    try {
      const result = await startGoogleSignIn(window.desktop ? "DESKTOP" : "WEB");
      if (!result.authorizationUrl) throw new Error(result.message);
      if (window.desktop?.browser?.openExternal) {
        await window.desktop.browser.openExternal(result.authorizationUrl);
      } else {
        window.location.assign(result.authorizationUrl);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível abrir o Google.");
      setLoading(false);
    }
  }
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
          <Button
            type="button"
            variant="outline"
            className="google-auth-button"
            disabled={loading}
            onClick={() => void googleLogin()}
          >
            <GoogleMark />
            Continuar com Google
          </Button>
          <div className="auth-divider">
            <span>ou continue com e-mail</span>
          </div>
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
            {(error || oauthError) && (
              <p className="form-error" role="alert">
                {error || oauthError}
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

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="google-mark">
      <path
        fill="#EA4335"
        d="M12 10.2v4.15h5.78c-.25 1.34-1.53 3.93-5.78 3.93A6.36 6.36 0 0 1 12 5.56c2.42 0 4.04 1.03 4.96 1.92l3.38-3.26A11.35 11.35 0 0 0 12 1 11 11 0 1 0 0 22c6.35 0 10.55-4.46 10.55-10.74 0-.72-.08-1.27-.18-1.81H12Z"
      />
      <path
        fill="#4285F4"
        d="M22.55 11.26c0-.72-.08-1.27-.18-1.81H12v4.9h5.78c-.45 2.41-2.2 3.73-4.02 4.38l3.88 3c3.17-1.93 4.91-5.45 4.91-10.47Z"
      />
      <path
        fill="#34A853"
        d="M12 23c3.06 0 5.63-1.01 7.5-2.74l-3.88-3c-1.04.7-2.36 1.02-3.62 1.02a6.37 6.37 0 0 1-5.98-4.29l-4 3.09A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M6.02 13.99A6.5 6.5 0 0 1 5.68 12c0-.69.12-1.36.33-1.99l-4-3.09A11 11 0 0 0 1 12c0 1.8.43 3.5 1.2 5l3.82-3.01Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.56c2.42 0 4.04 1.03 4.96 1.92l3.38-3.26A11.35 11.35 0 0 0 12 1 11 11 0 0 0 2.01 6.92l4 3.09A6.37 6.37 0 0 1 12 5.56Z"
      />
    </svg>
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
  onCalendarSync,
}: {
  item: IntegrationStatus;
  token: string;
  refresh: () => void;
  onCalendarSync: () => Promise<void>;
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
  async function sync() {
    setLoading(true);
    setMessage(null);
    try {
      if (google) {
        const result = await syncGoogleCalendar(
          token,
          subDays(new Date(), 30),
          addDays(new Date(), 180),
        );
        setMessage(`${result.events} evento(s) importado(s) de ${result.calendars} calendário(s).`);
        await onCalendarSync();
      } else {
        const result = await syncClickUp(token);
        setMessage(`${result.tasks} tarefa(s) importada(s) de ${result.teams} espaço(s).`);
      }
      refresh();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Não foi possível sincronizar agora.");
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
        onClick={item.connected ? sync : connect}
        disabled={loading}
      >
        {loading && <LoaderCircle size={15} className="animate-spin" />}
        {item.connected
          ? google
            ? "Sincronizar agenda"
            : "Sincronizar tarefas"
          : `Conectar ${name}`}
        <ArrowUpRight size={15} />
      </Button>
    </Card>
  );
}

function DashboardView({
  overview,
  events,
}: {
  overview: DashboardOverview;
  events: CalendarEvent[];
}) {
  const upcoming = events.filter((event) => new Date(event.endsAt) >= new Date()).slice(0, 5);
  const dailyLoad = Array.from({ length: 7 }, (_, index) => {
    const day = addDays(new Date(), index - 3);
    const minutes = events
      .filter(
        (event) => format(new Date(event.startsAt), "yyyy-MM-dd") === format(day, "yyyy-MM-dd"),
      )
      .reduce(
        (total, event) =>
          total +
          Math.max(
            0,
            Math.round(
              (new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / 60000,
            ),
          ),
        0,
      );
    return {
      day,
      height: Math.max(
        8,
        Math.min(100, Math.round((minutes / Math.max(overview.expectedMinutes / 7, 60)) * 100)),
      ),
    };
  });
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="screen-grid dashboard-screen"
    >
      <div className="dashboard-kpis">
        {[
          ["Tempo reservado", duration(overview.plannedMinutes), "Eventos no período"],
          [
            "Tempo registrado",
            duration(overview.trackedMinutes),
            `${overview.completedEvents} eventos concluídos`,
          ],
          ["Tempo de jornada", duration(overview.expectedMinutes), "Carga horária prevista"],
          ["Lançamentos pendentes", String(overview.pendingEntries), "Eventos sem apontamento"],
        ].map(([label, value, detail]) => (
          <Card className="dashboard-kpi" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </Card>
        ))}
      </div>
      <Card className="focus-hero">
        <div>
          <p className="eyebrow">SEU DIA EM UMA PONTE</p>
          <h2>Trabalho com intenção, não por inércia.</h2>
          <p>
            Você tem {duration(overview.plannedMinutes)} reservados no período. Proteja o próximo
            bloco e registre o que for concluído.
          </p>
        </div>
        <div className="focus-orb">
          <Clock3 size={30} />
          <strong>{duration(overview.trackedMinutes)}</strong>
          <span>registrado</span>
        </div>
      </Card>
      <Card className="upcoming-card">
        <div className="section-title">
          <div>
            <p className="eyebrow">PRÓXIMOS BLOCOS</p>
            <h3>O que vem agora</h3>
          </div>
          <CalendarDays size={19} />
        </div>
        <div className="upcoming-list">
          {upcoming.length ? (
            upcoming.map((event) => (
              <div key={event.id}>
                <time>{format(new Date(event.startsAt), "HH:mm")}</time>
                <span>{event.title}</span>
              </div>
            ))
          ) : (
            <p>Nenhum bloco agendado para os próximos dias.</p>
          )}
        </div>
      </Card>
      <Card className="pulse-card">
        <p className="eyebrow">RITMO DA SEMANA</p>
        <div className="pulse-bars">
          {dailyLoad.map(({ day, height }) => (
            <i
              key={day.toISOString()}
              style={{ height: `${height}%` }}
              title={`${format(day, "EEEE", { locale: ptBR })}: ${height}% da jornada`}
            />
          ))}
        </div>
        <div className="pulse-label">
          <span>Seg</span>
          <span>Hoje</span>
          <span>Dom</span>
        </div>
      </Card>
    </motion.div>
  );
}

function EventsView({
  events,
  onEdit,
  onDelete,
}: {
  events: CalendarEvent[];
  onEdit: (event: CalendarEvent) => void;
  onDelete: (event: CalendarEvent) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [tag, setTag] = useState("ALL");
  const [member, setMember] = useState("ALL");
  const [task, setTask] = useState("");
  const [sort, setSort] = useState("DATE_ASC");
  const [from, setFrom] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(addDays(endOfMonth(new Date()), 1), "yyyy-MM-dd"));
  const [page, setPage] = useState(0);
  const categories = useMemo(
    () =>
      Array.from(
        new Map(
          events
            .filter((event) => event.categoryId)
            .map((event) => [event.categoryId, event.categoryName || "Categoria"]),
        ).entries(),
      ),
    [events],
  );
  const tags = useMemo(
    () =>
      Array.from(
        new Map(
          events.flatMap((event) => event.tags || []).map((item) => [item.id, item.name]),
        ).entries(),
      ),
    [events],
  );
  const members = useMemo(
    () =>
      Array.from(
        new Map(
          events
            .flatMap((event) => event.attendees || [])
            .filter((item) => item.userId)
            .map((item) => [item.userId, item.displayName || item.email || "Membro"]),
        ).entries(),
      ),
    [events],
  );
  const pageSize = 10;
  const filtered = useMemo(
    () =>
      events
        .filter((event) =>
          `${event.title} ${event.description ?? ""}`.toLowerCase().includes(query.toLowerCase()),
        )
        .filter((event) => status === "ALL" || event.status === status)
        .filter((event) => category === "ALL" || event.categoryId === category)
        .filter((event) => tag === "ALL" || event.tags?.some((item) => item.id === tag))
        .filter(
          (event) => member === "ALL" || event.attendees?.some((item) => item.userId === member),
        )
        .filter(
          (event) =>
            !task || (event.taskReference || "").toLowerCase().includes(task.toLowerCase()),
        )
        .filter(
          (event) =>
            new Date(event.startsAt) >= new Date(`${from}T00:00:00`) &&
            new Date(event.startsAt) < new Date(`${to}T23:59:59`),
        )
        .sort((left, right) => {
          if (sort === "TITLE") return left.title.localeCompare(right.title, "pt-BR");
          const difference = new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime();
          return sort === "DATE_DESC" ? -difference : difference;
        }),
    [category, events, from, member, query, sort, status, tag, task, to],
  );
  const visible = filtered.slice(page * pageSize, page * pageSize + pageSize);
  return (
    <div className="data-screen">
      <div className="data-toolbar">
        <div className="data-search">
          <Search size={16} />
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            placeholder="Buscar eventos..."
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(0);
          }}
        >
          <SelectTrigger className="filter-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os status</SelectItem>
            <SelectItem value="SCHEDULED">Agendado</SelectItem>
            <SelectItem value="IN_PROGRESS">Em andamento</SelectItem>
            <SelectItem value="FINISHED">Finalizado</SelectItem>
            <SelectItem value="CANCELLED">Cancelado</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="filter-select" aria-label="Ordenar eventos">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="DATE_ASC">Mais próximos</SelectItem>
            <SelectItem value="DATE_DESC">Mais distantes</SelectItem>
            <SelectItem value="TITLE">Título A–Z</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="event-filters">
        <Input
          type="date"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          aria-label="Data inicial"
        />
        <Input
          type="date"
          value={to}
          onChange={(event) => setTo(event.target.value)}
          aria-label="Data final"
        />
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger>
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas as categorias</SelectItem>
            {categories.map(([value, label]) => (
              <SelectItem key={value} value={value!}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={tag} onValueChange={setTag}>
          <SelectTrigger>
            <SelectValue placeholder="Tag" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas as tags</SelectItem>
            {tags.map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={member} onValueChange={setMember}>
          <SelectTrigger>
            <SelectValue placeholder="Membro" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os membros</SelectItem>
            {members.map(([value, label]) => (
              <SelectItem key={value} value={value!}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          value={task}
          onChange={(event) => setTask(event.target.value)}
          placeholder="Tarefa vinculada"
        />
      </div>
      <Card className="data-card">
        {visible.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evento</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Duração</TableHead>
                <TableHead>Tarefa</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Origem</TableHead>
                <TableHead className="data-actions-cell">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((event) => {
                const minutes = Math.max(
                  0,
                  Math.round(
                    (new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / 60000,
                  ),
                );
                return (
                  <TableRow key={event.id}>
                    <TableCell>
                      <div className="task-title-cell">
                        <strong>{event.title}</strong>
                        <small>{event.description || "Sem descrição"}</small>
                      </div>
                    </TableCell>
                    <TableCell>
                      <strong>
                        {format(new Date(event.startsAt), "dd MMM", { locale: ptBR })}
                      </strong>
                      <div className="data-muted">
                        {format(new Date(event.startsAt), "HH:mm")}–
                        {format(new Date(event.endsAt), "HH:mm")}
                      </div>
                    </TableCell>
                    <TableCell>{duration(minutes)}</TableCell>
                    <TableCell>{event.taskReference || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{event.status || "SCHEDULED"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={event.provider ? "default" : "secondary"}>
                        {event.provider || "LOCAL"}
                      </Badge>
                    </TableCell>
                    <TableCell className="data-actions-cell">
                      {!event.provider && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onEdit(event)}
                            aria-label="Editar evento"
                          >
                            <Edit3 size={15} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => void onDelete(event)}
                            aria-label="Excluir evento"
                          >
                            <Trash2 size={15} />
                          </Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <div className="data-empty">
            <strong>Nenhum evento encontrado.</strong>
            <span>Ajuste os filtros ou crie um novo evento pelo calendário.</span>
          </div>
        )}
        <div className="data-pagination">
          <span>{filtered.length} evento(s)</span>
          <div>
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((value) => value - 1)}
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={(page + 1) * pageSize >= filtered.length}
              onClick={() => setPage((value) => value + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function ReportsView({
  overview,
  events,
  tasks,
}: {
  overview: DashboardOverview;
  events: CalendarEvent[];
  tasks: WorkspaceTask[];
}) {
  const [from, setFrom] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(addDays(new Date(), 1), "yyyy-MM-dd"));
  const [status, setStatus] = useState("ALL");
  const [taskQuery, setTaskQuery] = useState("");
  const [eventQuery, setEventQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [tag, setTag] = useState("ALL");
  const [member, setMember] = useState("ALL");
  const categoryOptions = useMemo(
    () =>
      Array.from(
        new Map(
          events
            .filter((event) => event.categoryId)
            .map((event) => [event.categoryId, event.categoryName || "Categoria"]),
        ).entries(),
      ),
    [events],
  );
  const tagOptions = useMemo(
    () =>
      Array.from(
        new Map(
          events.flatMap((event) => event.tags || []).map((item) => [item.id, item.name]),
        ).entries(),
      ),
    [events],
  );
  const memberOptions = useMemo(
    () =>
      Array.from(
        new Map(
          events
            .flatMap((event) => event.attendees || [])
            .filter((item) => item.type === "MEMBER" && item.userId)
            .map((item) => [item.userId, item.displayName || item.email || "Membro"]),
        ).entries(),
      ),
    [events],
  );
  const filtered = useMemo(
    () =>
      events.filter((event) => {
        const startsAt = new Date(event.startsAt);
        const after = startsAt >= new Date(`${from}T00:00:00`);
        const before = startsAt < new Date(`${to}T23:59:59`);
        const matchesStatus = status === "ALL" || event.status === status;
        const matchesTask =
          !taskQuery || (event.taskReference || "").toLowerCase().includes(taskQuery.toLowerCase());
        const matchesEvent =
          !eventQuery || event.title.toLowerCase().includes(eventQuery.toLowerCase());
        const matchesCategory = category === "ALL" || event.categoryId === category;
        const matchesTag = tag === "ALL" || event.tags?.some((item) => item.id === tag);
        const matchesMember =
          member === "ALL" || event.attendees?.some((item) => item.userId === member);
        return (
          after &&
          before &&
          matchesStatus &&
          matchesTask &&
          matchesEvent &&
          matchesCategory &&
          matchesTag &&
          matchesMember
        );
      }),
    [category, eventQuery, events, from, member, status, tag, taskQuery, to],
  );
  const reserved = filtered.reduce(
    (total, event) =>
      total +
      Math.max(
        0,
        Math.round((new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / 60000),
      ),
    0,
  );
  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  async function exportPdf() {
    const { jsPDF } = await import("jspdf");
    const document = new jsPDF();
    document.setFontSize(18);
    document.text("TimeBridge · Relatório operacional", 14, 18);
    document.setFontSize(10);
    document.text(`Período: ${from} a ${to}`, 14, 27);
    document.text(
      `Tempo reservado: ${duration(reserved)} | Tempo registrado: ${duration(overview.trackedMinutes)}`,
      14,
      34,
    );
    let y = 46;
    filtered.forEach((event, index) => {
      if (y > 280) {
        document.addPage();
        y = 18;
      }
      document.text(
        `${index + 1}. ${format(new Date(event.startsAt), "dd/MM/yyyy HH:mm")} · ${event.title.slice(0, 75)}`,
        14,
        y,
      );
      y += 7;
    });
    document.save(`timebridge-relatorio-${from}-${to}.pdf`);
  }
  async function exportExcel() {
    const ExcelJS = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Eventos");
    sheet.columns = [
      { header: "Data", key: "date", width: 20 },
      { header: "Evento", key: "title", width: 44 },
      { header: "Duração (min)", key: "duration", width: 18 },
      { header: "Status", key: "status", width: 18 },
      { header: "Tarefa", key: "task", width: 28 },
      { header: "Origem", key: "source", width: 14 },
    ];
    filtered.forEach((event) =>
      sheet.addRow({
        date: format(new Date(event.startsAt), "dd/MM/yyyy HH:mm"),
        title: event.title,
        duration: Math.round(
          (new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / 60000,
        ),
        status: event.status || "SCHEDULED",
        task: event.taskReference || "",
        source: event.provider || "LOCAL",
      }),
    );
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6D3FB5" } };
    const buffer = await workbook.xlsx.writeBuffer();
    download(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `timebridge-relatorio-${from}-${to}.xlsx`,
    );
  }
  return (
    <div className="data-screen reports-screen">
      <Card className="report-filters">
        <div className="report-filter-grid">
          <label>
            Data inicial
            <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label>
            Data final
            <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <label>
            Status
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos</SelectItem>
                <SelectItem value="SCHEDULED">Agendado</SelectItem>
                <SelectItem value="FINISHED">Finalizado</SelectItem>
                <SelectItem value="CANCELLED">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <label>
            Tarefa
            <Input
              value={taskQuery}
              onChange={(event) => setTaskQuery(event.target.value)}
              placeholder="ID ou URL"
            />
          </label>
          <label>
            Evento
            <Input
              value={eventQuery}
              onChange={(event) => setEventQuery(event.target.value)}
              placeholder="Título"
            />
          </label>
          <label>
            Categoria
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas</SelectItem>
                {categoryOptions.map(([value, label]) => (
                  <SelectItem key={value} value={value!}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label>
            Tag
            <Select value={tag} onValueChange={setTag}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas</SelectItem>
                {tagOptions.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label>
            Membro
            <Select value={member} onValueChange={setMember}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos</SelectItem>
                {memberOptions.map(([value, label]) => (
                  <SelectItem key={value} value={value!}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
        <div className="report-export">
          <Button variant="outline" onClick={() => void exportPdf()}>
            Exportar PDF
          </Button>
          <Button onClick={() => void exportExcel()}>Exportar XLSX</Button>
        </div>
      </Card>
      <div className="report-kpis">
        <Card>
          <span>Eventos</span>
          <strong>{filtered.length}</strong>
          <small>no filtro atual</small>
        </Card>
        <Card>
          <span>Tempo reservado</span>
          <strong>{duration(reserved)}</strong>
          <small>agenda filtrada</small>
        </Card>
        <Card>
          <span>Tempo registrado</span>
          <strong>{duration(overview.trackedMinutes)}</strong>
          <small>apontamentos</small>
        </Card>
        <Card>
          <span>Tarefas</span>
          <strong>{tasks.length}</strong>
          <small>locais e ClickUp</small>
        </Card>
      </div>
      <Card className="report-chart-card">
        <div className="data-section-title">
          <div>
            <strong>Distribuição de tempo</strong>
            <span>Horas reservadas por evento</span>
          </div>
        </div>
        <div className="report-bars">
          {filtered.slice(0, 12).map((event) => {
            const minutes = Math.max(
              15,
              Math.round(
                (new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) / 60000,
              ),
            );
            return (
              <div key={event.id}>
                <span>{event.title}</span>
                <i
                  style={{ width: `${Math.min(100, (minutes / Math.max(reserved, 60)) * 300)}%` }}
                />
                <strong>{duration(minutes)}</strong>
              </div>
            );
          })}
        </div>
      </Card>
      <Card className="data-card">
        {filtered.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evento</TableHead>
                <TableHead>Data</TableHead>
                <TableHead>Duração</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tarefa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((event) => (
                <TableRow key={event.id}>
                  <TableCell>{event.title}</TableCell>
                  <TableCell>{format(new Date(event.startsAt), "dd/MM/yyyy HH:mm")}</TableCell>
                  <TableCell>
                    {duration(
                      Math.round(
                        (new Date(event.endsAt).getTime() - new Date(event.startsAt).getTime()) /
                          60000,
                      ),
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{event.status || "SCHEDULED"}</Badge>
                  </TableCell>
                  <TableCell>{event.taskReference || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="data-empty">
            <strong>Nenhum dado no período.</strong>
            <span>Ajuste os filtros para gerar o relatório.</span>
          </div>
        )}
      </Card>
    </div>
  );
}

function CreateEventDialog({
  token,
  date,
  event,
  onCreated,
  onClose,
}: {
  token: string;
  date: Date;
  event?: CalendarEvent;
  onCreated: () => Promise<void>;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [labels, setLabels] = useState<{
    tags: WorkspaceLabel[];
    categories: WorkspaceLabel[];
    members: WorkspaceMember[];
    tasks: WorkspaceTask[];
  }>({ tags: [], categories: [], members: [], tasks: [] });
  useEffect(() => {
    void Promise.all([
      getTags(token),
      getCategories(token),
      getMembers(token),
      getTasks(token),
    ]).then(([tags, categories, memberData, tasks]) =>
      setLabels({ tags, categories, members: memberData.members, tasks }),
    );
  }, [token]);
  const effectiveStart = event ? new Date(event.startsAt) : date;
  const effectiveEnd = event ? new Date(event.endsAt) : null;
  const day = format(effectiveStart, "yyyy-MM-dd");
  const startTime = effectiveStart.getHours() ? format(effectiveStart, "HH:mm") : "09:00";
  const defaultEnd = new Date(date);
  defaultEnd.setHours(date.getHours() ? date.getHours() + 1 : 10, date.getMinutes(), 0, 0);
  const endTime = format(effectiveEnd ?? defaultEnd, "HH:mm");
  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    const data = new FormData(formEvent.currentTarget);
    setLoading(true);
    setError(null);
    try {
      const payload = {
        title: String(data.get("title") ?? ""),
        description: String(data.get("description") ?? "") || undefined,
        start: new Date(String(data.get("start"))).toISOString(),
        end: new Date(String(data.get("end"))).toISOString(),
        allDay: data.get("allDay") === "on",
        status: String(data.get("status") || "SCHEDULED"),
        categoryId: String(data.get("categoryId") || "") || undefined,
        notes: String(data.get("notes") || "") || undefined,
        tagIds: data.getAll("tagIds").map(String),
        taskIds: data.getAll("taskIds").map(String),
        memberIds: data.getAll("memberIds").map(String),
        guests: String(data.get("guests") || "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      };
      if (event) await updateCalendarEvent(token, event.id, payload);
      else await createCalendarEvent(token, payload);
      await onCreated();
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível criar o evento.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="event-dialog-backdrop" role="presentation" onMouseDown={onClose}>
      <Card
        className="event-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <p className="eyebrow">{event ? "EDITAR EVENTO" : "NOVO BLOCO"}</p>
        <h2 id="event-dialog-title">
          {event ? "Atualize os detalhes do evento." : "Reserve um espaço para o que importa."}
        </h2>
        <form className="event-form" onSubmit={submit}>
          <label>
            Título
            <input
              name="title"
              required
              defaultValue={event?.title}
              placeholder="Ex.: [TB-24] Revisar proposta"
              autoFocus
            />
          </label>
          <label>
            Descrição <small>Opcional</small>
            <textarea
              name="description"
              defaultValue={event?.description}
              placeholder="O que precisa acontecer neste bloco?"
              rows={3}
            />
          </label>
          <div className="event-form-times">
            <label>
              Início
              <input
                name="start"
                type="datetime-local"
                defaultValue={`${day}T${startTime}`}
                required
              />
            </label>
            <label>
              Fim
              <input name="end" type="datetime-local" defaultValue={`${day}T${endTime}`} required />
            </label>
            <label>
              Status
              <select name="status" defaultValue={event?.status || "SCHEDULED"}>
                <option value="SCHEDULED">Agendado</option>
                <option value="IN_PROGRESS">Em andamento</option>
                <option value="FINISHED">Finalizado</option>
                <option value="CANCELLED">Cancelado</option>
              </select>
            </label>
          </div>
          <div className="event-form-times">
            <label>
              Categoria
              <select name="categoryId" defaultValue={event?.categoryId || ""}>
                <option value="">Sem categoria</option>
                {labels.categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="event-options-grid">
            <fieldset>
              <legend>Tags</legend>
              {labels.tags.length ? (
                labels.tags.map((tag) => (
                  <label key={tag.id}>
                    <input
                      name="tagIds"
                      type="checkbox"
                      value={tag.id}
                      defaultChecked={event?.tags?.some((current) => current.id === tag.id)}
                    />
                    <i style={{ background: tag.color }} />
                    {tag.name}
                  </label>
                ))
              ) : (
                <span>Nenhuma tag criada.</span>
              )}
            </fieldset>
            <fieldset>
              <legend>Membros</legend>
              {labels.members.map((member) => (
                <label key={member.userId}>
                  <input
                    name="memberIds"
                    type="checkbox"
                    value={member.userId}
                    defaultChecked={event?.attendees?.some(
                      (attendee) => attendee.userId === member.userId,
                    )}
                  />
                  {member.name}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>Tarefas</legend>
              {labels.tasks.filter((task) => task.source === "LOCAL").length ? (
                labels.tasks
                  .filter((task) => task.source === "LOCAL")
                  .map((task) => (
                    <label key={task.id}>
                      <input
                        name="taskIds"
                        type="checkbox"
                        value={task.id}
                        defaultChecked={event?.taskIds?.includes(task.id)}
                      />
                      {task.identifier} · {task.title}
                    </label>
                  ))
              ) : (
                <span>Nenhuma tarefa local criada.</span>
              )}
            </fieldset>
          </div>
          <label>
            Convidados <small>Separe e-mails por vírgula</small>
            <input
              name="guests"
              type="text"
              defaultValue={event?.attendees
                ?.filter((attendee) => attendee.type === "GUEST")
                .map((attendee) => attendee.email)
                .filter(Boolean)
                .join(", ")}
              placeholder="pessoa@empresa.com, outra@empresa.com"
            />
          </label>
          <label>
            Observações adicionais
            <textarea
              name="notes"
              rows={2}
              defaultValue={event?.notes}
              placeholder="Notas internas do evento"
            />
          </label>
          <label className="event-form-checkbox">
            <input name="allDay" type="checkbox" defaultChecked={event?.allDay} />
            Dia inteiro
          </label>
          {error && <p className="form-error">{error}</p>}
          <div className="event-form-actions">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <LoaderCircle size={15} className="animate-spin" />}
              {event ? "Salvar alterações" : "Criar evento"}
            </Button>
          </div>
        </form>
      </Card>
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
  const [view, setView] = useState<AppView>("dashboard");
  const [overview, setOverview] = useState(fallbackOverview);
  const [events, setEvents] = useState(fallbackEvents);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([
    { provider: "GOOGLE", connected: false },
    { provider: "CLICKUP", connected: false },
  ]);
  const [tasks, setTasks] = useState<WorkspaceTask[]>([]);
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [calendarMode, setCalendarMode] = useState<CalendarMode>("month");
  const [creatingEventAt, setCreatingEventAt] = useState<Date | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const periodRange = useMemo(() => {
    const start = new Date(calendarDate);
    start.setHours(0, 0, 0, 0);
    if (calendarMode === "week") {
      const weekStart = startOfWeek(start, { weekStartsOn: 1 });
      return { from: weekStart, to: addDays(weekStart, 7) };
    }
    if (calendarMode === "month") {
      const monthStart = startOfMonth(start);
      return { from: monthStart, to: addDays(endOfMonth(start), 1) };
    }
    return { from: start, to: addDays(start, calendarMode === "three-days" ? 3 : 1) };
  }, [calendarDate, calendarMode]);
  const loadCalendar = useCallback(
    async (date: Date) => {
      const from = addDays(date, -365);
      const to = addDays(date, 365);
      setEvents(await getCalendarEvents(token, from.toISOString(), to.toISOString()));
    },
    [token],
  );
  const refresh = useCallback(async () => {
    try {
      setIntegrations(await getIntegrations(token));
    } catch {
      /* OAuth may not yet be configured */
    }
  }, [token]);
  const navigateCalendar = (nextDate: Date) => {
    setCalendarDate(nextDate);
    void loadCalendar(nextDate).catch(() => undefined);
  };
  const moveCalendar = (direction: -1 | 1) => {
    const amount =
      calendarMode === "day"
        ? 1
        : calendarMode === "three-days"
          ? 3
          : calendarMode === "week"
            ? 7
            : 1;
    navigateCalendar(
      calendarMode === "month"
        ? addMonths(calendarDate, direction)
        : addDays(calendarDate, amount * direction),
    );
  };
  useEffect(() => {
    const currentDate = new Date();
    Promise.allSettled([
      getCalendarEvents(
        token,
        subDays(currentDate, 365).toISOString(),
        addDays(currentDate, 365).toISOString(),
      ),
      getIntegrations(token),
      getTasks(token),
    ]).then(([eventsResult, integrationResult, tasksResult]) => {
      if (eventsResult.status === "fulfilled") setEvents(eventsResult.value);
      if (integrationResult.status === "fulfilled") setIntegrations(integrationResult.value);
      if (tasksResult.status === "fulfilled") setTasks(tasksResult.value);
    });
  }, [token]);
  useEffect(() => {
    void getOverview(token, periodRange.from, periodRange.to)
      .then(setOverview)
      .catch(() => undefined);
  }, [periodRange, token]);
  useEffect(() => {
    return window.desktop?.auth?.onDeepLink(() => {
      void refresh();
    });
  }, [refresh]);
  const nav = [
    {
      label: "VISÃO GERAL",
      items: [{ id: "dashboard" as const, label: "Dashboard", icon: LayoutDashboard }],
    },
    {
      label: "EXECUÇÃO",
      items: [
        { id: "calendar" as const, label: "Calendário", icon: CalendarDays },
        { id: "events" as const, label: "Eventos", icon: Clock3 },
        { id: "tasks" as const, label: "Tarefas", icon: FolderKanban },
      ],
    },
    {
      label: "ORGANIZAÇÃO",
      items: [
        { id: "members" as const, label: "Membros", icon: UsersRound },
        { id: "tags" as const, label: "Tags", icon: Tags },
        { id: "categories" as const, label: "Categorias", icon: Shapes },
      ],
    },
    { label: "ANÁLISE", items: [{ id: "reports" as const, label: "Relatórios", icon: Gauge }] },
    {
      label: "SISTEMA",
      items: [
        { id: "automations" as const, label: "Automações", icon: Puzzle },
        { id: "integrations" as const, label: "Integrações", icon: PlugZap },
        { id: "settings" as const, label: "Configurações", icon: Settings2 },
      ],
    },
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
          {nav.map((group) => (
            <div className="nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map((item) => {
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
            </div>
          ))}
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
        <header className={`topbar ${view === "calendar" ? "calendar-topbar" : ""}`}>
          <div>
            {view === "calendar" ? (
              <>
                <p className="calendar-period-label">
                  {format(calendarDate, "MMMM 'de' yyyy", { locale: ptBR })}
                </p>
                <h1>AGENDA OPERACIONAL</h1>
              </>
            ) : (
              <>
                <p className="eyebrow">{view.toUpperCase()}</p>
                <h1>
                  {
                    {
                      dashboard: "A cadência do seu trabalho.",
                      calendar: "Agenda operacional",
                      events: "Todos os eventos, em detalhe.",
                      tasks: "Tarefas que pedem contexto.",
                      members: "Pessoas e permissões do workspace.",
                      tags: "Rótulos para cruzar o seu trabalho.",
                      categories: "Contextos que organizam a agenda.",
                      reports: "Tempo que vira clareza.",
                      automations: "Deixe a rotina fluir.",
                      integrations: "Conecte o seu fluxo.",
                      settings: "Ajuste o seu espaço.",
                    }[view]
                  }
                </h1>
              </>
            )}
          </div>
          <div className="topbar-actions">
            {(view === "calendar" || view === "dashboard") && (
              <>
                <div className="calendar-navigation">
                  <Button
                    variant="outline"
                    className="calendar-icon-button"
                    onClick={() => moveCalendar(-1)}
                    aria-label="Período anterior"
                  >
                    <ChevronLeft size={16} />
                  </Button>
                  <Button variant="outline" onClick={() => navigateCalendar(new Date())}>
                    Hoje
                  </Button>
                  <Button
                    variant="outline"
                    className="calendar-icon-button"
                    onClick={() => moveCalendar(1)}
                    aria-label="Próximo período"
                  >
                    <ChevronRight size={16} />
                  </Button>
                </div>
                <Select
                  value={calendarMode}
                  onValueChange={(value) => setCalendarMode(value as CalendarMode)}
                >
                  <SelectTrigger className="calendar-mode-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Dia</SelectItem>
                    <SelectItem value="three-days">3 dias</SelectItem>
                    <SelectItem value="week">Semana</SelectItem>
                    <SelectItem value="month">Mês</SelectItem>
                  </SelectContent>
                </Select>
                {view === "calendar" && (
                  <Button
                    onClick={() => {
                      setEditingEvent(null);
                      setCreatingEventAt(calendarDate);
                    }}
                  >
                    + Novo evento
                  </Button>
                )}
              </>
            )}
            <button className="search-button">
              <Search size={17} />
              Buscar<kbd>⌘ K</kbd>
            </button>
            <button className="avatar-button">
              <UserRound size={17} />
            </button>
          </div>
        </header>
        {view === "dashboard" && <DashboardView overview={overview} events={events} />}
        {view === "calendar" && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="calendar-content"
          >
            <CalendarWorkspace
              date={calendarDate}
              mode={calendarMode}
              events={events}
              onCreateAt={setCreatingEventAt}
            />
          </motion.div>
        )}
        {view === "events" && (
          <EventsView
            events={events}
            onEdit={(event) => {
              setEditingEvent(event);
              setCreatingEventAt(new Date(event.startsAt));
            }}
            onDelete={async (event) => {
              if (!window.confirm(`Excluir “${event.title}”?`)) return;
              await deleteCalendarEvent(token, event.id);
              await Promise.all([loadCalendar(calendarDate), getOverview(token).then(setOverview)]);
            }}
          />
        )}
        {view === "tasks" && (
          <TasksManagementView token={token} initialTasks={tasks} onChanged={setTasks} />
        )}
        {view === "members" && <MembersView token={token} />}
        {view === "tags" && <LabelsView token={token} kind="tags" />}
        {view === "categories" && <LabelsView token={token} kind="categories" />}
        {view === "reports" && <ReportsView overview={overview} events={events} tasks={tasks} />}
        {view === "automations" && <AutomationView token={token} />}
        {creatingEventAt && (
          <CreateEventDialog
            token={token}
            date={creatingEventAt}
            event={editingEvent ?? undefined}
            onClose={() => {
              setCreatingEventAt(null);
              setEditingEvent(null);
            }}
            onCreated={async () => {
              await Promise.all([loadCalendar(calendarDate), getOverview(token).then(setOverview)]);
            }}
          />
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
                <IntegrationCard
                  key={item.provider}
                  item={item}
                  token={token}
                  refresh={refresh}
                  onCalendarSync={() => loadCalendar(calendarDate)}
                />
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
        {view === "settings" && <SettingsView token={token} onProfileUpdated={() => undefined} />}
      </section>
    </main>
  );
}

export default function Home() {
  const [session, setSession] = useState<{ token: string; user: SessionUser } | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const authenticated = useCallback((token: string, user: SessionUser) => {
    const next = { token, user };
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
    setOauthError(null);
  }, []);
  const exchangeOauthCode = useCallback(
    async (code: string) => {
      try {
        const result = await exchangeGoogleSignIn(code);
        authenticated(result.token, result.user);
      } catch (caught) {
        setOauthError(
          caught instanceof Error ? caught.message : "Não foi possível entrar com Google.",
        );
      } finally {
        setSessionReady(true);
      }
    },
    [authenticated],
  );
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.search);
      const authCode = params.get("authCode");
      const authFailure = params.get("authError");
      if (authCode || authFailure) window.history.replaceState({}, "", window.location.pathname);
      if (authCode) {
        void exchangeOauthCode(authCode);
        return;
      }
      if (authFailure) setOauthError("O login com Google foi cancelado ou não pôde ser concluído.");
      const stored = window.localStorage.getItem(SESSION_KEY);
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as { token: string; user: SessionUser };
          void getCurrentUser(parsed.token)
            .then((user) => authenticated(parsed.token, user))
            .catch(() => window.localStorage.removeItem(SESSION_KEY))
            .finally(() => setSessionReady(true));
          return;
        } catch {
          window.localStorage.removeItem(SESSION_KEY);
        }
      }
      setSessionReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [authenticated, exchangeOauthCode]);
  useEffect(() => {
    return window.desktop?.auth?.onDeepLink((value) => {
      const url = new URL(value);
      if (url.hostname !== "auth" || url.pathname !== "/callback") return;
      const code = url.searchParams.get("authCode");
      if (code) void exchangeOauthCode(code);
      else setOauthError("O login com Google foi cancelado ou não pôde ser concluído.");
    });
  }, [exchangeOauthCode]);
  const logout = () => {
    if (session?.token) void signOut(session.token).catch(() => undefined);
    window.localStorage.removeItem(SESSION_KEY);
    setSession(null);
  };
  if (!sessionReady) {
    return (
      <main className="session-loading">
        <LoaderCircle className="animate-spin" />
        <span>Preparando seu workspace...</span>
      </main>
    );
  }
  return session ? (
    <AppShell token={session.token} user={session.user} logout={logout} />
  ) : (
    <AuthScreen onAuthenticated={authenticated} oauthError={oauthError} />
  );
}
