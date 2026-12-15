import { Download } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Importar planilha" };

export default function Importar() {
  return (
    <div className="max-w-4xl">
      <PageHeader
        titulo="Importar planilha"
        sub="Traga os clientes e apólices do sistema antigo. Clientes repetidos (mesmo CPF ou nome) não são duplicados, e seguros já importados são pulados."
      >
        <a href="/importar/modelo?tipo=seguros" className="btn-ghost"><Download className="h-4 w-4" /> Modelo de seguros</a>
        <a href="/importar/modelo?tipo=clientes" className="btn-ghost"><Download className="h-4 w-4" /> Modelo de clientes</a>
      </PageHeader>
      <ImportForm />
      <div className="card mt-5 p-5 text-sm text-safi-muted">
        <p className="font-semibold text-safi-navy">Dicas</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>A primeira linha da planilha precisa ter os nomes das colunas (Cliente, CPF, Ramo, Seguradora, Vencimento, Prêmio, Comissão...).</li>
          <li>Datas podem estar como 15/01/2027 ou no formato de data do Excel.</li>
          <li>Comissão pode ser “10”, “10%” ou “0,10”. Forma de pagamento: Cartão, Boleto, Débito ou À vista.</li>
          <li>Seguradoras que não existirem no CRM são criadas automaticamente.</li>
        </ul>
      </div>
    </div>
  );
}
