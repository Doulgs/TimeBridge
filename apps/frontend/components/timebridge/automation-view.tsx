"use client";

import "@xyflow/react/dist/style.css";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  createAutomation,
  deleteAutomation,
  getAutomations,
  getTags,
  updateAutomation,
  type AutomationPayload,
} from "@/services/timebridge.service";
import type { WorkspaceAutomation, WorkspaceLabel } from "@/types/timebridge";
import { Background, Controls, MarkerType, ReactFlow, type Edge, type Node } from "@xyflow/react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, LoaderCircle, Plus, Trash2, Workflow } from "lucide-react";

const triggerLabels: Record<string, string> = {
  EVENT_CREATED: "Evento criado",
  EVENT_UPDATED: "Evento atualizado",
  EVENT_DELETED: "Evento excluído",
  TASK_CREATED: "Tarefa criada",
  TASK_COMPLETED: "Tarefa concluída",
  TIME_ENTRY_CREATED: "Apontamento criado",
  SCHEDULE_REACHED: "Data/horário atingido",
};
const conditionLabels: Record<string, string> = {
  TASK_REFERENCE: "Referência de tarefa",
  TAG: "Possui tag",
  CATEGORY: "Categoria",
  MEMBER: "Membro",
  TITLE: "Título contém",
  DESCRIPTION: "Descrição contém",
  DURATION: "Duração",
  FIELD: "Campo",
};
const actionLabels: Record<string, string> = {
  ADD_TAG: "Adicionar tag",
  REMOVE_TAG: "Remover tag",
  CHANGE_CATEGORY: "Alterar categoria",
  ASSIGN_MEMBER: "Associar membro",
  CREATE_TASK: "Criar tarefa",
  UPDATE_TASK: "Atualizar tarefa",
  CHANGE_STATUS: "Alterar status",
  SEND_NOTIFICATION: "Enviar notificação",
};

export function AutomationView({ token }: { token: string }) {
  const [items, setItems] = useState<WorkspaceAutomation[]>([]);
  const [tags, setTags] = useState<WorkspaceLabel[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<WorkspaceAutomation | null | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [automations, labels] = await Promise.all([getAutomations(token), getTags(token)]);
      setItems(automations);
      setTags(labels);
      setSelectedId((current) => current ?? automations[0]?.id ?? null);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Não foi possível carregar as automações.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    let active = true;
    void Promise.all([getAutomations(token), getTags(token)])
      .then(([automations, labels]) => {
        if (!active) return;
        setItems(automations);
        setTags(labels);
        setSelectedId((current) => current ?? automations[0]?.id ?? null);
        setLoading(false);
      })
      .catch(
        (error) =>
          active &&
          setMessage(
            error instanceof Error ? error.message : "Não foi possível carregar as automações.",
          ),
      );
    return () => {
      active = false;
    };
  }, [token]);
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const graph = useMemo(() => buildGraph(selected), [selected]);
  async function toggle(item: WorkspaceAutomation) {
    await updateAutomation(token, item.id, toPayload(item, !item.enabled));
    setMessage(item.enabled ? "Automação pausada." : "Automação ativada.");
    await load();
  }
  async function remove(item: WorkspaceAutomation) {
    if (!window.confirm(`Excluir a automação “${item.name}”?`)) return;
    await deleteAutomation(token, item.id);
    setSelectedId(null);
    setMessage("Automação excluída.");
    await load();
  }
  return (
    <div className="automation-layout">
      <aside className="automation-list">
        <div className="automation-list-head">
          <div>
            <strong>Fluxos</strong>
            <span>{items.length} automação(ões)</span>
          </div>
          <Button size="icon" onClick={() => setEditing(null)} aria-label="Nova automação">
            <Plus size={16} />
          </Button>
        </div>
        {loading ? (
          <div className="data-loading">
            <LoaderCircle className="animate-spin" />
          </div>
        ) : (
          items.map((item) => (
            <button
              key={item.id}
              className={
                selected?.id === item.id ? "automation-list-item active" : "automation-list-item"
              }
              onClick={() => setSelectedId(item.id)}
            >
              <span className={item.enabled ? "automation-status active" : "automation-status"} />
              <div>
                <strong>{item.name}</strong>
                <small>{triggerLabels[item.triggerType] || item.triggerType}</small>
              </div>
            </button>
          ))
        )}
      </aside>
      <div className="automation-canvas">
        <div className="automation-toolbar">
          <div>
            <p className="eyebrow">EDITOR VISUAL</p>
            <h2>{selected?.name || "Nova automação"}</h2>
          </div>
          {selected && (
            <div>
              <Button variant="outline" onClick={() => void toggle(selected)}>
                {selected.enabled ? "Pausar" : "Ativar"}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setEditing(selected)}
                aria-label="Editar"
              >
                <Edit3 size={16} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void remove(selected)}
                aria-label="Excluir"
              >
                <Trash2 size={16} />
              </Button>
            </div>
          )}
        </div>
        {message && <p className="inline-feedback automation-feedback">{message}</p>}
        {selected ? (
          <ReactFlow
            nodes={graph.nodes}
            edges={graph.edges}
            fitView
            minZoom={0.6}
            maxZoom={1.5}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
          >
            <Background color="#30283d" gap={24} />
            <Controls showInteractive={false} />
          </ReactFlow>
        ) : (
          <div className="automation-empty">
            <Workflow size={32} />
            <strong>Construa o primeiro fluxo.</strong>
            <span>Combine gatilhos, condições e ações sem código.</span>
            <Button onClick={() => setEditing(null)}>Criar automação</Button>
          </div>
        )}
      </div>
      <AutomationDialog
        token={token}
        tags={tags}
        item={editing}
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
        onSaved={async () => {
          setEditing(undefined);
          setMessage("Automação salva.");
          await load();
        }}
      />
    </div>
  );
}

function buildGraph(item?: WorkspaceAutomation): { nodes: Node[]; edges: Edge[] } {
  if (!item) return { nodes: [], edges: [] };
  const condition = item.definition.conditions?.[0];
  const action = item.definition.actions?.[0];
  const nodes: Node[] = [
    {
      id: "trigger",
      type: "input",
      position: { x: 40, y: 140 },
      data: { label: `Quando · ${triggerLabels[item.triggerType] || item.triggerType}` },
      className: "automation-node trigger",
    },
    {
      id: "condition",
      position: { x: 340, y: 140 },
      data: {
        label: `Se · ${conditionLabels[condition?.type || ""] || condition?.type || "Sem condição"}`,
      },
      className: "automation-node condition",
    },
    {
      id: "action",
      type: "output",
      position: { x: 640, y: 140 },
      data: { label: `Então · ${actionLabels[action?.type || ""] || action?.type || "Sem ação"}` },
      className: "automation-node action",
    },
  ];
  const edges: Edge[] = ["condition", "action"].map((target, index) => ({
    id: `edge-${index}`,
    source: index ? "condition" : "trigger",
    target,
    animated: item.enabled,
    style: { stroke: "#8b5cf6", strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: "#8b5cf6" },
  }));
  return { nodes, edges };
}

function toPayload(item: WorkspaceAutomation, enabled = item.enabled): AutomationPayload {
  return {
    name: item.name,
    description: item.description,
    enabled,
    triggerType: item.triggerType,
    conditions: item.definition.conditions || [],
    actions: item.definition.actions || [],
  };
}

function AutomationDialog({
  token,
  tags,
  item,
  open,
  onClose,
  onSaved,
}: {
  token: string;
  tags: WorkspaceLabel[];
  item: WorkspaceAutomation | null | undefined;
  open: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const condition = item?.definition.conditions?.[0];
  const action = item?.definition.actions?.[0];
  const [actionType, setActionType] = useState(action?.type || "ADD_TAG");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    const tagId = String(form.get("tagId") || "");
    const payload: AutomationPayload = {
      name: String(form.get("name")),
      description: String(form.get("description") || "") || undefined,
      enabled: form.get("enabled") === "on",
      triggerType: String(form.get("triggerType")),
      conditions: [
        {
          type: String(form.get("conditionType")),
          operator: String(form.get("operator")),
          configuration: { value: String(form.get("conditionValue") || "") },
        },
      ],
      actions: [
        {
          type: actionType,
          operator: "EXECUTE",
          configuration: { tagId, value: String(form.get("actionValue") || "") },
        },
      ],
    };
    try {
      if (item) await updateAutomation(token, item.id, payload);
      else await createAutomation(token, payload);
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
          <DialogTitle>{item ? "Editar automação" : "Nova automação"}</DialogTitle>
        </DialogHeader>
        <form className="dialog-form" onSubmit={submit}>
          <label>
            Nome
            <Input name="name" required defaultValue={item?.name} />
          </label>
          <label>
            Descrição
            <Textarea name="description" defaultValue={item?.description} rows={2} />
          </label>
          <label>
            Gatilho
            <Select name="triggerType" defaultValue={item?.triggerType || "EVENT_CREATED"}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(triggerLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <div className="dialog-form-row">
            <label>
              Condição
              <Select name="conditionType" defaultValue={condition?.type || "TASK_REFERENCE"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(conditionLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label>
              Operador
              <Select name="operator" defaultValue={condition?.operator || "NOT_EXISTS"}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EXISTS">Existe</SelectItem>
                  <SelectItem value="NOT_EXISTS">Não existe</SelectItem>
                  <SelectItem value="EQUALS">Igual a</SelectItem>
                  <SelectItem value="CONTAINS">Contém</SelectItem>
                  <SelectItem value="GREATER_THAN">Maior que</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
          <label>
            Valor da condição
            <Input
              name="conditionValue"
              defaultValue={String(condition?.configuration?.value || "")}
              placeholder="Opcional"
            />
          </label>
          <label>
            Ação
            <Select value={actionType} onValueChange={setActionType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(actionLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          {(actionType === "ADD_TAG" || actionType === "REMOVE_TAG") && (
            <label>
              Tag
              <Select name="tagId" defaultValue={String(action?.configuration?.tagId || "NONE")}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha uma tag" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Selecione...</SelectItem>
                  {tags.map((tag) => (
                    <SelectItem key={tag.id} value={tag.id}>
                      {tag.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          )}
          <label>
            Valor da ação
            <Input
              name="actionValue"
              defaultValue={String(action?.configuration?.value || "")}
              placeholder="Status, texto ou identificador"
            />
          </label>
          <label className="settings-check">
            <input name="enabled" type="checkbox" defaultChecked={item?.enabled ?? true} />{" "}
            Automação ativa
          </label>
          {error && <p className="form-error">{error}</p>}
          <div className="dialog-actions">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <LoaderCircle size={15} className="animate-spin" />}Salvar fluxo
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
