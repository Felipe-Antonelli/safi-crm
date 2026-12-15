"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, Cake, CalendarClock, ClipboardList, ShieldAlert } from "lucide-react";
import clsx from "clsx";
import type { Alerta } from "@/lib/alertas";

const ICONES = { vencimento: ShieldAlert, aniversario: Cake, followup: ClipboardList, tarefa: CalendarClock };

export function Notificacoes({ alertas }: { alertas: Alerta[] }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fora = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setAberto(false);
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);
  const urgentes = alertas.filter((a) => a.urgente).length;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setAberto((v) => !v)}
        className="relative rounded-lg border border-safi-line bg-white p-2.5 text-safi-navy hover:bg-safi-gray"
        aria-label={`Notificações (${alertas.length})`}
        aria-expanded={aberto}
      >
        <Bell className="h-5 w-5" />
        {alertas.length > 0 && (
          <span
            className={clsx(
              "absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold",
              urgentes ? "bg-red-600 text-white" : "bg-safi-orange text-safi-navy",
            )}
          >
            {alertas.length}
          </span>
        )}
      </button>
      {aberto && (
        <div className="absolute right-0 z-40 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-xl border border-safi-line bg-white shadow-xl">
          <div className="border-b border-safi-line px-4 py-3 font-display text-sm font-bold">Avisos</div>
          {alertas.length === 0 ? (
            <p className="px-4 py-6 text-sm text-safi-muted">Nada pendente. Bom sinal.</p>
          ) : (
            <ul className="max-h-[60vh] overflow-y-auto">
              {alertas.map((a, i) => {
                const Icone = ICONES[a.tipo];
                return (
                  <li key={i} className="border-t border-safi-line first:border-t-0">
                    <Link href={a.href} onClick={() => setAberto(false)} className="flex gap-3 px-4 py-3 hover:bg-safi-gray">
                      <Icone className={clsx("mt-0.5 h-4 w-4 shrink-0", a.urgente ? "text-red-600" : "text-safi-orange")} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{a.titulo}</span>
                        <span className={clsx("block text-xs", a.urgente ? "text-red-700" : "text-safi-muted")}>{a.detalhe}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
