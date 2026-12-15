import { notFound } from "next/navigation";
import { q1 } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { ClienteForm, type ClienteDados } from "@/components/ClienteForm";
import { excluirCliente } from "../../actions";

export const metadata = { title: "Editar cliente" };

export default async function EditarCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await q1<ClienteDados>(
    `SELECT id, nome, cpf_cnpj, telefone, email, nascimento::text AS nascimento, cidade, endereco, origem, observacoes FROM clientes WHERE id = $1`,
    [Number(id)],
  );
  if (!c) notFound();
  return (
    <div className="max-w-3xl">
      <PageHeader titulo="Editar cliente" sub={c.nome} />
      <ClienteForm c={c} />
      <form action={excluirCliente} className="mt-6">
        <input type="hidden" name="id" value={c.id} />
        <details className="card p-5">
          <summary className="cursor-pointer text-sm font-semibold text-red-700">Excluir cliente</summary>
          <p className="mt-3 text-sm text-safi-muted">Isso apaga o cliente junto com os seguros, consórcios, anotações e tarefas dele. Não dá para desfazer.</p>
          <button className="btn-danger mt-3">Sim, excluir definitivamente</button>
        </details>
      </form>
    </div>
  );
}
