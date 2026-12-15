"use client";

import { useActionState } from "react";
import { criarPrimeiroUsuario } from "../login/actions";
import { SubmitButton } from "@/components/SubmitButton";

export function PrimeiroAcessoForm() {
  const [estado, acao] = useActionState(criarPrimeiroUsuario, undefined);
  return (
    <form action={acao} className="space-y-4">
      <div>
        <label className="label" htmlFor="nome">Seu nome</label>
        <input id="nome" name="nome" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required className="input" />
      </div>
      <div>
        <label className="label" htmlFor="senha">Senha (mín. 8 caracteres)</label>
        <input id="senha" name="senha" type="password" minLength={8} required autoComplete="new-password" className="input" />
      </div>
      {estado?.erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{estado.erro}</p>}
      <SubmitButton className="btn-orange w-full" pendente="Criando...">Criar acesso</SubmitButton>
    </form>
  );
}
