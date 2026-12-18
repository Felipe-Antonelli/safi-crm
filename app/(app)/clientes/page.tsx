import Link from "next/link";
import { LinhaLink } from "@/components/LinhaLink";
import { Plus, Search } from "lucide-react";
import { q } from "@/lib/db";
import { data, soDigitos } from "@/lib/format";
import { PageHeader, Vazio } from "@/components/ui";

export const metadata = { title: "Clientes" };

type Linha = {
  id: number;
  nome: string;
  cpf_cnpj: string | null;
  telefone: string | null;
  nascimento: string | null;
  ramos: string[] | null;
  consorcios: number;
  docs_pendentes: number;
};

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q: busca = "" } = await searchParams;
  const termo = busca.trim();
  const digitos = soDigitos(termo);
  const filtro = termo
    ? `WHERE c.nome ILIKE $1 OR c.email ILIKE $1 OR c.cidade ILIKE $1
        OR ($2 <> '' AND (regexp_replace(coalesce(c.cpf_cnpj,''), '\\D', '', 'g') LIKE $2 OR regexp_replace(coalesce(c.telefone,''), '\\D', '', 'g') LIKE $2))
        OR EXISTS (SELECT 1 FROM seguros s WHERE s.cliente_id = c.id AND (s.placa ILIKE $1 OR s.descricao ILIKE $1 OR s.apolice ILIKE $1))`
    : "";
  const params = termo ? [`%${termo}%`, digitos ? `%${digitos}%` : ""] : [];

  const [{ total }] = await q<{ total: number }>("SELECT count(*)::int AS total FROM clientes");
  const clientes = await q<Linha>(
    `SELECT c.id, c.nome, c.cpf_cnpj, c.telefone, c.nascimento::text AS nascimento,
            (SELECT array_agg(DISTINCT s.ramo) FROM seguros s WHERE s.cliente_id = c.id AND s.status = 'ativo') AS ramos,
            (SELECT count(*)::int FROM consorcios k WHERE k.cliente_id = c.id AND k.status <> 'cancelado') AS consorcios,
            (SELECT count(*)::int FROM seguros s WHERE s.cliente_id = c.id AND s.status = 'ativo' AND s.fim >= CURRENT_DATE AND NOT (
               EXISTS (SELECT 1 FROM documentos d WHERE d.seguro_id = s.id AND d.tipo = 'proposta') AND
               EXISTS (SELECT 1 FROM documentos d WHERE d.seguro_id = s.id AND d.tipo = 'apolice'))) AS docs_pendentes
       FROM clientes c ${filtro}
      ORDER BY lower(c.nome) LIMIT 500`,
    params,
  );

  return (
    <>
      <PageHeader titulo="Clientes" sub={`${total} cadastrado(s)`}>
        <Link href="/clientes/novo" className="btn-primary">
          <Plus className="h-4 w-4" /> Novo cliente
        </Link>
      </PageHeader>

      <form className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input name="q" defaultValue={busca} placeholder="Nome, CPF, telefone, placa..." className="input pl-9" />
      </form>

      <div className="card overflow-x-auto">
        {clientes.length === 0 ? (
          <Vazio acao={!termo && <Link href="/clientes/novo" className="btn-primary">Cadastrar cliente</Link>}>
            {termo ? `Nenhum cliente encontrado para "${termo}".` : "Nenhum cliente cadastrado ainda."}
          </Vazio>
        ) : (
          <table className="w-full min-w-[720px]">
            <thead className="bg-safi-gray">
              <tr>
                <th className="th">Nome</th>
                <th className="th">CPF / CNPJ</th>
                <th className="th">Contato</th>
                <th className="th">Nascimento</th>
                <th className="th">Tem conosco</th>
              </tr>
            </thead>
            <tbody>
              {clientes.map((c) => (
                <LinhaLink key={c.id} href={`/clientes/${c.id}`} className="tr">
                  <td className="td">
                    <Link href={`/clientes/${c.id}`} className="font-semibold hover:text-safi-orangeDark">
                      {c.nome}
                    </Link>
                  </td>
                  <td className="td text-safi-muted">{c.cpf_cnpj ?? "—"}</td>
                  <td className="td text-safi-muted">{c.telefone ?? "—"}</td>
                  <td className="td text-safi-muted">{c.nascimento ? data(c.nascimento) : "—"}</td>
                  <td className="td">
                    <div className="flex flex-wrap gap-1">
                      {(c.ramos ?? []).map((r) => (
                        <span key={r} className="chip">{r}</span>
                      ))}
                      {c.consorcios > 0 && <span className="chip border-safi-orange/40 bg-safi-orangeLight">Consórcio</span>}
                      {c.docs_pendentes > 0 && (
                        <span className="chip border-amber-200 bg-amber-50 text-amber-800" title="Seguro ativo sem proposta ou apólice">Docs pendentes</span>
                      )}
                      {!c.ramos?.length && !c.consorcios && <span className="text-xs text-safi-muted">—</span>}
                    </div>
                  </td>
                </LinhaLink>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
