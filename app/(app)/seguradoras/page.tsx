import { q } from "@/lib/db";
import { dinheiro, hojeISO, numero } from "@/lib/format";
import { Campo, PageHeader } from "@/components/ui";
import { FormAcao } from "@/components/FormAcao";
import { SubmitButton } from "@/components/SubmitButton";
import { removerParceiro, salvarParceiro } from "./actions";
import { RAMOS } from "@/lib/regras";

const lista = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" && v.length > 2 ? v.slice(1, -1).split(",").map((x) => x.replace(/^"|"$/g, "")) : []);

function EscolherRamos({ marcados }: { marcados: string[] }) {
  return (
    <details className="relative">
      <summary className="cursor-pointer whitespace-nowrap rounded-lg border border-safi-line px-2.5 py-1.5 text-xs">
        {marcados.length ? marcados.join(", ") : "Todos (menos Saúde)"}
      </summary>
      <div className="mt-2 grid w-56 gap-1 rounded-xl border border-safi-line bg-white p-3">
        {RAMOS.map((r) => (
          <label key={r} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="ramos" value={r} defaultChecked={marcados.includes(r)} className="h-4 w-4 accent-safi-orange" /> {r}
          </label>
        ))}
        <p className="mt-1 text-[11px] text-safi-muted">Nada marcado = aparece em todos os ramos, menos Saúde.</p>
      </div>
    </details>
  );
}

export const metadata = { title: "Seguradoras" };

export default async function Seguradoras() {
  const hoje = hojeISO();
  const parceiros = await q<{ id: number; nome: string; tipo: string; comissao_padrao: string | null; contato: string | null; ramos: unknown; ativos: number; premios: string; usos: number }>(
    `SELECT p.id, p.nome, p.tipo, p.comissao_padrao::text AS comissao_padrao, p.contato, p.ramos,
            (SELECT count(*)::int FROM seguros s WHERE s.parceiro_id = p.id AND s.status = 'ativo' AND s.fim >= $1)
              + (SELECT count(*)::int FROM consorcios k WHERE k.parceiro_id = p.id AND k.status = 'ativo') AS ativos,
            COALESCE((SELECT sum(premio) FROM seguros s WHERE s.parceiro_id = p.id AND s.status = 'ativo' AND s.fim >= $1), 0)::text AS premios,
            (SELECT count(*)::int FROM seguros s WHERE s.parceiro_id = p.id) + (SELECT count(*)::int FROM consorcios k WHERE k.parceiro_id = p.id) AS usos
       FROM parceiros p ORDER BY lower(p.nome)`,
    [hoje],
  );
  return (
    <>
      <PageHeader titulo="Seguradoras e administradoras" sub="Com quem a SAFI trabalha. A comissão padrão vira sugestão no cadastro do seguro." />

      <details className="card mb-5">
        <summary className="cursor-pointer px-5 py-4 text-sm font-semibold">+ Nova parceira</summary>
        <FormAcao acao={salvarParceiro} className="border-t border-safi-line p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_200px_140px_1fr_auto_auto] sm:items-end">
            <Campo rotulo="Nome"><input name="nome" required className="input" /></Campo>
            <Campo rotulo="Tipo">
              <select name="tipo" className="input">
                <option value="seguradora">Seguradora</option>
                <option value="administradora">Administradora de consórcio</option>
              </select>
            </Campo>
            <Campo rotulo="Comissão %"><input name="comissao_padrao" inputMode="decimal" className="input" /></Campo>
            <Campo rotulo="Contato (gerente, telefone)"><input name="contato" className="input" /></Campo>
            <Campo rotulo="Ramos"><EscolherRamos marcados={[]} /></Campo>
            <SubmitButton>Adicionar</SubmitButton>
          </div>
        </FormAcao>
      </details>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[980px]">
          <thead className="bg-safi-gray">
            <tr>
              <th className="th">Nome</th>
              <th className="th">Tipo</th>
              <th className="th">Comissão padrão</th>
              <th className="th">Contato</th>
              <th className="th text-right">Ativos</th>
              <th className="th text-right">Prêmios ativos</th>
              <th className="th"></th>
            </tr>
          </thead>
          <tbody>
            {parceiros.map((p) => (
              <tr key={p.id} className="tr">
                <td className="td font-semibold">{p.nome}</td>
                <td className="td text-safi-muted">{p.tipo === "administradora" ? "Administradora de consórcio" : "Seguradora"}</td>
                <td className="td" colSpan={2}>
                  <FormAcao acao={salvarParceiro} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="nome" value={p.nome} />
                    <input type="hidden" name="tipo" value={p.tipo} />
                    <input name="comissao_padrao" inputMode="decimal" defaultValue={p.comissao_padrao ? numero(p.comissao_padrao) : ""} placeholder="%" className="input w-20 py-1.5" aria-label="Comissão padrão" />
                    <input name="contato" defaultValue={p.contato ?? ""} placeholder="—" className="input py-1.5" aria-label="Contato" />
                    {p.tipo === "seguradora" && <EscolherRamos marcados={lista(p.ramos)} />}
                    <SubmitButton className="btn-ghost btn-sm" pendente="...">Salvar</SubmitButton>
                  </FormAcao>
                </td>
                <td className="td text-right">{p.ativos}</td>
                <td className="td text-right">{dinheiro(p.premios)}</td>
                <td className="td text-right">
                  {p.usos === 0 ? (
                    <form action={removerParceiro}>
                      <input type="hidden" name="id" value={p.id} />
                      <button className="btn-ghost btn-sm">remover</button>
                    </form>
                  ) : (
                    <span className="text-xs text-slate-400" title="Tem seguros ou consórcios vinculados">em uso</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
