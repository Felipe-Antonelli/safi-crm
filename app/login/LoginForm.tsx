"use client";

import { useActionState } from "react";
import { entrar } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";

export function LoginForm() {
  const [estado, acao] = useActionState(entrar, undefined);
  return (
    <form action={acao} className="space-y-4">
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="senha">Senha</label>
        <input id="senha" name="senha" type="password" required autoComplete="current-password" className="input" />
      </div>
      {estado?.erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{estado.erro}</p>}
      <SubmitButton className="btn-orange w-full" pendente="Entrando...">Entrar</SubmitButton>
    </form>
  );
}
