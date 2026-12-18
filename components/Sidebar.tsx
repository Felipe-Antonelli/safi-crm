"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Home, Users, ShieldCheck, KeyRound, ClipboardList, Bell, BarChart3, Building2, Upload, Settings, ListChecks, Menu, X, LogOut,
} from "lucide-react";
import { sair } from "@/app/login/actions";
import clsx from "clsx";

const ITENS = [
  { href: "/", rotulo: "Início", icone: Home },
  { href: "/clientes", rotulo: "Clientes", icone: Users },
  { href: "/seguros", rotulo: "Seguros", icone: ShieldCheck },
  { href: "/consorcios", rotulo: "Consórcios", icone: KeyRound },
  { href: "/cotacoes", rotulo: "Cotações", icone: ClipboardList },
  { href: "/lembretes", rotulo: "Lembretes", icone: Bell },
  { href: "/fechamento", rotulo: "Fechamento mensal", icone: ListChecks },
  { href: "/relatorios", rotulo: "Relatórios", icone: BarChart3 },
  { href: "/seguradoras", rotulo: "Seguradoras", icone: Building2 },
];
const RODAPE = [
  { href: "/importar", rotulo: "Importar planilha", icone: Upload },
  { href: "/configuracoes", rotulo: "Configurações", icone: Settings },
];

export function Sidebar({ usuario }: { usuario: string }) {
  const path = usePathname();
  const [aberto, setAberto] = useState(false);
  useEffect(() => setAberto(false), [path]);

  const ativo = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const link = (i: (typeof ITENS)[number]) => (
    <Link
      key={i.href}
      href={i.href}
      className={clsx(
        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
        ativo(i.href) ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white",
      )}
      aria-current={ativo(i.href) ? "page" : undefined}
    >
      <i.icone className={clsx("h-[18px] w-[18px]", ativo(i.href) && "text-safi-orange")} aria-hidden />
      {i.rotulo}
    </Link>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-safi-navy px-4 py-3 lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/escudo-claro.svg" alt="" className="h-7 w-auto" />
          <span className="font-display font-extrabold text-white">SAFI</span>
        </Link>
        <button onClick={() => setAberto(true)} className="rounded-lg p-2 text-white" aria-label="Abrir menu">
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {aberto && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setAberto(false)} />}

      <aside
        className={clsx(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-safi-navy px-4 py-5 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          aberto ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-2">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/escudo-claro.svg" alt="" className="h-9 w-auto" />
            <div className="leading-tight">
              <p className="font-display text-lg font-extrabold text-white">SAFI</p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-white/50">CRM</p>
            </div>
          </Link>
          <button onClick={() => setAberto(false)} className="rounded-lg p-2 text-white/70 lg:hidden" aria-label="Fechar menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-8 flex flex-1 flex-col gap-1 overflow-y-auto">
          {ITENS.map(link)}
          <div className="my-3 border-t border-white/10" />
          {RODAPE.map(link)}
        </nav>

        <div className="mt-4 rounded-lg bg-white/5 px-3 py-3">
          <p className="truncate text-sm font-semibold text-white">{usuario}</p>
          <form action={sair}>
            <button className="mt-1 flex items-center gap-1.5 text-xs text-white/60 hover:text-white">
              <LogOut className="h-3.5 w-3.5" /> Sair
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
