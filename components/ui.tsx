import Link from "next/link";
import clsx from "clsx";
import type { SituacaoSeguro } from "@/lib/regras";

export function PageHeader({ titulo, sub, children }: { titulo: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-[28px] font-extrabold leading-tight sm:text-[32px]">{titulo}</h1>
        {sub && <p className="mt-1 text-sm text-safi-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Kpi({ rotulo, valor, detalhe, destaque, href }: { rotulo: string; valor: React.ReactNode; detalhe?: React.ReactNode; destaque?: boolean; href?: string }) {
  const corpo = (
    <div className={clsx("card h-full p-5 transition-shadow", destaque && "border-safi-navy shadow-[4px_4px_0_0_#131D31]", href && "hover:shadow-md")}>
      <p className="kpi-label">{rotulo}</p>
      <p className={clsx("kpi-value", destaque && "text-safi-orangeDark")}>{valor}</p>
      {detalhe && <p className="mt-2 text-xs text-safi-muted">{detalhe}</p>}
    </div>
  );
  return href ? <Link href={href}>{corpo}</Link> : corpo;
}

const SITUACAO: Record<SituacaoSeguro, { rotulo: string; cls: string }> = {
  ativo: { rotulo: "Ativo", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  vencendo: { rotulo: "Vence em breve", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  vencido: { rotulo: "Vencido", cls: "bg-red-50 text-red-700 border-red-200" },
  cancelado: { rotulo: "Cancelado", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  renovado: { rotulo: "Renovado", cls: "bg-sky-50 text-sky-700 border-sky-200" },
};
export function BadgeSituacao({ s }: { s: SituacaoSeguro }) {
  const c = SITUACAO[s];
  return <span className={clsx("inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold", c.cls)}>{c.rotulo}</span>;
}

export function Vazio({ children, acao }: { children: React.ReactNode; acao?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <p className="text-sm text-safi-muted">{children}</p>
      {acao}
    </div>
  );
}

export function Campo({ rotulo, children, className }: { rotulo: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={clsx("block", className)}>
      <span className="label">{rotulo}</span>
      {children}
    </label>
  );
}

export function Filtro({ href, ativo, children }: { href: string; ativo: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={clsx("btn btn-sm border", ativo ? "border-safi-navy bg-safi-navy text-white" : "border-safi-line bg-white hover:bg-safi-gray")}>
      {children}
    </Link>
  );
}
