import Link from "next/link";
import { notFound } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { q, q1 } from "@/lib/db";
import { EnviarDocumentos, LinhaDocumento, SeloDocs } from "@/components/Documentos";
import { situacaoDocs, type Documento } from "@/lib/documentos";
import { PageHeader } from "@/components/ui";
import { SeguroForm, type SeguroDados } from "@/components/SeguroForm";
import { listarClientesOpcoes, listarParceiros } from "@/lib/opcoes";
import { excluirSeguro } from "../actions";

export const metadata = { title: "Seguro" };

export default async function EditarSeguro({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await q1<SeguroDados & { cliente: string }>(
    `SELECT s.id, s.cliente_id, c.nome AS cliente, s.parceiro_id, s.ramo, s.apolice, s.descricao, s.placa, s.inicio::text AS inicio, s.fim::text AS fim,
            s.premio::text AS premio, s.comissao_pct::text AS comissao_pct, s.comissao_valor::text AS comissao_valor, s.forma_pagamento, s.parcelas, s.status, s.observacoes, s.dados
       FROM seguros s JOIN clientes c ON c.id = s.cliente_id WHERE s.id = $1`,
    [Number(id)],
  );
  if (!s) notFound();
  const [clientes, parceiros, docs] = await Promise.all([
    listarClientesOpcoes(),
    listarParceiros("seguradora"),
    q<Documento>(
      `SELECT id, seguro_id, consorcio_id, tipo, arquivo_id, nome, to_char(criado_em AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY') AS criado_em
         FROM documentos WHERE seguro_id = $1 ORDER BY tipo, criado_em`,
      [s.id],
    ),
  ]);
  const sit = situacaoDocs(docs);
  return (
    <div className="max-w-4xl">
      <PageHeader titulo={`${s.ramo} · ${s.cliente}`} sub={<Link href={`/clientes/${s.cliente_id}`} className="underline">Ver ficha do cliente</Link>}>
        {s.status === "ativo" && (
          <Link href={`/seguros/novo?renovar=${s.id}`} className="btn-orange"><RefreshCw className="h-4 w-4" /> Renovar</Link>
        )}
      </PageHeader>
      <section className="card mb-5" id="documentos">
        <div className="card-head">
          <h2 className="card-title">Documentos</h2>
          <SeloDocs proposta={sit.proposta} apolice={sit.apolice} />
        </div>
        <div className="p-5">
          {docs.length > 0 && (
            <ul className="mb-4 divide-y divide-safi-line">
              {docs.map((d) => (
                <LinhaDocumento key={d.id} d={d} />
              ))}
            </ul>
          )}
          <EnviarDocumentos clienteId={s.cliente_id!} seguros={[]} seguroFixo={s.id} />
        </div>
      </section>
      <SeguroForm s={s} clientes={clientes} parceiros={parceiros} />
      <form action={excluirSeguro} className="mt-6">
        <input type="hidden" name="id" value={s.id} />
        <details className="card p-5">
          <summary className="cursor-pointer text-sm font-semibold text-red-700">Excluir seguro</summary>
          <p className="mt-3 text-sm text-safi-muted">Se o cliente cancelou, prefira mudar a situação para “Cancelado” — assim o histórico fica guardado.</p>
          <button className="btn-danger mt-3">Excluir definitivamente</button>
        </details>
      </form>
    </div>
  );
}
