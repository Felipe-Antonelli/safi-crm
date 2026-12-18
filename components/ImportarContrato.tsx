"use client";

import { FileUp } from "lucide-react";
import { FormAcao } from "./FormAcao";
import { SubmitButton } from "./SubmitButton";
import { importarContrato } from "@/app/(app)/consorcios/actions";

/** Caixa "Vendeu um consórcio? Envie o contrato em PDF" — lê o PDF e abre o cadastro preenchido. */
export function ImportarContrato() {
  return (
    <FormAcao acao={importarContrato} className="card mb-5 border-safi-orange/40 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-semibold">
            <FileUp className="h-4 w-4 text-safi-orange" /> Vendeu um consórcio? Envie o contrato em PDF
          </p>
          <p className="mt-0.5 text-sm text-safi-muted">
            O CRM lê carta, grupo, cota, adesão e os dados do cliente, e guarda o PDF. Você só confere e salva.
          </p>
          <input name="arquivo" type="file" accept="application/pdf" required className="input mt-3 py-1.5 text-sm" />
        </div>
        <SubmitButton className="btn-orange shrink-0" pendente="Lendo o contrato...">Ler contrato</SubmitButton>
      </div>
    </FormAcao>
  );
}
