"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelInvitation,
  createCategory,
  createTag,
  createTask,
  deleteCategory,
  deleteTag,
  deleteTask,
  getCategories,
  getMembers,
  getSettings,
  getTags,
  getTasks,
  inviteMember,
  removeMember,
  resendInvitation,
  updateCategory,
  updateMember,
  updateSettings,
  updateTag,
  updateTask,
  updateTaskStatus,
} from "@/services/timebridge.service";
import type {
  WorkspaceInvitation,
  WorkspaceLabel,
  WorkspaceMember,
  WorkspaceTask,
  UserSettings,
} from "@/types/timebridge";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  CheckCircle2,
  Edit3,
  LoaderCircle,
  MailPlus,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserMinus,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="data-empty">
      <strong>{title}</strong>
      <span>{detail}</span>
    </div>
  );
}

function Feedback({ message }: { message: string | null }) {
  return message ? (
    <p className="inline-feedback" role="status">
      {message}
    </p>
  ) : null;
}

export function LabelsView({ token, kind }: { token: string; kind: "tags" | "categories" }) {
  const isTag = kind === "tags";
  const [items, setItems] = useState<WorkspaceLabel[]>([]);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<WorkspaceLabel | null | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await (isTag ? getTags(token) : getCategories(token)));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível carregar os dados.");
    } finally {
      setLoading(false);
    }
  }, [isTag, token]);
  useEffect(() => {
    let active = true;
    void (isTag ? getTags(token) : getCategories(token))
      .then((result) => {
        if (active) {
          setItems(result);
          setLoading(false);
        }
      })
      .catch(
        (error) =>
          active &&
          setMessage(
            error instanceof Error ? error.message : "Não foi possível carregar os dados.",
          ),
      );
    return () => {
      active = false;
    };
  }, [isTag, token]);
  const visible = useMemo(
    () => items.filter((item) => item.name.toLowerCase().includes(search.toLowerCase())),
    [items, search],
  );
  async function remove(item: WorkspaceLabel) {
    if (!window.confirm(`Excluir ${isTag ? "a tag" : "a categoria"} “${item.name}”?`)) return;
    await (isTag ? deleteTag(token, item.id) : deleteCategory(token, item.id));
    setMessage(`${isTag ? "Tag" : "Categoria"} excluída.`);
    await load();
  }
  return (
    <div className="data-screen">
      <div className="data-toolbar">
        <div className="data-search">
          <Search size={16} />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Buscar ${isTag ? "tags" : "categorias"}...`}
          />
        </div>
        <Button onClick={() => setEditing(null)}>
          <Plus size={16} /> Nova {isTag ? "tag" : "categoria"}
        </Button>
      </div>
      <Feedback message={message} />
      <Card className="data-card">
        {loading ? (
          <div className="data-loading">
            <LoaderCircle className="animate-spin" /> Carregando...
          </div>
        ) : visible.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Atualizado</TableHead>
                <TableHead className="data-actions-cell">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <span className="label-name">
                      <i style={{ background: item.color }} />
                      <strong>{item.name}</strong>
                    </span>
                  </TableCell>
                  <TableCell className="data-muted">
                    {item.description || "Sem descrição"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={item.status === "ACTIVE" ? "default" : "secondary"}>
                      {item.status === "ACTIVE" ? "Ativa" : "Inativa"}
                    </Badge>
                  </TableCell>
                  <TableCell className="data-muted">
                    {format(new Date(item.updatedAt), "dd MMM, HH:mm", { locale: ptBR })}
                  </TableCell>
                  <TableCell className="data-actions-cell">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditing(item)}
                      aria-label="Editar"
                    >
                      <Edit3 size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => void remove(item)}
                      aria-label="Excluir"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title={`Nenhuma ${isTag ? "tag" : "categoria"} encontrada.`}
            detail="Crie a primeira para organizar eventos, tarefas e relatórios."
          />
        )}
      </Card>
      <LabelDialog
        token={token}
        kind={kind}
        item={editing}
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        onSaved={async () => {
          setEditing(undefined);
          setMessage(`${isTag ? "Tag" : "Categoria"} salva.`);
          await load();
        }}
      />
    </div>
  );
}

function LabelDialog({
  token,
  kind,
  item,
  open,
  onClose,
  onSaved,
}: {
  token: string;
  kind: "tags" | "categories";
  item: WorkspaceLabel | null | undefined;
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isTag = kind === "tags";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name")),
      description: String(form.get("description")),
      color: String(form.get("color")),
      status: String(form.get("status")) as "ACTIVE" | "INACTIVE",
    };
    try {
      if (item)
        await (isTag
          ? updateTag(token, item.id, payload)
          : updateCategory(token, item.id, payload));
      else await (isTag ? createTag(token, payload) : createCategory(token, payload));
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {item ? "Editar" : "Nova"} {isTag ? "tag" : "categoria"}
          </DialogTitle>
        </DialogHeader>
        <form className="dialog-form" onSubmit={submit}>
          <label>
            Nome
            <Input name="name" defaultValue={item?.name} required maxLength={120} />
          </label>
          <label>
            Descrição
            <Textarea name="description" defaultValue={item?.description} rows={3} />
          </label>
          <div className="dialog-form-row">
            <label>
              Cor
              <Input name="color" type="color" defaultValue={item?.color || "#8B5CF6"} />
            </label>
            <label>
              Status
              <Select name="status" defaultValue={item?.status || "ACTIVE"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Ativa</SelectItem>
                  <SelectItem value="INACTIVE">Inativa</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
          {error && <p className="form-error">{error}</p>}
          <div className="dialog-actions">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <LoaderCircle size={15} className="animate-spin" />}Salvar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MembersView({ token }: { token: string }) {
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getMembers(token);
      setMembers(result.members);
      setInvitations(result.invitations);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Falha ao carregar membros.");
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    let active = true;
    void getMembers(token)
      .then((result) => {
        if (active) {
          setMembers(result.members);
          setInvitations(result.invitations);
          setLoading(false);
        }
      })
      .catch(
        (error) =>
          active &&
          setMessage(error instanceof Error ? error.message : "Falha ao carregar membros."),
      );
    return () => {
      active = false;
    };
  }, [token]);
  const visible = members.filter((member) =>
    `${member.name} ${member.email}`.toLowerCase().includes(search.toLowerCase()),
  );
  async function changeMember(member: WorkspaceMember, role: string, status = member.status) {
    await updateMember(token, member.id, role, status);
    setMessage("Permissões atualizadas.");
    await load();
  }
  async function remove(member: WorkspaceMember) {
    if (!window.confirm(`Remover ${member.name} do workspace?`)) return;
    await removeMember(token, member.id);
    setMessage("Membro removido.");
    await load();
  }
  return (
    <div className="data-screen">
      <div className="data-toolbar">
        <div className="data-search">
          <Search size={16} />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar membros..."
          />
        </div>
        <Button onClick={() => setInviteOpen(true)}>
          <MailPlus size={16} /> Convidar membro
        </Button>
      </div>
      <Feedback message={message} />
      <Card className="data-card">
        <div className="data-section-title">
          <div>
            <strong>Membros</strong>
            <span>{members.length} pessoas no workspace</span>
          </div>
        </div>
        {loading ? (
          <div className="data-loading">
            <LoaderCircle className="animate-spin" /> Carregando...
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pessoa</TableHead>
                <TableHead>Permissão</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead className="data-actions-cell">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <div className="member-cell">
                      <span>{member.name.slice(0, 1).toUpperCase()}</span>
                      <div>
                        <strong>{member.name}</strong>
                        <small>{member.email}</small>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {member.role === "OWNER" ? (
                      <Badge>Owner</Badge>
                    ) : (
                      <Select
                        value={member.role}
                        onValueChange={(value) => void changeMember(member, value)}
                      >
                        <SelectTrigger className="inline-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ADMIN">Admin</SelectItem>
                          <SelectItem value="MEMBER">Membro</SelectItem>
                          <SelectItem value="VIEWER">Visualizador</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={member.status === "ACTIVE" ? "default" : "secondary"}>
                      {member.status === "ACTIVE" ? "Ativo" : "Inativo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="data-muted">
                    {format(new Date(member.createdAt), "dd/MM/yyyy")}
                  </TableCell>
                  <TableCell className="data-actions-cell">
                    {member.role !== "OWNER" && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            void changeMember(
                              member,
                              member.role,
                              member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                            )
                          }
                          aria-label="Alterar status"
                        >
                          <RefreshCw size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void remove(member)}
                          aria-label="Remover"
                        >
                          <UserMinus size={15} />
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
      <Card className="data-card">
        <div className="data-section-title">
          <div>
            <strong>Convites</strong>
            <span>Acompanhe convites pendentes e expirados</span>
          </div>
        </div>
        {invitations.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>E-mail</TableHead>
                <TableHead>Permissão</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expira em</TableHead>
                <TableHead className="data-actions-cell">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((invite) => (
                <TableRow key={invite.id}>
                  <TableCell>{invite.email}</TableCell>
                  <TableCell>{invite.role}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{invite.status}</Badge>
                  </TableCell>
                  <TableCell className="data-muted">
                    {format(new Date(invite.expiresAt), "dd/MM/yyyy")}
                  </TableCell>
                  <TableCell className="data-actions-cell">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={async () => {
                        await resendInvitation(token, invite.id);
                        setMessage("Convite reenviado e prazo renovado.");
                        await load();
                      }}
                      aria-label="Reenviar"
                    >
                      <RefreshCw size={15} />
                    </Button>
                    {invite.status === "PENDING" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={async () => {
                          await cancelInvitation(token, invite.id);
                          setMessage("Convite cancelado.");
                          await load();
                        }}
                        aria-label="Cancelar"
                      >
                        <Trash2 size={15} />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState title="Nenhum convite aberto." detail="Os novos convites aparecerão aqui." />
        )}
      </Card>
      <InviteDialog
        token={token}
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSaved={async () => {
          setInviteOpen(false);
          setMessage(
            "Convite criado. O envio de e-mail será ativado quando o provedor for configurado.",
          );
          await load();
        }}
      />
    </div>
  );
}

function InviteDialog({
  token,
  open,
  onClose,
  onSaved,
}: {
  token: string;
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      await inviteMember(token, String(form.get("email")), String(form.get("role")));
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível criar o convite.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convidar para o workspace</DialogTitle>
        </DialogHeader>
        <form className="dialog-form" onSubmit={submit}>
          <label>
            E-mail
            <Input name="email" type="email" required placeholder="pessoa@empresa.com" />
          </label>
          <label>
            Permissão
            <Select name="role" defaultValue="MEMBER">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADMIN">Admin</SelectItem>
                <SelectItem value="MEMBER">Membro</SelectItem>
                <SelectItem value="VIEWER">Visualizador</SelectItem>
              </SelectContent>
            </Select>
          </label>
          {error && <p className="form-error">{error}</p>}
          <div className="dialog-actions">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <LoaderCircle className="animate-spin" size={15} />}Criar convite
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TasksManagementView({
  token,
  initialTasks,
  onChanged,
}: {
  token: string;
  initialTasks: WorkspaceTask[];
  onChanged: (items: WorkspaceTask[]) => void;
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [editing, setEditing] = useState<WorkspaceTask | null | undefined>(undefined);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const items = await getTasks(token, search);
      setTasks(items);
      onChanged(items);
    } finally {
      setLoading(false);
    }
  }, [onChanged, search, token]);
  const sourceTasks = tasks.length ? tasks : initialTasks;
  const visible = sourceTasks.filter((task) => status === "ALL" || task.status === status);
  async function remove(task: WorkspaceTask) {
    if (task.source !== "LOCAL" || !window.confirm(`Excluir “${task.title}”?`)) return;
    await deleteTask(token, task.id);
    setMessage("Tarefa excluída.");
    await load();
  }
  async function toggle(task: WorkspaceTask) {
    if (task.source !== "LOCAL") return;
    await updateTaskStatus(token, task.id, task.status === "DONE" ? "OPEN" : "DONE");
    setMessage(task.status === "DONE" ? "Tarefa reaberta." : "Tarefa concluída.");
    await load();
  }
  return (
    <div className="data-screen">
      <div className="data-toolbar">
        <div className="data-search">
          <Search size={16} />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && void load()}
            placeholder="Buscar por título ou identificador..."
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="filter-select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todos os status</SelectItem>
            <SelectItem value="OPEN">Aberta</SelectItem>
            <SelectItem value="IN_PROGRESS">Em andamento</SelectItem>
            <SelectItem value="DONE">Concluída</SelectItem>
            <SelectItem value="CANCELLED">Cancelada</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => setEditing(null)}>
          <Plus size={16} /> Nova tarefa
        </Button>
      </div>
      <Feedback message={message} />
      <Card className="data-card">
        {loading ? (
          <div className="data-loading">
            <LoaderCircle className="animate-spin" /> Carregando...
          </div>
        ) : visible.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tarefa</TableHead>
                <TableHead>Origem</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Prazo</TableHead>
                <TableHead>Eventos</TableHead>
                <TableHead className="data-actions-cell">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((task) => (
                <TableRow key={`${task.source}-${task.id}`}>
                  <TableCell>
                    <div className="task-title-cell">
                      <strong>{task.title}</strong>
                      <small>{task.identifier}</small>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {task.source === "CLICKUP" ? "ClickUp" : "TimeBridge"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={task.status === "DONE" ? "default" : "secondary"}>
                      {task.status || "Sem status"}
                    </Badge>
                  </TableCell>
                  <TableCell className="data-muted">
                    {task.dueAt ? format(new Date(task.dueAt), "dd/MM/yyyy") : "—"}
                  </TableCell>
                  <TableCell>{task.eventCount || 0}</TableCell>
                  <TableCell className="data-actions-cell">
                    {task.url && (
                      <a
                        className="icon-link"
                        href={task.url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Abrir tarefa"
                      >
                        <Search size={15} />
                      </a>
                    )}
                    {task.source === "LOCAL" && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void toggle(task)}
                          aria-label={task.status === "DONE" ? "Reabrir" : "Concluir"}
                        >
                          <CheckCircle2 size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditing(task)}
                          aria-label="Editar"
                        >
                          <Edit3 size={15} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void remove(task)}
                          aria-label="Excluir"
                        >
                          <Trash2 size={15} />
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            title="Nenhuma tarefa encontrada."
            detail="Crie uma tarefa local ou sincronize o ClickUp."
          />
        )}
      </Card>
      <TaskDialog
        token={token}
        item={editing}
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        onSaved={async () => {
          setEditing(undefined);
          setMessage("Tarefa salva.");
          await load();
        }}
      />
    </div>
  );
}

export function SettingsView({
  token,
  onProfileUpdated,
}: {
  token: string;
  onProfileUpdated: (settings: UserSettings) => void;
}) {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    void getSettings(token)
      .then(setSettings)
      .catch((error) =>
        setMessage(
          error instanceof Error ? error.message : "Não foi possível carregar as configurações.",
        ),
      )
      .finally(() => setLoading(false));
  }, [token]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    setLoading(true);
    setMessage(null);
    const form = new FormData(event.currentTarget);
    try {
      const saved = await updateSettings(token, {
        name: String(form.get("name")),
        avatarUrl: String(form.get("avatarUrl") || "") || undefined,
        timezone: String(form.get("timezone")),
        dailyWorkMinutes: Number(form.get("dailyWorkMinutes")),
        notificationsEnabled: form.get("notificationsEnabled") === "on",
        theme: String(form.get("theme")) as UserSettings["theme"],
      });
      setSettings(saved);
      onProfileUpdated(saved);
      setMessage("Configurações salvas.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Não foi possível salvar.");
    } finally {
      setLoading(false);
    }
  }
  if (!settings)
    return (
      <div className="data-screen">
        <div className="data-loading">
          {loading && <LoaderCircle className="animate-spin" />}
          {message || "Carregando configurações..."}
        </div>
      </div>
    );
  return (
    <div className="data-screen">
      <form className="settings-sections" onSubmit={submit}>
        <Card className="settings-section">
          <div className="data-section-title">
            <div>
              <strong>Perfil</strong>
              <span>Seus dados pessoais no TimeBridge</span>
            </div>
          </div>
          <div className="settings-fields">
            <label>
              Nome
              <Input name="name" defaultValue={settings.name} required />
            </label>
            <label>
              E-mail
              <Input value={settings.email} disabled />
            </label>
            <label>
              URL do avatar
              <Input name="avatarUrl" defaultValue={settings.avatarUrl} placeholder="https://..." />
            </label>
            <label>
              Fuso horário
              <Input name="timezone" defaultValue={settings.timezone} />
            </label>
          </div>
        </Card>
        <Card className="settings-section">
          <div className="data-section-title">
            <div>
              <strong>Jornada de trabalho</strong>
              <span>Usada nos cálculos de Dashboard e Relatórios</span>
            </div>
          </div>
          <div className="settings-fields">
            <label>
              Minutos trabalhados por dia
              <Input
                name="dailyWorkMinutes"
                type="number"
                min={60}
                max={1440}
                step={15}
                defaultValue={settings.dailyWorkMinutes}
              />
              <small>
                {Math.floor(settings.dailyWorkMinutes / 60)}h{" "}
                {settings.dailyWorkMinutes % 60 ? `${settings.dailyWorkMinutes % 60}min` : ""} por
                dia
              </small>
            </label>
          </div>
        </Card>
        <Card className="settings-section">
          <div className="data-section-title">
            <div>
              <strong>Notificações</strong>
              <span>Controle os avisos do aplicativo desktop</span>
            </div>
          </div>
          <div className="settings-fields">
            <label className="settings-check">
              <input
                name="notificationsEnabled"
                type="checkbox"
                defaultChecked={settings.notificationsEnabled}
              />{" "}
              Receber notificações de agenda e timers
            </label>
          </div>
        </Card>
        <Card className="settings-section">
          <div className="data-section-title">
            <div>
              <strong>Aparência</strong>
              <span>Escolha como o TimeBridge acompanha o seu sistema</span>
            </div>
          </div>
          <div className="settings-fields">
            <label>
              Tema
              <Select name="theme" defaultValue={settings.theme}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DARK">Escuro</SelectItem>
                  <SelectItem value="LIGHT">Claro</SelectItem>
                  <SelectItem value="SYSTEM">Sistema</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
        </Card>
        <div className="settings-save">
          <Feedback message={message} />
          <Button type="submit" disabled={loading}>
            {loading && <LoaderCircle size={15} className="animate-spin" />}Salvar configurações
          </Button>
        </div>
      </form>
    </div>
  );
}

function TaskDialog({
  token,
  item,
  open,
  onClose,
  onSaved,
}: {
  token: string;
  item: WorkspaceTask | null | undefined;
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<{
    tags: WorkspaceLabel[];
    categories: WorkspaceLabel[];
    members: WorkspaceMember[];
  }>({ tags: [], categories: [], members: [] });
  useEffect(() => {
    void Promise.all([getTags(token), getCategories(token), getMembers(token)]).then(
      ([tags, categories, members]) => setMetadata({ tags, categories, members: members.members }),
    );
  }, [token]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const due = String(form.get("dueAt") || "");
    const assignee = String(form.get("assigneeUserId") || "");
    const category = String(form.get("categoryId") || "");
    const payload = {
      identifier: String(form.get("identifier") || "") || undefined,
      title: String(form.get("title")),
      description: String(form.get("description") || "") || undefined,
      status: String(form.get("status")),
      dueAt: due ? new Date(`${due}T23:59:00`).toISOString() : undefined,
      assigneeUserId: assignee && assignee !== "NONE" ? assignee : undefined,
      categoryId: category && category !== "NONE" ? category : undefined,
      tagIds: form.getAll("tagIds").map(String),
    };
    try {
      if (item) await updateTask(token, item.id, payload);
      else await createTask(token, payload);
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível salvar.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
        </DialogHeader>
        <form className="dialog-form" onSubmit={submit}>
          <div className="dialog-form-row">
            <label>
              Identificador
              <Input
                name="identifier"
                defaultValue={item?.identifier}
                placeholder="Gerado automaticamente"
              />
            </label>
            <label>
              Status
              <Select name="status" defaultValue={item?.status || "OPEN"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="OPEN">Aberta</SelectItem>
                  <SelectItem value="IN_PROGRESS">Em andamento</SelectItem>
                  <SelectItem value="DONE">Concluída</SelectItem>
                  <SelectItem value="CANCELLED">Cancelada</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
          <label>
            Título
            <Input name="title" required defaultValue={item?.title} />
          </label>
          <label>
            Descrição
            <Textarea name="description" rows={4} defaultValue={item?.description} />
          </label>
          <label>
            Prazo
            <Input
              name="dueAt"
              type="date"
              defaultValue={item?.dueAt ? format(new Date(item.dueAt), "yyyy-MM-dd") : ""}
            />
          </label>
          <div className="dialog-form-row">
            <label>
              Responsável
              <Select name="assigneeUserId" defaultValue={item?.assigneeUserId || "NONE"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Sem responsável</SelectItem>
                  {metadata.members.map((member) => (
                    <SelectItem key={member.userId} value={member.userId}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label>
              Categoria
              <Select name="categoryId" defaultValue={item?.categoryId || "NONE"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Sem categoria</SelectItem>
                  {metadata.categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>
          <fieldset className="task-tags">
            <legend>Tags</legend>
            {metadata.tags.length ? (
              metadata.tags.map((tag) => (
                <label key={tag.id}>
                  <input
                    name="tagIds"
                    type="checkbox"
                    value={tag.id}
                    defaultChecked={item?.tags?.some((current) => current.id === tag.id)}
                  />
                  <i style={{ background: tag.color }} />
                  {tag.name}
                </label>
              ))
            ) : (
              <span>Nenhuma tag criada.</span>
            )}
          </fieldset>
          {error && <p className="form-error">{error}</p>}
          <div className="dialog-actions">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <LoaderCircle size={15} className="animate-spin" />}Salvar tarefa
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
