"use client";

import { useState } from "react";
import { Campo } from "./ui";

export type ClienteLido = {
  nome: string | null;
  cpfCnpj: string | null;
  nascimento: string | null;
  email: string | null;
  telefone: string | null;
  endereco: string | null;
  cidade: string | null;
};

const OCULTOS = { nome: "cliente_nome_ref", cpfCnpj: "cliente_cpf", nascimento: "cliente_nascimento", email: "cliente_email", telefone: "cliente_telefone", endereco: "cliente_endereco", cidade: "cliente_cidade" } as const;

/**
 * Campo "Cliente" dos formulários de venda. Com dados lidos de um PDF (contrato, apólice), oferece
 * "+ Cadastrar novo" já preenchido; se escolher um cliente existente, os dados lidos completam a ficha dele.
 */
export function ClienteLidoCampos({
  clientes,
  inicial,
  clienteLido,
  origem,
  className = "sm:col-span-2",
}: {
  clientes: { id: number; nome: string }[];
  inicial?: number;
  clienteLido?: ClienteLido;
  origem: string;
  className?: string;
}) {
  const [sel, setSel] = useState(inicial ? String(inicial) : clienteLido ? "novo" : "");
  return (
    <>
      <Campo rotulo="Cliente *" className={className}>
        <select name="cliente_id" required value={sel} onChange={(e) => setSel(e.target.value)} className="input">
          <option value="">Escolha o cliente...</option>
          {clienteLido && <option value="novo">{clienteLido.nome ? `+ Cadastrar novo: ${clienteLido.nome}` : "+ Cadastrar novo cliente"}</option>}
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>{c.nome}</option>
          ))}
        </select>
      </Campo>
      {clienteLido &&
        (sel === "novo" ? (
          <div className="grid gap-4 rounded-xl border border-safi-orange/40 bg-safi-orangeLight/50 p-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-3">
            <p className="text-sm font-semibold sm:col-span-2 lg:col-span-3">
              {clienteLido.nome ? `Novo cliente (lido ${origem}). Confira:` : `Novo cliente: não consegui ler os dados ${origem}, preencha abaixo (abra o PDF para copiar).`}
            </p>
            <Campo rotulo="Nome *"><input name="cliente_nome" required defaultValue={clienteLido.nome ?? ""} className="input" /></Campo>
            <Campo rotulo="CPF / CNPJ"><input name="cliente_cpf" defaultValue={clienteLido.cpfCnpj ?? ""} className="input" /></Campo>
            <Campo rotulo="Nascimento"><input name="cliente_nascimento" type="date" defaultValue={clienteLido.nascimento ?? ""} className="input" /></Campo>
            <Campo rotulo="Celular"><input name="cliente_telefone" defaultValue={clienteLido.telefone ?? ""} className="input" /></Campo>
            <Campo rotulo="E-mail"><input name="cliente_email" defaultValue={clienteLido.email ?? ""} className="input" /></Campo>
            <Campo rotulo="Cidade"><input name="cliente_cidade" defaultValue={clienteLido.cidade ?? ""} className="input" /></Campo>
            <Campo rotulo="Endereço" className="sm:col-span-2 lg:col-span-3"><input name="cliente_endereco" defaultValue={clienteLido.endereco ?? ""} className="input" /></Campo>
          </div>
        ) : (
          <>
            {(Object.keys(OCULTOS) as (keyof typeof OCULTOS)[]).map((c) =>
              clienteLido[c] ? <input key={c} type="hidden" name={OCULTOS[c]} value={clienteLido[c]!} /> : null,
            )}
            {sel && (
              <p className="text-xs text-safi-muted sm:col-span-2 lg:col-span-3">
                Os dados lidos (CPF, celular, e-mail, endereço, nascimento) completam o que estiver vazio na ficha desse cliente.
              </p>
            )}
          </>
        ))}
    </>
  );
}
