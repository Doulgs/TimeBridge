"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getHealth } from "@/services/health.service";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDotDashed,
  Clock3,
  Link2,
  Play,
} from "lucide-react";

const stages = ["Google Calendar", "ClickUp", "Seu primeiro bloco"];

export default function Home() {
  const health = useQuery({ queryKey: ["api-health"], queryFn: getHealth, retry: false });
  const apiOnline = health.data?.status === "UP";

  return (
    <main className="min-h-screen overflow-hidden bg-[#0a0810] text-zinc-100">
      <div className="aurora" />
      <div className="relative mx-auto flex min-h-screen max-w-360 flex-col px-7 py-6 lg:px-10">
        <header className="flex items-center justify-between border-b border-white/8 pb-5">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500 shadow-[0_0_38px_rgba(139,92,246,0.42)]">
              <Link2 size={20} strokeWidth={2.5} />
            </div>
            <div>
              <p className="brand">TIMEBRIDGE</p>
              <p className="text-xs text-zinc-500">planejamento em movimento</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-white/8 bg-black/20 px-3 py-1.5 text-xs text-zinc-400">
            <span
              className={`h-2 w-2 rounded-full ${apiOnline ? "bg-emerald-400" : health.isError ? "bg-rose-400" : "bg-amber-300"}`}
            />
            {apiOnline ? "API conectada" : health.isError ? "API indisponível" : "Verificando API"}
          </div>
        </header>

        <div className="grid flex-1 items-center gap-10 py-12 lg:grid-cols-[1.08fr_.92fr]">
          <section className="max-w-2xl">
            <p className="eyebrow">O seu dia, com contexto</p>
            <h1 className="mt-5 text-5xl font-semibold leading-[.98] tracking-[-0.055em] text-white md:text-7xl">
              Do plano
              <br />
              <span className="text-violet-300">ao tempo real.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-zinc-400">
              O TimeBridge transforma o calendário em uma camada de execução: agenda uma tarefa,
              inicia no momento certo e registra o tempo no ClickUp.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button
                onClick={() =>
                  window.desktop?.notifications.show(
                    "TimeBridge",
                    "A fundação do desktop está pronta.",
                  )
                }
              >
                <Play size={16} fill="currentColor" /> Começar configuração
              </Button>
              <Button variant="ghost">
                Conhecer o fluxo <ChevronRight size={16} />
              </Button>
            </div>
          </section>

          <Card className="relative overflow-hidden p-1 shadow-[0_32px_90px_rgba(0,0,0,0.35)]">
            <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-violet-300 to-transparent" />
            <div className="rounded-[13px] bg-[#100c18] p-6 sm:p-8">
              <div className="flex items-start justify-between">
                <div>
                  <p className="eyebrow">SEU PRIMEIRO FLUXO</p>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight">Conecte as pontas.</h2>
                </div>
                <CircleDotDashed className="text-violet-300" />
              </div>
              <div className="mt-8 space-y-3">
                {stages.map((stage, index) => (
                  <div
                    key={stage}
                    className="flex items-center gap-4 rounded-xl border border-white/7 bg-white/2.5 px-4 py-4"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-violet-400/40 text-xs font-semibold text-violet-200">
                      0{index + 1}
                    </span>
                    <span className="flex-1 text-sm font-medium text-zinc-200">{stage}</span>
                    {index === 0 ? (
                      <CalendarDays size={17} className="text-zinc-500" />
                    ) : index === 1 ? (
                      <CheckCircle2 size={17} className="text-zinc-500" />
                    ) : (
                      <Clock3 size={17} className="text-zinc-500" />
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-6 border-t border-white/7 pt-5 text-xs leading-relaxed text-zinc-500">
                A autenticação e as integrações serão liberadas nas próximas fases. Esta tela
                confirma que o desktop e a API já conversam.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}
