import Link from "next/link";
import { notFound } from "next/navigation";
import { q1 } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ConsorcioForm, type ConsorcioDados } from "@/components/ConsorcioForm";
import { listarClientesOpcoes, listarParceiros } from "@/lib/opcoes";
import { excluirConsorcio } from "../actions";

export const metadata = { title: "Consórcio" };

export default async function EditarConsorcio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const k = await q1<ConsorcioDados & { cliente: string }>(
    `SELECT k.id, k.cliente_id, c.nome AS cliente, k.parceiro_id, k.tipo, k.grupo, k.cota, k.valor_carta::text AS valor_carta, k.prazo_meses,
            k.parcela::text AS parcela, k.comissao_pct::text AS comissao_pct, k.adesao::text AS adesao, k.status,
            k.contemplado_em::text AS contemplado_em, k.observacoes
       FROM consorcios k JOIN clientes c ON c.id = k.cliente_id WHERE k.id = $1`,
    [Number(id)],
  );
  if (!k) notFound();
  const [clientes, parceiros] = await Promise.all([listarClientesOpcoes(), listarParceiros("administradora")]);
  return (
    <div className="max-w-4xl">
      <PageHeader titulo={`Consórcio · ${k.cliente}`} sub={<Link href={`/clientes/${k.cliente_id}`} className="underline">Ver ficha do cliente</Link>} />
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
