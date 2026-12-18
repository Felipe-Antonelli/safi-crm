import Link from "next/link";
import { notFound } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { EnviarDocumentos, LinhaDocumento } from "@/components/Documentos";
import type { Documento } from "@/lib/documentos";
import { PageHeader } from "@/components/ui";
import { ConsorcioForm, type ConsorcioDados } from "@/components/ConsorcioForm";
import { listarClientesOpcoes, listarParceiros } from "@/lib/opcoes";
import { excluirConsorcio } from "../actions";

export const metadata = { title: "Consórcio" };

export default async function EditarConsorcio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const k = await q1<ConsorcioDados & { cliente: string }>(
    `SELECT k.id, k.cliente_id, c.nome AS cliente, k.parceiro_id, k.tipo, k.grupo, k.cota, k.valor_carta::text AS valor_carta, k.prazo_meses,
            k.parcela::text AS parcela, k.comissao_pct::text AS comissao_pct, k.flex_pct::text AS flex_pct, k.adesao::text AS adesao, k.status,
            k.contemplado_em::text AS contemplado_em, k.observacoes
       FROM consorcios k JOIN clientes c ON c.id = k.cliente_id WHERE k.id = $1`,
    [Number(id)],
  );
  if (!k) notFound();
  const [clientes, parceiros, docs] = await Promise.all([
    listarClientesOpcoes(),
    listarParceiros("administradora"),
    q<Documento>(
      `SELECT id, seguro_id, consorcio_id, tipo, arquivo_id, nome, to_char(criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS criado_em
         FROM documentos WHERE consorcio_id = $1 ORDER BY criado_em`,
      [k.id],
    ),
  ]);
  return (
    <div className="max-w-4xl">
      <PageHeader titulo={`Consórcio · ${k.cliente}`} sub={<Link href={`/clientes/${k.cliente_id}`} className="underline">Ver ficha do cliente</Link>} />
      <section className="card mb-5" id="documentos">
        <div className="card-head">
          <h2 className="card-title">Documentos</h2>
          <span className={docs.some((d) => d.tipo === "contrato") ? "text-xs font-semibold text-emerald-700" : "text-xs font-semibold text-amber-700"}>
            {docs.some((d) => d.tipo === "contrato") ? "✓ Contrato guardado" : "✗ Falta o contrato"}
          </span>
        </div>
        <div className="p-5">
          {docs.length > 0 && (
            <ul className="mb-4 divide-y divide-safi-line">
              {docs.map((d) => (
                <LinhaDocumento key={d.id} d={d} />
              ))}
            </ul>
          )}
          <EnviarDocumentos clienteId={k.cliente_id!} seguros={[]} consorcioFixo={k.id} />
        </div>
      </section>
      <ConsorcioForm k={k} clientes={clientes} parceiros={parceiros} />
      <form action={excluirConsorcio} className="mt-6">
        <input type="hidden" name="id" value={k.id} />
        <details className="card p-5">
          <summary className="cursor-pointer text-sm font-semibold text-red-700">Excluir consórcio</summary>
          <button className="btn-danger mt-3">Excluir definitivamente</button>
        </details>
      </form>
    </div>
  );
}
