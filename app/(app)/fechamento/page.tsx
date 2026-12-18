import Link from "next/link";
import clsx from "clsx";
import { Check, ChevronLeft, ChevronRight, CheckCheck, Undo2 } from "lucide-react";
import { data, dinheiro, hojeISO, mesCurto, numero, somarMeses } from "@/lib/format";
import { itensPeriodo, resumir, type ItemFechamento } from "@/lib/fechamento";
import { mesesEntre } from "@/lib/relatorios";
import { Kpi, PageHeader, Vazio } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { desmarcarRecebido, marcarRecebido, marcarTodos } from "./actions";

export const metadata = { title: "Fechamento mensal" };

const NOMES_MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const nomeMes = (ym: string) => `${NOMES_MES[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const fmtValor = (v: number) => v.toFixed(2).replace(".", ",");

export default async function Fechamento({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const sp = await searchParams;
  const hoje = hojeISO();
  const mesAtual = hoje.slice(0, 7);
  const mes = sp.mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) ? sp.mes : mesAtual;

  // visão geral: 11 meses antes até 3 depois do mês escolhido
  const de = somarMeses(mes < mesAtual ? mes : mesAtual, -11);
  const ate = somarMeses(mes > mesAtual ? mes : mesAtual, 3);
  const meses = mesesEntre(de, ate);
  const todos = await itensPeriodo(de, ate);
  const resumo = resumir(todos, meses);
  const doMes = todos.filter((i) => i.mes === mes);
  const r = resumo.find((x) => x.mes === mes)!;
  const pendentes = doMes.filter((i) => !i.recebido);
  const caidos = doMes.filter((i) => i.recebido);
  const falta = Math.max(0, Math.round((r.previsto - caidos.reduce((t, i) => t + i.previsto, 0)) * 100) / 100);
  const pct = r.itens ? Math.round((caidos.length / r.itens) * 100) : 0;
  const atrasados = resumo.filter((x) => x.mes < mesAtual && x.pendentes > 0);

  return (
    <>
      <PageHeader titulo="Fechamento mensal" sub="Checklist das comissões de cada mês: marque o que já caiu na conta.">
        <Link href={`/seguros?v=mes${mes !== mesAtual ? `&mes=${mes}` : ""}`} className="btn-ghost">Vendidos em {mesCurto(mes)}</Link>
      </PageHeader>

      <div className="card mb-4 p-4">
        <div className="flex items-center gap-2">
          <Link href={`/fechamento?mes=${somarMeses(mes, -1)}`} className="btn-ghost btn-sm" aria-label="Mês anterior"><ChevronLeft className="h-4 w-4" /></Link>
          <h2 className="min-w-[170px] text-center text-lg font-bold text-safi-navy">{nomeMes(mes)}</h2>
          <Link href={`/fechamento?mes=${somarMeses(mes, 1)}`} className="btn-ghost btn-sm" aria-label="Próximo mês"><ChevronRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {resumo.map((x) => {
            const ok = x.itens > 0 && x.pendentes === 0;
            const atraso = x.mes < mesAtual && x.pendentes > 0;
            return (
              <Link
                key={x.mes}
                href={`/fechamento?mes=${x.mes}`}
                className={clsx(
                  "btn btn-sm border",
                  x.mes === mes ? "border-safi-navy bg-safi-navy text-white" : "border-safi-line bg-white hover:bg-safi-gray",
                )}
                title={x.itens ? `${x.itens - x.pendentes}/${x.itens} caíram` : "Sem comissões"}
              >
                {mesCurto(x.mes)}
                {ok && <Check className={clsx("h-3.5 w-3.5", x.mes === mes ? "text-white" : "text-emerald-600")} />}
                {atraso && <span className={clsx("h-2 w-2 rounded-full", x.mes === mes ? "bg-amber-300" : "bg-amber-500")} />}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo="Previsto no mês" valor={dinheiro(r.previsto)} detalhe={`${numero(r.itens)} comissão(ões)`} />
        <Kpi rotulo="Já caiu" valor={dinheiro(r.recebido)} detalhe={`${numero(caidos.length)} marcada(s)`} destaque />
        <Kpi rotulo="Falta cair" valor={dinheiro(falta)} detalhe={`${numero(pendentes.length)} pendente(s)`} />
        <div className="card p-5">
          <p className="kpi-label">Progresso</p>
          <p className="kpi-value">{pct}%</p>
          <div className="mt-3 h-2 rounded-full bg-safi-gray">
            <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      {atrasados.length > 0 && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Meses anteriores com comissão ainda não marcada:{" "}
          {atrasados.map((x, i) => (
            <span key={x.mes}>
              {i > 0 && ", "}
              <Link href={`/fechamento?mes=${x.mes}`} className="font-semibold underline">{mesCurto(x.mes)} ({x.pendentes})</Link>
            </span>
          ))}
        </p>
      )}

      <div className="card mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-safi-line px-5 py-4">
          <h2 className="font-bold">Falta cair ({pendentes.length})</h2>
          {pendentes.length > 1 && (
            <form action={marcarTodos}>
              <input type="hidden" name="mes" value={mes} />
              <SubmitButton className="btn-ghost btn-sm" pendente="Marcando...">
                <CheckCheck className="h-4 w-4" /> Marcar todas como caiu
              </SubmitButton>
            </form>
          )}
        </div>
        {pendentes.length === 0 ? (
          <Vazio>{r.itens ? "Tudo certo: todas as comissões deste mês já caíram. ✅" : "Nenhuma comissão prevista para este mês."}</Vazio>
        ) : (
          <ul>
            {pendentes.map((i) => (
              <LinhaPendente key={`${i.recTipo}-${i.refId}`} i={i} hoje={hoje} />
            ))}
          </ul>
        )}
      </div>

      {caidos.length > 0 && (
        <div className="card mb-6">
          <h2 className="border-b border-safi-line px-5 py-4 font-bold">Já caiu ({caidos.length})</h2>
          <ul>
            {caidos.map((i) => (
              <li key={`${i.recTipo}-${i.refId}`} className="flex items-center gap-3 border-t border-safi-line px-5 py-3 first:border-t-0">
                <form action={desmarcarRecebido} className="shrink-0">
                  <Chave i={i} />
                  <button
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-white hover:bg-emerald-600"
                    title="Desmarcar (não caiu)"
                    aria-label={`Desmarcar ${i.cliente}`}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </form>
                <Descricao i={i} />
                <div className="shrink-0 text-right text-sm sm:w-48">
                  <p className="font-semibold text-emerald-700">{dinheiro(i.recebido!.valor)}</p>
                  <p className="text-xs text-safi-muted">
                    caiu em {data(i.recebido!.em)}
                    {Math.abs(i.recebido!.valor - i.previsto) >= 0.01 && <> · previsto {dinheiro(i.previsto)}</>}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card overflow-x-auto">
        <h2 className="border-b border-safi-line px-5 py-4 font-bold">Visão dos meses</h2>
        <table className="w-full min-w-[560px]">
          <thead className="bg-safi-gray">
            <tr>
              <th className="th">Mês</th>
              <th className="th text-right">Previsto</th>
              <th className="th text-right">Caiu</th>
              <th className="th text-right">Pendentes</th>
              <th className="th w-40">Progresso</th>
            </tr>
          </thead>
          <tbody>
            {[...resumo].reverse().map((x) => {
              const p = x.itens ? Math.round(((x.itens - x.pendentes) / x.itens) * 100) : 0;
              return (
                <tr key={x.mes} className={clsx("tr", x.mes === mes && "bg-safi-orangeLight")}>
                  <td className="td font-semibold">
                    <Link href={`/fechamento?mes=${x.mes}`} className="hover:text-safi-orangeDark hover:underline">{mesCurto(x.mes)}</Link>
                    {x.mes === mesAtual && <span className="ml-2 text-xs text-safi-muted">mês atual</span>}
                  </td>
                  <td className="td text-right">{dinheiro(x.previsto)}</td>
                  <td className={clsx("td text-right", x.recebido ? "font-semibold text-emerald-700" : "text-safi-muted")}>{dinheiro(x.recebido)}</td>
                  <td className={clsx("td text-right", x.pendentes && x.mes < mesAtual ? "font-semibold text-amber-700" : "text-safi-muted")}>
                    {x.pendentes || "—"}
                  </td>
                  <td className="td">
                    {x.itens > 0 ? (
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 rounded-full bg-safi-gray">
                          <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${p}%` }} />
                        </div>
                        <span className="w-9 text-right text-xs text-safi-muted">{p}%</span>
                      </div>
                    ) : (
                      <span className="text-xs text-safi-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Chave({ i }: { i: ItemFechamento }) {
  return (
    <>
      <input type="hidden" name="tipo" value={i.recTipo} />
      <input type="hidden" name="ref_id" value={i.refId} />
      <input type="hidden" name="mes" value={i.mes} />
      <input type="hidden" name="previsto" value={i.previsto} />
    </>
  );
}

function Descricao({ i }: { i: ItemFechamento }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Link href={`/clientes/${i.clienteId}`} className="font-semibold hover:text-safi-orangeDark">{i.cliente}</Link>
        <span
          className={clsx(
            "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide",
            i.parceiro ? "bg-safi-navy text-white" : "border border-dashed border-safi-line text-safi-muted",
          )}
        >
          {i.parceiro ?? (i.tipo === "seguro" ? "Seguradora não informada" : "Administradora não informada")}
        </span>
      </div>
      <p className="mt-0.5 truncate text-sm text-safi-muted">
        <Link href={i.tipo === "seguro" ? `/seguros/${i.refId}` : `/consorcios/${i.refId}`} className="hover:underline">
          {[i.produto, i.detalhe].filter(Boolean).join(" · ")}
        </Link>
        <span className="ml-2 chip bg-safi-gray">{i.como}</span>
      </p>
    </div>
  );
}

function LinhaPendente({ i, hoje }: { i: ItemFechamento; hoje: string }) {
  return (
    <li className="border-t border-safi-line first:border-t-0">
      <form action={marcarRecebido} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:gap-3">
        <Chave i={i} />
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-safi-line bg-white text-transparent hover:border-emerald-500 hover:text-emerald-500"
            title="Marcar como caiu"
            aria-label={`Marcar ${i.cliente} como caiu`}
          >
            <Check className="h-4 w-4" />
          </button>
          <Descricao i={i} />
        </div>
        <div className="flex items-center gap-2 sm:w-auto">
          <label className="text-xs text-safi-muted">
            Valor
            <input name="valor" inputMode="decimal" defaultValue={fmtValor(i.previsto)} className="input ml-1 inline-block w-28 py-1 text-right" aria-label="Valor que caiu" />
          </label>
          <input type="date" name="recebido_em" defaultValue={hoje} className="input w-36 py-1" aria-label="Data em que caiu" />
          <SubmitButton className="btn-primary btn-sm" pendente="...">Caiu</SubmitButton>
        </div>
      </form>
    </li>
  );
}
