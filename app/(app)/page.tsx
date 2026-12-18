import Link from "next/link";
import { ArrowRight, Bell, Cake, FileText } from "lucide-react";
import { q } from "@/lib/db";
import { data, dinheiro, diaMes, diasAteAniversario, diasEntre, hojeISO, numero, somarDias, somarMeses } from "@/lib/format";
import { resumoMensal } from "@/lib/relatorios";
import { buscarAlertas } from "@/lib/alertas";
import { Kpi, Vazio } from "@/components/ui";
import { GraficoBarras } from "@/components/GraficoBarras";

export const metadata = { title: "Início" };

export default async function Inicio() {
  const hoje = hojeISO();
  const mesAtual = hoje.slice(0, 7);
  const [contagens, meses, nascimentos, vencendo, alertas] = await Promise.all([
    q<{ clientes: number; seguros: number; consorcios: number; cotacoes: number }>(
      `SELECT (SELECT count(*)::int FROM clientes) AS clientes,
              (SELECT count(*)::int FROM seguros WHERE status = 'ativo' AND fim >= $1) AS seguros,
              (SELECT count(*)::int FROM consorcios WHERE status = 'ativo') AS consorcios,
              (SELECT count(*)::int FROM cotacoes WHERE status IN ('nova','proposta','followup')) AS cotacoes`,
      [hoje],
    ),
    resumoMensal(somarMeses(mesAtual, -5), mesAtual),
    q<{ id: number; nome: string; nascimento: string }>("SELECT id, nome, nascimento::text AS nascimento FROM clientes WHERE nascimento IS NOT NULL"),
    q<{ id: number; cliente_id: number; nome: string; ramo: string; parceiro: string | null; fim: string }>(
      `SELECT s.id, s.cliente_id, c.nome, s.ramo, p.nome AS parceiro, s.fim::text AS fim
         FROM seguros s JOIN clientes c ON c.id = s.cliente_id LEFT JOIN parceiros p ON p.id = s.parceiro_id
        WHERE s.status = 'ativo' AND s.fim BETWEEN $1 AND $2 ORDER BY s.fim LIMIT 6`,
      [hoje, somarDias(hoje, 30)],
    ),
    buscarAlertas(),
  ]);
  const k = contagens[0];
  const m = meses[meses.length - 1];
  const aniversarios = nascimentos
    .map((c) => ({ ...c, dias: diasAteAniversario(c.nascimento, hoje) }))
    .filter((c) => c.dias <= 7)
    .sort((a, b) => a.dias - b.dias);
  const praHoje = alertas.filter((a) => a.tipo === "tarefa" || a.tipo === "followup");
  const dataLonga = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date());

  return (
    <>
      <div className="mb-6">
        <h1 className="font-display text-[32px] font-extrabold leading-tight">Início</h1>
        <p className="mt-1 text-sm text-safi-muted">{dataLonga.charAt(0).toUpperCase() + dataLonga.slice(1)}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        <Kpi rotulo="Clientes" valor={numero(k.clientes)} href="/clientes" />
        <Kpi rotulo="Seguros ativos" valor={numero(k.seguros)} href="/seguros" />
        <Kpi rotulo="Consórcios" valor={numero(k.consorcios)} href="/consorcios" />
        <Kpi rotulo="Vendido no mês" valor={dinheiro(m.premios)} detalhe={`${m.apolices} apólice(s)`} destaque href="/relatorios" />
        <Kpi rotulo="Comissão a receber no mês" valor={dinheiro(m.caixa + m.caixaConsorcio)} detalhe="seguros + parcelas de consórcio · marcar o que caiu" href="/fechamento" />
        <Kpi rotulo="Cotações abertas" valor={numero(k.cotacoes)} href="/cotacoes" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3 [&>*]:min-w-0">
        <section className="card">
          <div className="card-head">
            <h2 className="card-title"><Cake className="h-4 w-4 text-safi-orange" /> Aniversários da semana</h2>
            <Link href="/lembretes" className="flex items-center gap-1 text-xs text-safi-muted hover:text-safi-navy">ver todos <ArrowRight className="h-3 w-3" /></Link>
          </div>
          {aniversarios.length === 0 ? (
            <p className="px-5 py-4 text-sm text-safi-muted">Ninguém faz aniversário nos próximos 7 dias.</p>
          ) : (
            <ul>
              {aniversarios.map((a) => (
                <li key={a.id} className="border-t border-safi-line first:border-t-0">
                  <Link href={`/clientes/${a.id}`} className="flex items-center justify-between px-5 py-3 hover:bg-safi-gray/60">
                    <span className="font-semibold">{a.nome}</span>
                    <span className="text-xs text-safi-muted">{a.dias === 0 ? "hoje 🎉" : diaMes(a.nascimento)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title"><FileText className="h-4 w-4 text-safi-orange" /> Vencem em 30 dias</h2>
            <Link href="/seguros?v=vencem" className="flex items-center gap-1 text-xs text-safi-muted hover:text-safi-navy">ver todos <ArrowRight className="h-3 w-3" /></Link>
          </div>
          {vencendo.length === 0 ? (
            <p className="px-5 py-4 text-sm text-safi-muted">Nenhuma renovação nos próximos 30 dias.</p>
          ) : (
            <ul>
              {vencendo.map((v) => (
                <li key={v.id} className="border-t border-safi-line first:border-t-0">
                  <Link href={`/clientes/${v.cliente_id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-safi-gray/60">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{v.nome}</span>
                      <span className="block truncate text-xs text-safi-muted">{v.ramo} · {v.parceiro ?? "—"} · vence {data(v.fim)}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-safi-muted">{diasEntre(hoje, v.fim)}d</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title"><Bell className="h-4 w-4 text-safi-orange" /> Pra hoje</h2>
            <Link href="/lembretes" className="flex items-center gap-1 text-xs text-safi-muted hover:text-safi-navy">lembretes <ArrowRight className="h-3 w-3" /></Link>
          </div>
          {praHoje.length === 0 ? (
            <p className="px-5 py-4 text-sm text-safi-muted">Nada pendente. Bom sinal.</p>
          ) : (
            <ul>
              {praHoje.slice(0, 6).map((a, i) => (
                <li key={i} className="border-t border-safi-line first:border-t-0">
                  <Link href={a.href} className="block px-5 py-3 hover:bg-safi-gray/60">
                    <span className="block truncate font-semibold">{a.titulo}</span>
                    <span className={a.urgente ? "text-xs text-red-700" : "text-xs text-safi-muted"}>{a.detalhe}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card mt-5">
        <div className="card-head">
          <h2 className="card-title">Prêmios emitidos por mês</h2>
          <Link href="/relatorios" className="flex items-center gap-1 text-xs text-safi-muted hover:text-safi-navy">relatório completo <ArrowRight className="h-3 w-3" /></Link>
        </div>
        {meses.every((x) => x.premios === 0) ? (
          <Vazio>Os gráficos aparecem assim que houver seguros cadastrados.</Vazio>
        ) : (
          <GraficoBarras
            atual={mesAtual}
            dados={meses.map((x) => ({ mes: x.mes, valor: x.premios, detalhe: `${x.apolices} apólices · comissão ${dinheiro(x.comissao)}` }))}
          />
        )}
        <div className="flex flex-wrap gap-x-8 gap-y-2 border-t border-safi-line px-5 py-4 text-sm text-safi-muted">
          <span>Mês atual: <strong className="text-safi-navy">{dinheiro(m.premios)}</strong> em prêmios</span>
          <span>Comissão gerada: <strong className="text-safi-navy">{dinheiro(m.comissao)}</strong></span>
          <span>Comissão que entra no mês: <strong className="text-safi-navy">{dinheiro(m.caixa)}</strong></span>
          <span>Consórcios vendidos: <strong className="text-safi-navy">{dinheiro(m.cartas)}</strong></span>
        </div>
      </section>
    </>
  );
}
