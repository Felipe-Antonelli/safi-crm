import clsx from "clsx";
import { dinheiro, mesCurto } from "@/lib/format";

/** Gráfico de barras simples (sem biblioteca). O mês atual fica em laranja. */
export function GraficoBarras({
  dados,
  atual,
}: {
  dados: { mes: string; valor: number; detalhe?: string }[];
  atual: string;
}) {
  const max = Math.max(1, ...dados.map((d) => d.valor));
  const passo = escala(max);
  const topo = Math.ceil(max / passo) * passo;
  const linhas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => topo - i * passo);

  return (
    <div className="relative px-5 pb-4 pt-6">
      <div className="relative h-56">
        {linhas.map((v) => (
          <div key={v} className="absolute inset-x-0 flex items-center gap-3" style={{ top: `${(1 - v / topo) * 100}%` }}>
            <span className="w-10 -translate-y-1/2 text-right text-[10px] text-slate-400 sm:w-12 sm:text-[11px]">{abreviar(v)}</span>
            <span className="h-px flex-1 -translate-y-1/2 border-t border-dashed border-safi-line" />
          </div>
        ))}
        <div className="absolute inset-y-0 left-14 right-0 flex items-end gap-1.5 sm:left-16 sm:gap-3">
          {dados.map((d, i) => {
            const h = Math.max(d.valor > 0 ? 1.5 : 0.5, (d.valor / topo) * 100);
            return (
            <div key={d.mes} className="group relative flex h-full min-w-0 flex-1 items-end justify-center">
              <div
                className={clsx("w-full max-w-14 rounded-t-md transition-opacity group-hover:opacity-80", d.mes === atual ? "bg-safi-orange" : "bg-safi-navy")}
                style={{ height: `${h}%` }}
              />
              <div className={clsx("pointer-events-none absolute z-10 hidden w-max group-hover:block", i >= dados.length / 2 ? "right-0" : "left-0")} style={{ bottom: `calc(${h}% + 8px)` }}>
              <div className="rounded-lg border border-safi-navy bg-white px-3 py-2 text-left shadow-[3px_3px_0_0_#131D31]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-safi-muted">{mesCurto(d.mes)}</p>
                <p className="font-display font-bold">{dinheiro(d.valor)}</p>
                {d.detalhe && <p className="text-xs text-safi-muted">{d.detalhe}</p>}
              </div>
              </div>
            </div>
            );
          })}
        </div>
      </div>
      <div className="ml-14 mt-2 flex gap-1.5 sm:ml-16 sm:gap-3">
        {dados.map((d) => (
          <span key={d.mes} className={clsx("min-w-0 flex-1 truncate text-center text-[10px] font-semibold uppercase sm:text-[11px] sm:tracking-[0.12em]", d.mes === atual ? "text-safi-orangeDark" : "text-safi-muted")}>
            {mesCurto(d.mes)}
          </span>
        ))}
      </div>
    </div>
  );
}

function escala(max: number) {
  const bruto = max / 4;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const n = bruto / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
}
function abreviar(v: number) {
  if (v >= 1_000_000) return `${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (v >= 1000) return `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return String(v);
}
