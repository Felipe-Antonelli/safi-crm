"use client";

import { FileUp } from "lucide-react";
import { FormAcao } from "./FormAcao";
import { SubmitButton } from "./SubmitButton";
import { importarApolice } from "@/app/(app)/seguros/actions";

/** Caixa "Já tem a apólice? Envie o PDF": lê, cria o cliente e o seguro, e guarda o PDF. */
export function ImportarApolice({ titulo = "Já tem a apólice? Envie o PDF" }: { titulo?: string }) {
  return (
    <FormAcao acao={importarApolice} className="card mb-5 border-safi-orange/40 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">
            <FileUp className="h-4 w-4 text-safi-orange" /> {titulo}
          </p>
          <p className="mt-0.5 text-sm text-safi-muted">
            O CRM lê os dados do cliente e do seguro (seguradora, vigência, prêmio, veículo) e guarda o PDF. Você só confere e salva: cria o cliente e a venda de uma vez.
          </p>
          <input name="arquivo" type="file" accept="application/pdf" required className="input mt-3 py-1.5 text-sm" />
        </div>
        <SubmitButton className="btn-orange shrink-0" pendente="Lendo a apólice...">Ler apólice</SubmitButton>
      </div>
    </FormAcao>
  );
}
