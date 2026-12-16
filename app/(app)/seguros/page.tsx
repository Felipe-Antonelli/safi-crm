import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { q } from "@/lib/db";
import { data, dinheiro, diasEntre, hojeISO, numero, somarDias } from "@/lib/format";
import { RAMOS, comissaoSeguro, resumoExtras, situacaoSeguro } from "@/lib/regras";
import { BadgeSituacao, Filtro, PageHeader, Vazio } from "@/components/ui";

export const metadata = { title: "Seguros" };

const VISOES = { ativos: "Ativos", vencem: "Vencem em 30 dias", vencidos: "Vencidos", todos: "Todos" } as const;
type Visao = keyof typeof VISOES;

export default async function Seguros({ searchParams }: { searchParams: Promise<{ v?: string; ramo?: string; q?: string }> }) {
  const sp = await searchParams;
  const visao: Visao = (sp.v as Visao) in VISOES ? (sp.v as Visao) : "ativos";
  const ramo = sp.ramo && (RAMOS as readonly string[]).includes(sp.ramo) ? sp.ramo : null;
  const busca = (sp.q ?? "").trim();
  const hoje = hojeISO();

  const cond: string[] = [];
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (visao === "ativos") cond.push(`s.status = 'ativo' AND s.fim >= ${p(hoje)}`);
  if (visao === "vencem") cond.push(`s.status = 'ativo' AND s.fim BETWEEN ${p(hoje)} AND ${p(somarDias(hoje, 30))}`);
  if (visao === "vencidos") cond.push(`s.status = 'ativo' AND s.fim < ${p(hoje)}`);
  if (ramo) cond.push(`s.ramo = ${p(ramo)}`);
  if (busca) {
    const t = p(`%${busca}%`);
    cond.push(`(c.nome ILIKE ${t} OR s.placa ILIKE ${t} OR s.descricao ILIKE ${t} OR s.apolice ILIKE ${t} OR pa.nome ILIKE ${t})`);
  }
  const where = cond.length ? `WHERE ${cond.join(" AND ")}` : "";

  const seguros = await q<{
    id: number; cliente_id: number; cliente: string; ramo: string; descricao: string | null; placa: string | null; parceiro: string | null;
    fim: string; premio: string; comissao_pct: string; comissao_valor: string | null; status: string; dados: Record<string, string> | null;
  }>(
    `SELECT s.id, s.cliente_id, c.nome AS cliente, s.ramo, s.descricao, s.placa, pa.nome AS parceiro, s.fim::text AS fim,
            s.premio::text AS premio, s.comissao_pct::text AS comissao_pct, s.comissao_valor::text AS comissao_valor, s.status, s.dados
       FROM seguros s JOIN clientes c ON c.id = s.cliente_id LEFT JOIN parceiros pa ON pa.id = s.parceiro_id
       ${where}
      ORDER BY ${visao === "todos" ? "s.fim DESC" : "s.fim ASC"} LIMIT 1000`,
    params,
  );
  const totalPremio = seguros.reduce((t, s) => t + Number(s.premio), 0);

  const url = (o: Partial<{ v: string; ramo: string | null }>) => {
    const u = new URLSearchParams();
    const v = o.v ?? visao;
    const r = o.ramo === undefined ? ramo : o.ramo;
    if (v !== "ativos") u.set("v", v);
    if (r) u.set("ramo", r);
    if (busca) u.set("q", busca);
    const s = u.toString();
    return `/seguros${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader titulo="Seguros" sub={`${numero(seguros.length)} apólice(s) · ${dinheiro(totalPremio)} em prêmios`}>
        <Link href="/seguros/novo" className="btn-primary"><Plus className="h-4 w-4" /> Novo seguro</Link>
      </PageHeader>

      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center">
        <form className="relative w-full max-w-sm">
          {visao !== "ativos" && <input type="hidden" name="v" value={visao} />}
          {ramo && <input type="hidden" name="ramo" value={ramo} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={busca} placeholder="Cliente, apólice, seguradora, placa..." className="input pl-9" />
        </form>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(VISOES) as Visao[]).map((v) => (
            <Filtro key={v} href={url({ v })} ativo={visao === v}>{VISOES[v]}</Filtro>
          ))}
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Filtro href={url({ ramo: null })} ativo={!ramo}>Todos os ramos</Filtro>
        {RAMOS.map((r) => (
          <Filtro key={r} href={url({ ramo: r })} ativo={ramo === r}>{r}</Filtro>
        ))}
      </div>

      <div className="card overflow-x-auto">
        {seguros.length === 0 ? (
          <Vazio>Nenhum seguro neste filtro.</Vazio>
        ) : (
          <table className="w-full min-w-[860px]">
            <thead className="bg-safi-gray">
              <tr>
                <th className="th">Cliente</th>
                <th className="th">Seguro</th>
                <th className="th">Seguradora</th>
                <th className="th">Vencimento</th>
                <th className="th text-right">Prêmio</th>
                <th className="th text-right">Comissão</th>
              </tr>
            </thead>
            <tbody>
              {seguros.map((s) => {
                const sit = situacaoSeguro(s.status, s.fim, hoje);
                const dias = diasEntre(hoje, s.fim);
                return (
                  <tr key={s.id} className="tr">
                    <td className="td">
                      <Link href={`/clientes/${s.cliente_id}`} className="font-semibold hover:text-safi-orangeDark">{s.cliente}</Link>
                    </td>
                    <td className="td">
                      <Link href={`/seguros/${s.id}`} className="hover:text-safi-orangeDark">
                        {s.ramo}
                        <span className="block text-xs uppercase text-safi-muted">{[s.descricao, s.placa, ...resumoExtras(s.ramo, s.dados).slice(0, 2)].filter(Boolean).join(" · ")}</span>
                      </Link>
                    </td>
                    <td className="td">{s.parceiro ?? "—"}</td>
                    <td className="td">
                      {data(s.fim)}
                      <span className="mt-0.5 block text-xs">
                        {sit === "ativo" || sit === "vencendo" ? (
                          <span className={sit === "vencendo" ? "font-semibold text-amber-700" : "text-safi-muted"}>em {dias} dias</span>
                        ) : (
                          <BadgeSituacao s={sit} />
                        )}
                      </span>
                    </td>
                    <td className="td text-right font-semibold">{dinheiro(s.premio)}</td>
                    <td className="td text-right">
                      <span className="mr-2 text-xs text-safi-muted">{s.comissao_valor != null ? "valor fixo" : `${numero(s.comissao_pct)}%`}</span>
                      {dinheiro(comissaoSeguro(s))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
