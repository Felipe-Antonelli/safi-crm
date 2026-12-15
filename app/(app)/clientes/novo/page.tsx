import { PageHeader } from "@/components/ui";
import { ClienteForm } from "@/components/ClienteForm";

export const metadata = { title: "Novo cliente" };

export default function NovoCliente() {
  return (
    <div className="max-w-3xl">
      <PageHeader titulo="Novo cliente" />
      <ClienteForm />
    </div>
  );
}
