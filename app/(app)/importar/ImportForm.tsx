"use client";

import { useActionState } from "react";
import { importar } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";

const ROTULOS: Record<string, string> = {
  nome: "Nome", cpf_cnpj: "CPF/CNPJ", telefone: "Telefone", email: "E-mail", nascimento: "Nascimento", cidade: "Cidade",
  endereco: "Endereço", origem: "Origem", observacoes: "Observações", ramo: "Ramo", seguradora: "Seguradora", apolice: "Apólice",
  descricao: "Bem segurado", obs_seguro: "Obs. do seguro", placa: "Placa", inicio: "Início", fim: "Fim/vencimento", premio: "Prêmio", comissao_pct: "Comissão %",
  forma_pagamento: "Forma de pagamento", parcelas: "Parcelas", status: "Situação",
};

export function ImportForm() {
  const [estado, acao] = useActionState(importar, undefined);
  const rel = estado?.rel;
  return (
    <>
      <form action={acao} className="card p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">O que a planilha tem</span>
            <select name="tipo" className="input" defaultValue="seguros">
              <option value="seguros">Seguros/apólices (cria os clientes junto)</option>
              <option value="clientes">Só clientes</option>
            </select>
          </label>
          <label className="block">
            <span className="label">Arquivo (.xlsx, .xls ou .csv)</span>
            <input name="arquivo" type="file" required accept=".xlsx,.xls,.csv" className="input file:mr-3 file:rounded-md file:border-0 file:bg-safi-navy file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white" />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" name="simulacao" defaultChecked className="h-4 w-4 accent-safi-orange" />
          Só simular (mostra o que seria importado, sem gravar nada)
        </label>
        <div className="mt-5">
          <SubmitButton pendente="Lendo planilha...">Importar</SubmitButton>
        </div>
        {estado?.erro && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{estado.erro}</p>}
      </form>

      {rel && (
        <div className="card mt-5 p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold">{rel.simulacao ? "Simulação (nada foi gravado)" : "Importação concluída"}</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Num rotulo="Linhas lidas" v={rel.linhas} />
            <Num rotulo="Clientes novos" v={rel.clientesCriados} />
            <Num rotulo="Clientes já existentes" v={rel.clientesAtualizados} />
            <Num rotulo="Seguros" v={rel.segurosCriados} />
          </div>
          {rel.ignorados > 0 && <p className="mt-3 text-sm text-safi-muted">{rel.ignorados} linha(s) ignorada(s) (vazias ou já importadas antes).</p>}
          <div className="mt-4">
            <p className="label">Colunas reconhecidas</p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(rel.colunas).map(([campo, coluna]) => (
                <span key={campo} className="chip">{ROTULOS[campo] ?? campo} ← “{coluna}”</span>
              ))}
            </div>
          </div>
          {rel.erros.length > 0 && (
            <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-semibold">Avisos</p>
              <ul className="mt-1 list-disc pl-5">
                {rel.erros.slice(0, 30).map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
              {rel.erros.length > 30 && <p className="mt-1">…e mais {rel.erros.length - 30}.</p>}
            </div>
          )}
          {rel.simulacao && rel.erros.length === 0 && <p className="mt-4 text-sm">Tudo certo? Desmarque “Só simular” e envie de novo para gravar.</p>}
        </div>
      )}
    </>
  );
}

function Num({ rotulo, v }: { rotulo: string; v: number }) {
  return (
    <div className="rounded-lg bg-safi-gray p-3">
      <p className="kpi-label">{rotulo}</p>
      <p className="mt-1 font-display text-2xl font-bold">{v}</p>
    </div>
  );
}
