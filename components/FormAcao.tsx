"use client";

import { useActionState, useEffect } from "react";
import type { EstadoAcao } from "@/lib/form";

/** Formulário ligado a uma server action, com mensagem de erro/sucesso. */
export function FormAcao({
  acao,
  children,
  className,
  aoConcluir,
}: {
  acao: (estado: EstadoAcao, fd: FormData) => Promise<EstadoAcao>;
  children: React.ReactNode;
  className?: string;
  aoConcluir?: () => void;
}) {
  const [estado, executar] = useActionState(acao, undefined);
  useEffect(() => {
    if (estado?.ok && aoConcluir) aoConcluir();
  }, [estado, aoConcluir]);
  return (
    <form action={executar} className={className}>
      {children}
      {estado?.erro && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{estado.erro}</p>}
      {estado?.ok && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{estado.ok}</p>}
    </form>
  );
}
