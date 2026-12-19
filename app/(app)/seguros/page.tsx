import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { q } from "@/lib/db";
import { data, dinheiro, diasEntre, hojeISO, numero, somarDias, somarMeses } from "@/lib/format";
import { RAMOS, comissaoSeguro, resumoExtras, situacaoSeguro } from "@/lib/regras";
import { BadgeSituacao, Filtro, PageHeader, Vazio } from "@/components/ui";
import { SeloDocs } from "@/components/Documentos";

export const metadata = { title: "Seguros" };

const VISOES = { ativos: "Ativos", mes: "Feitos no mês", renovar: "Renovações do mês", docs: "Sem documentos", vencem: "Vencem em 30 dias", vencidos: "Vencidos", todos: "Todos" } as const;
const NOMES_MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const nomeMes = (ym: string) => `${NOMES_MES[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
type Visao = keyof typeof VISOES;

export default async function Seguros({ searchParams }: { searchParams: Promise<{ v?: string; ramo?: string; q?: string; mes?: string }> }) {
  const sp = await searchParams;
  const visao: Visao = (sp.v as Visao) in VISOES ? (sp.v as Visao) : "ativos";
  const ramo = sp.ramo && (RAMOS as readonly string[]).includes(sp.ramo) ? sp.ramo : null;
  const busca = (sp.q ?? "").trim();
  const hoje = hojeISO();
  const mesAtual = hoje.slice(0, 7);
  const mes = sp.mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) ? sp.mes : mesAtual;

  const cond: string[] = [];
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (visao === "ativos") cond.push(`s.status = 'ativo' AND s.fim >= ${p(hoje)}`);
  if (visao === "vencem") cond.push(`s.status = 'ativo' AND s.fim BETWEEN ${p(hoje)} AND ${p(somarDias(hoje, 30))}`);
  if (visao === "mes") cond.push(`s.inicio >= ${p(`${mes}-01`)} AND s.inicio < ${p(`${somarMeses(mes, 1)}-01`)}`);
  if (visao === "renovar") cond.push(`s.status <> 'cancelado' AND s.fim >= ${p(`${mes}-01`)} AND s.fim < ${p(`${somarMeses(mes, 1)}-01`)}`);
  if (visao === "docs")
    cond.push(`s.status = 'ativo' AND s.fim >= ${p(hoje)} AND NOT (
      EXISTS (SELECT 1 FROM documentos d WHERE d.seguro_id = s.id AND d.tipo = 'proposta') AND
      EXISTS (SELECT 1 FROM documentos d WHERE d.seguro_id = s.id AND d.tipo = 'apolice'))`);
  if (visao === "vencidos") cond.push(`s.status = 'ativo' AND s.fim < ${p(hoje)}`);
  if (ramo) cond.push(`s.ramo = ${p(ramo)}`);
  if (busca) {
    const t = p(`%${busca}%`);
    cond.push(`(c.nome ILIKE ${t} OR s.placa ILIKE ${t} OR s.descricao ILIKE ${t} OR s.apolice ILIKE ${t} OR pa.nome ILIKE ${t})`);
  }
  const where = cond.length ? `WHERE ${cond.join(" AND ")}` : "";

  const seguros = await q<{
    id: number; cliente_id: number; cliente: string; ramo: string; descricao: string | null; placa: string | null; parceiro: string | null;
    inicio: string; fim: string; renovado_de: number | null; premio: string; comissao_pct: string; comissao_valor: string | null; status: string; dados: Record<string, string> | null; tem_proposta: boolean; tem_apolice: boolean;
  }>(
    `SELECT s.id, s.cliente_id, c.nome AS cliente, s.ramo, s.descricao, s.placa, pa.nome AS parceiro, s.inicio::text AS inicio, s.fim::text AS fim, s.renovado_de,
            s.premio::text AS premio, s.comissao_pct::text AS comissao_pct, s.comissao_valor::text AS comissao_valor, s.status, s.dados,
            EXISTS (SELECT 1 FROM documentos d WHERE d.seguro_id = s.id AND d.tipo = 'proposta') AS tem_proposta,
            EXISTS (SELECT 1 FROM documentos d WHERE d.seguro_id = s.id AND d.tipo = 'apolice') AS tem_apolice
       FROM seguros s JOIN clientes c ON c.id = s.cliente_id LEFT JOIN parceiros pa ON pa.id = s.parceiro_id
       ${where}
      ORDER BY ${visao === "docs" ? "c.nome" : visao === "mes" ? "s.inicio ASC, c.nome" : visao === "renovar" ? "s.fim ASC, c.nome" : visao === "todos" ? "s.fim DESC" : "s.fim ASC"} LIMIT 1000`,
    params,
  );
  const totalPremio = seguros.reduce((t, s) => t + Number(s.premio), 0);
  const totalComissao = seguros.filter((s) => s.status !== "cancelado").reduce((t, s) => t + comissaoSeguro(s), 0);
  const clientesMes = new Set(seguros.map((s) => s.cliente_id)).size;
  const renovacoes = seguros.filter((s) => s.renovado_de).length;
  const comissaoFalta = seguros.filter((s) => s.status === "ativo").reduce((t, s) => t + comissaoSeguro(s), 0);
  const jaRenovados = seguros.filter((s) => s.status === "renovado").length;
  const comMes = visao === "mes" || visao === "renovar";

  const url = (o: Partial<{ v: string; ramo: string | null; mes: string }>) => {
    const u = new URLSearchParams();
    const v = o.v ?? visao;
    const r = o.ramo === undefined ? ramo : o.ramo;
    const m = o.mes ?? mes;
    if (v !== "ativos") u.set("v", v);
    if ((v === "mes" || v === "renovar") && m !== mesAtual) u.set("mes", m);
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
          {comMes && <input type="hidden" name="mes" value={mes} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={busca} placeholder="Cliente, apólice, seguradora, placa..." className="input pl-9" />
        </form>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(VISOES) as Visao[]).map((v) => (
            <Filtro key={v} href={url({ v })} ativo={visao === v}>{VISOES[v]}</Filtro>
          ))}
        </div>
      </div>
      {comMes && (
        <div className="card mb-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Link href={url({ mes: somarMeses(mes, -1) })} className="btn-ghost btn-sm" aria-label="Mês anterior"><ChevronLeft className="h-4 w-4" /></Link>
              <h2 className="min-w-[170px] text-center text-lg font-bold text-safi-navy">{nomeMes(mes)}</h2>
              <Link href={url({ mes: somarMeses(mes, 1) })} className="btn-ghost btn-sm" aria-label="Próximo mês"><ChevronRight className="h-4 w-4" /></Link>
            </div>
            <form className="flex items-center gap-2">
              <input type="hidden" name="v" value={visao} />
              {ramo && <input type="hidden" name="ramo" value={ramo} />}
              <input key={mes} type="month" name="mes" defaultValue={mes} className="input py-1.5" aria-label="Escolher mês" />
              <button className="btn-primary btn-sm">Ver</button>
            </form>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {Array.from({ length: 12 }, (_, i) => somarMeses(mesAtual, visao === "renovar" ? i - 1 : i - 11)).map((m) => (
              <Filtro key={m} href={url({ mes: m })} ativo={m === mes}>{NOMES_MES[Number(m.slice(5, 7)) - 1].slice(0, 3)}/{m.slice(2, 4)}</Filtro>
            ))}
          </div>
          <div className={`mt-4 grid grid-cols-2 gap-3 ${visao === "renovar" ? "sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-4"}`}>
            {(visao === "renovar"
              ? [
                  ["Vencem no mês", numero(seguros.length)],
                  ["Já renovados", numero(jaRenovados)],
                  ["Falta renovar", numero(seguros.length - jaRenovados)],
                  ["Prêmios a renovar", dinheiro(seguros.filter((s) => s.status !== "renovado").reduce((t, s) => t + Number(s.premio), 0))],
                  ["Comissão prevista", dinheiro(totalComissao), `se todos renovarem · ${dinheiro(comissaoFalta)} ainda a renovar`],
                ]
              : [
                  ["Seguros feitos", numero(seguros.length)],
                  ["Clientes", numero(clientesMes)],
                  ["Prêmios", dinheiro(totalPremio)],
                  ["Comissão", dinheiro(totalComissao)],
                ]
            ).map(([r, v, sub]) => (
              <div key={r} className={sub ? "col-span-2 rounded-xl bg-safi-navy p-3 text-white sm:col-span-1" : "rounded-xl bg-safi-gray p-3"}>
                <p className={`text-xs font-semibold uppercase tracking-wide ${sub ? "text-white/70" : "text-safi-muted"}`}>{r}</p>
                <p className={`mt-1 text-lg font-bold ${sub ? "text-safi-orange" : "text-safi-navy"}`}>{v}</p>
                {sub && <p className="mt-0.5 text-xs text-white/70">{sub}</p>}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-safi-muted">
            {visao === "renovar" ? "Seguros cuja vigência termina neste mês: são as renovações a fazer." : <>{numero(seguros.length - renovacoes)} novo(s) · {numero(renovacoes)} renovação(ões) · contados pela data de início da vigência</>}
          </p>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <Filtro href={url({ ramo: null })} ativo={!ramo}>Todos os ramos</Filtro>
        {RAMOS.map((r) => (
          <Filtro key={r} href={url({ ramo: r })} ativo={ramo === r}>{r}</Filtro>
        ))}
      </div>

      <div className="card overflow-x-auto">
        {seguros.length === 0 ? (
          <Vazio>{visao === "mes" ? `Nenhum seguro com início em ${nomeMes(mes)}.` : visao === "renovar" ? `Nenhum seguro vence em ${nomeMes(mes)}.` : "Nenhum seguro neste filtro."}</Vazio>
        ) : (
          <table className="w-full min-w-[860px]">
            <thead className="bg-safi-gray">
              <tr>
                <th className="th">Cliente</th>
                <th className="th">Seguro</th>
                <th className="th">Seguradora</th>
                {visao === "mes" && <th className="th">Início</th>}
                <th className="th">Vencimento</th>
                <th className="th text-right">Prêmio</th>
                <th className="th text-right">Comissão</th>
                {visao === "renovar" && <th className="th text-right">Renovação</th>}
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
                    <td className="td">
                      {s.parceiro ?? "—"}
                      {s.status === "ativo" && (
                        <span className="mt-1 block">
                          <SeloDocs proposta={s.tem_proposta} apolice={s.tem_apolice} />
                        </span>
                      )}
                    </td>
                    {visao === "mes" && (
                      <td className="td">
                        {data(s.inicio)}
                        <span className="mt-0.5 block text-xs text-safi-muted">{s.renovado_de ? "Renovação" : "Novo"}</span>
                      </td>
                    )}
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
                    {visao === "renovar" && (
                      <td className="td text-right">
                        {s.status === "renovado" ? (
                          <span className="chip bg-emerald-50 text-emerald-700">✓ Já renovado</span>
                        ) : (
                          <Link href={`/seguros/novo?renovar=${s.id}`} className="btn-primary btn-sm whitespace-nowrap">Renovar</Link>
                        )}
                      </td>
                    )}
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
