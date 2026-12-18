import Link from "next/link";
import { Lightbulb } from "lucide-react";
import { dinheiro, hojeISO, linkWhats, mesCurto, numero, somarMeses } from "@/lib/format";
import { carteiraPor, funilCotacoes, oportunidades, resumoMensal } from "@/lib/relatorios";
import { Filtro, Kpi, PageHeader, Vazio } from "@/components/ui";
import { GraficoBarras } from "@/components/GraficoBarras";
import { WhatsIcon } from "@/components/WhatsIcon";

export const metadata = { title: "Relatórios" };

const PERIODOS = [6, 12, 24] as const;

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const n = PERIODOS.includes(Number(p) as (typeof PERIODOS)[number]) ? Number(p) : 12;
  const hoje = hojeISO();
  const mesAtual = hoje.slice(0, 7);
  const de = somarMeses(mesAtual, -(n - 1));

  const [meses, porRamo, porSeguradora, oport, funil] = await Promise.all([
    resumoMensal(de, mesAtual),
    carteiraPor("ramo", hoje),
    carteiraPor("seguradora", hoje),
    oportunidades(hoje),
    funilCotacoes(`${de}-01`),
  ]);
  const t = meses.reduce(
    (a, m) => ({
      apolices: a.apolices + m.apolices,
      premios: a.premios + m.premios,
      comissao: a.comissao + m.comissao,
      caixa: a.caixa + m.caixa,
      cartas: a.cartas + m.cartas,
      comissaoConsorcio: a.comissaoConsorcio + m.comissaoConsorcio,
      caixaConsorcio: a.caixaConsorcio + m.caixaConsorcio,
    }),
    { apolices: 0, premios: 0, comissao: 0, caixa: 0, cartas: 0, comissaoConsorcio: 0, caixaConsorcio: 0 },
  );
  const maxPremio = Math.max(1, ...meses.map((m) => m.premios));
  const proximos = await resumoMensal(somarMeses(mesAtual, 1), somarMeses(mesAtual, 3));

  return (
    <>
      <PageHeader titulo="Relatórios" sub="Faturamento mês a mês, comissão que entra no caixa, carteira por ramo e seguradora, e quem ainda pode comprar mais.">
        {PERIODOS.map((x) => (
          <Filtro key={x} href={x === 12 ? "/relatorios" : `/relatorios?p=${x}`} ativo={n === x}>{x} meses</Filtro>
        ))}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi rotulo={`Prêmios (${n} meses)`} valor={dinheiro(t.premios)} detalhe={`${numero(t.apolices)} apólices`} />
        <Kpi rotulo="Comissão seguros" valor={dinheiro(t.comissao)} detalhe={`entrou no caixa: ${dinheiro(t.caixa)}`} destaque />
        <Kpi rotulo="Cartas de consórcio" valor={dinheiro(t.cartas)} />
        <Kpi rotulo="Comissão consórcios" valor={dinheiro(t.comissaoConsorcio)} detalhe="vendida no período (entra fracionada)" />
      </div>

      <section className="card mt-5">
        <div className="card-head"><h2 className="card-title">Comissão que entra no caixa por mês</h2></div>
        <GraficoBarras atual={mesAtual} dados={meses.map((m) => ({ mes: m.mes, valor: m.caixa + m.caixaConsorcio, detalhe: `gerada no mês: ${dinheiro(m.comissao + m.comissaoConsorcio)}` }))} />
        <p className="border-t border-safi-line px-5 py-3 text-xs text-safi-muted">
          Cartão de crédito e à vista: 100% da comissão no mês da venda. Boleto ou débito parcelado: a comissão entra em parcelas, mês a mês, conforme o cliente paga. Consórcio: 3,5% da carta, fracionado pelas parcelas da cota (imóvel: parcelas 1, 2, 4, 5, 6, 7 e 12 com 0,5%; veículo: parcelas 1, 3 e 5 com 1% e 10 com 0,5%).
          {" "}Previsão dos próximos meses (parcelas já vendidas):{" "}
          {proximos.map((m) => (
            <strong key={m.mes} className="mr-2 text-safi-navy">{mesCurto(m.mes)} {dinheiro(m.caixa + m.caixaConsorcio)}</strong>
          ))}
        </p>
      </section>

      <section className="card mt-5 overflow-x-auto">
        <div className="card-head"><h2 className="card-title">Mês a mês</h2></div>
        <table className="w-full min-w-[900px]">
          <thead className="bg-safi-gray">
            <tr>
              <th className="th">Mês</th>
              <th className="th"><span className="sr-only">barra</span></th>
              <th className="th text-right">Apólices</th>
              <th className="th text-right">Prêmios</th>
              <th className="th text-right">Comissão gerada</th>
              <th className="th text-right">Entrou no caixa</th>
              <th className="th text-right">Consórcios</th>
              <th className="th text-right">Com. consórcio (caixa)</th>
              <th className="th text-right">Total no caixa</th>
            </tr>
          </thead>
          <tbody>
            {[...meses].reverse().map((m) => (
              <tr key={m.mes} className="tr">
                <td className="td font-semibold"><Link href={`/seguros?v=mes&mes=${m.mes}`} className="hover:text-safi-orangeDark hover:underline">{mesCurto(m.mes)}</Link></td>
                <td className="td w-40">
                  <div className="h-2 rounded-full bg-safi-gray">
                    <div className={m.mes === mesAtual ? "h-2 rounded-full bg-safi-orange" : "h-2 rounded-full bg-safi-navy"} style={{ width: `${(m.premios / maxPremio) * 100}%` }} />
                  </div>
                </td>
                <td className="td text-right">{m.apolices}</td>
                <td className="td text-right">{dinheiro(m.premios)}</td>
                <td className="td text-right">{dinheiro(m.comissao)}</td>
                <td className="td text-right">{dinheiro(m.caixa)}</td>
                <td className="td text-right">{dinheiro(m.cartas)}</td>
                <td className="td text-right">{dinheiro(m.caixaConsorcio)}</td>
                <td className="td text-right font-semibold">{dinheiro(m.caixa + m.caixaConsorcio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Carteira titulo="Carteira ativa por ramo" linhas={porRamo} />
        <Carteira titulo="Carteira ativa por seguradora" linhas={porSeguradora} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card">
          <div className="card-head">
            <h2 className="card-title"><Lightbulb className="h-4 w-4 text-safi-orange" /> Quem pode comprar mais</h2>
          </div>
          <p className="px-5 pt-3 text-xs text-safi-muted">Clientes com seguro em um só ramo e sem consórcio. Boa hora para oferecer residencial, vida ou consórcio.</p>
          {oport.length === 0 ? (
            <Vazio>Sem sugestões por enquanto.</Vazio>
          ) : (
            <ul className="mt-2">
              {oport.map((o) => {
                const w = linkWhats(o.telefone);
                return (
                  <li key={o.id} className="flex items-center gap-3 border-t border-safi-line px-5 py-2.5">
                    <Link href={`/clientes/${o.id}`} className="min-w-0 flex-1 truncate font-semibold hover:text-safi-orangeDark">{o.nome}</Link>
                    <span className="chip">{o.ramos.join(", ")}</span>
                    {w && <a href={w} target="_blank" rel="noopener noreferrer" className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50" aria-label="WhatsApp"><WhatsIcon className="h-4 w-4" /></a>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card overflow-x-auto">
          <div className="card-head"><h2 className="card-title">Cotações por origem ({n} meses)</h2></div>
          {funil.length === 0 ? (
            <Vazio>Sem cotações no período.</Vazio>
          ) : (
            <table className="w-full">
              <thead className="bg-safi-gray">
                <tr>
                  <th className="th">Origem</th>
                  <th className="th text-right">Total</th>
                  <th className="th text-right">Fechadas</th>
                  <th className="th text-right">Perdidas</th>
                  <th className="th text-right">Conversão</th>
                </tr>
              </thead>
              <tbody>
                {funil.map((f) => {
                  const enc = f.fechadas + f.perdidas;
                  return (
                    <tr key={f.origem} className="tr">
                      <td className="td font-semibold">{f.origem}</td>
                      <td className="td text-right">{f.total}</td>
                      <td className="td text-right text-emerald-700">{f.fechadas}</td>
                      <td className="td text-right text-red-700">{f.perdidas}</td>
                      <td className="td text-right">{enc ? `${Math.round((f.fechadas / enc) * 100)}%` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

function Carteira({ titulo, linhas }: { titulo: string; linhas: { nome: string; qtd: number; premios: string; comissao: string }[] }) {
  const total = linhas.reduce((t, l) => t + Number(l.premios), 0) || 1;
  return (
    <section className="card overflow-x-auto">
      <div className="card-head"><h2 className="card-title">{titulo}</h2></div>
      {linhas.length === 0 ? (
        <Vazio>Sem seguros ativos.</Vazio>
      ) : (
        <table className="w-full">
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome} className="tr first:border-t-0">
                <td className="td">
                  <span className="font-medium">{l.nome}</span>
                  <div className="mt-1.5 h-1.5 rounded-full bg-safi-gray">
                    <div className="h-1.5 rounded-full bg-safi-orange" style={{ width: `${(Number(l.premios) / total) * 100}%` }} />
                  </div>
                </td>
                <td className="td text-right text-safi-muted">{l.qtd}</td>
                <td className="td text-right">
                  {dinheiro(l.premios)}
                  <span className="block text-xs text-safi-muted">com. {dinheiro(l.comissao)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
