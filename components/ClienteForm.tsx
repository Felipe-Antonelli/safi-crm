import Link from "next/link";
import { FormAcao } from "./FormAcao";
import { SubmitButton } from "./SubmitButton";
import { Campo } from "./ui";
import { salvarCliente } from "@/app/(app)/clientes/actions";
import { ORIGENS } from "@/lib/regras";

export type ClienteDados = {
  id?: number;
  nome?: string;
  cpf_cnpj?: string | null;
  telefone?: string | null;
  email?: string | null;
  nascimento?: string | null;
  cidade?: string | null;
  endereco?: string | null;
  origem?: string | null;
  observacoes?: string | null;
};

export function ClienteForm({ c = {} }: { c?: ClienteDados }) {
  return (
    <FormAcao acao={salvarCliente} className="card p-5 sm:p-6">
      {c.id && <input type="hidden" name="id" value={c.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome completo / Razão social *" className="sm:col-span-2">
          <input name="nome" required defaultValue={c.nome ?? ""} className="input" />
        </Campo>
        <Campo rotulo="CPF / CNPJ">
          <input name="cpf_cnpj" defaultValue={c.cpf_cnpj ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Data de nascimento">
          <input name="nascimento" type="date" defaultValue={c.nascimento ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Telefone / WhatsApp">
          <input name="telefone" inputMode="tel" placeholder="(41) 99999-9999" defaultValue={c.telefone ?? ""} className="input" />
        </Campo>
        <Campo rotulo="E-mail">
          <input name="email" type="email" defaultValue={c.email ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Cidade">
          <input name="cidade" defaultValue={c.cidade ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Como chegou até a SAFI">
          <select name="origem" defaultValue={c.origem ?? ""} className="input">
            <option value="">—</option>
            {ORIGENS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Endereço" className="sm:col-span-2">
          <input name="endereco" defaultValue={c.endereco ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Observações" className="sm:col-span-2">
          <textarea name="observacoes" rows={3} defaultValue={c.observacoes ?? ""} className="input" />
        </Campo>
      </div>
      <div className="mt-6 flex gap-2">
        <SubmitButton>Salvar cliente</SubmitButton>
        <Link href={c.id ? `/clientes/${c.id}` : "/clientes"} className="btn-ghost">Cancelar</Link>
      </div>
    </FormAcao>
  );
}
