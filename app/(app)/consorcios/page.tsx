import Link from "next/link";
import { Plus } from "lucide-react";
import { q } from "@/lib/db";
import { data, dinheiro, numero } from "@/lib/format";
import { Filtro, PageHeader, Vazio } from "@/components/ui";
import { ImportarContrato } from "@/components/ImportarContrato";

export const metadata = { title: "Consórcios" };

const VISOES = { ativos: "Ativos", contemplados: "Contemplados", todos: "Todos" } as const;
type Visao = keyof typeof VISOES;

export default async function Consorcios({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams;
  const visao: Visao = (v as Visao) in VISOES ? (v as Visao) : "ativos";
  const where = visao === "ativos" ? "WHERE k.status = 'ativo'" : visao === "contemplados" ? "WHERE k.status = 'contemplado'" : "";
  const lista = await q<{
    id: number; cliente_id: number; cliente: string; tipo: string; parceiro: string | null; grupo: string | null; cota: string | null;
    valor_carta: string; parcela: string | null; prazo_meses: number | null; comissao_pct: string; adesao: string; status: string;
  }>(
    `SELECT k.id, k.cliente_id, c.nome AS cliente, k.tipo, p.nome AS parceiro, k.grupo, k.cota, k.valor_carta::text AS valor_carta,
            k.parcela::text AS parcela, k.prazo_meses, k.comissao_pct::text AS comissao_pct, k.adesao::text AS adesao, k.status
       FROM consorcios k JOIN clientes c ON c.id = k.cliente_id LEFT JOIN parceiros p ON p.id = k.parceiro_id
       ${where} ORDER BY k.adesao DESC`,
  );
  const totalCartas = lista.reduce((t, k) => t + Number(k.valor_carta), 0);

  return (
    <>
      <PageHeader titulo="Consórcios" sub={`${numero(lista.length)} cota(s) · ${dinheiro(totalCartas)} em cartas`}>
        <Link href="/consorcios/novo" className="btn-primary"><Plus className="h-4 w-4" /> Novo consórcio</Link>
      </PageHeader>
      <ImportarContrato />
      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(VISOES) as Visao[]).map((x) => (
          <Filtro key={x} href={x === "ativos" ? "/consorcios" : `/consorcios?v=${x}`} ativo={visao === x}>{VISOES[x]}</Filtro>
        ))}
      </div>
      <div className="card overflow-x-auto">
        {lista.length === 0 ? (
          <Vazio acao={<Link href="/consorcios/novo" className="btn-primary">Cadastrar consórcio</Link>}>Nenhum consórcio nesse filtro.</Vazio>
        ) : (
          <table className="w-full min-w-[820px]">
            <thead className="bg-safi-gray">
              <tr>
                <th className="th">Cliente</th>
                <th className="th">Tipo / Administradora</th>
                <th className="th">Grupo / Cota</th>
                <th className="th">Adesão</th>
                <th className="th text-right">Carta</th>
                <th className="th text-right">Comissão</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((k) => (
                <tr key={k.id} className="tr">
                  <td className="td"><Link href={`/clientes/${k.cliente_id}`} className="font-semibold hover:text-safi-orangeDark">{k.cliente}</Link></td>
                  <td className="td">
                    <Link href={`/consorcios/${k.id}`} className="hover:text-safi-orangeDark">
                      {k.tipo}
                      <span className="block text-xs text-safi-muted">{k.parceiro ?? "—"}</span>
                    </Link>
                  </td>
                  <td className="td text-safi-muted">{k.grupo ?? "—"} / {k.cota ?? "—"}</td>
                  <td className="td">
                    {data(k.adesao)}
                    {k.status !== "ativo" && <span className="block text-xs capitalize text-safi-muted">{k.status}</span>}
                  </td>
                  <td className="td text-right font-semibold">
                    {dinheiro(k.valor_carta)}
                    {k.parcela && <span className="block text-xs font-normal text-safi-muted">{k.prazo_meses ? `${k.prazo_meses}x ` : ""}{dinheiro(k.parcela)}</span>}
                  </td>
                  <td className="td text-right">
                    <span className="mr-2 text-xs text-safi-muted">{numero(k.comissao_pct)}%</span>
                    {dinheiro((Number(k.valor_carta) * Number(k.comissao_pct)) / 100)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
