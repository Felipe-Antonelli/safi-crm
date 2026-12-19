import { PageHeader } from "@/components/ui";
import { ClienteForm } from "@/components/ClienteForm";
import { ImportarApolice } from "@/components/ImportarApolice";

export const metadata = { title: "Novo cliente" };

export default function NovoCliente() {
  return (
    <div className="max-w-3xl">
      <PageHeader titulo="Novo cliente" />
      <ImportarApolice titulo="Já fechou e tem a apólice? Envie o PDF" />
      <p className="mb-3 text-sm text-safi-muted">Ou cadastre só o cliente:</p>
      <ClienteForm />
    </div>
  );
}
