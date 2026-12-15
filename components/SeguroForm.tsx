"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FormAcao } from "./FormAcao";
import { SubmitButton } from "./SubmitButton";
import { Campo } from "./ui";
import { salvarSeguro } from "@/app/(app)/seguros/actions";
import { FORMAS_PAGAMENTO, RAMOS, cronogramaComissao } from "@/lib/regras";
import { dinheiro, mesCurto } from "@/lib/format";
import { paraNumero } from "@/lib/form";

export type SeguroDados = {
  id?: number;
  cliente_id?: number;
  parceiro_id?: number | null;
  ramo?: string;
  apolice?: string | null;
  descricao?: string | null;
  placa?: string | null;
  inicio?: string;
  fim?: string;
  premio?: string | number;
  comissao_pct?: string | number;
  forma_pagamento?: string;
  parcelas?: number;
  status?: string;
  observacoes?: string | null;
  renovado_de?: number | null;
  cotacao_id?: number | null;
};
type Opcao = { id: number; nome: string; comissao_padrao?: string | null };

function maisUmAno(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${Number(a) + 1}-${m}-${d}`;
}
const fmt = (v: string | number | undefined) => (v === undefined || v === "" ? "" : String(v).replace(".", ","));

export function SeguroForm({ s = {}, clientes, parceiros }: { s?: SeguroDados; clientes: Opcao[]; parceiros: Opcao[] }) {
  const [inicio, setInicio] = useState(s.inicio ?? "");
  const [fim, setFim] = useState(s.fim ?? "");
  const [premio, setPremio] = useState(fmt(s.premio));
  const [pct, setPct] = useState(fmt(s.comissao_pct));
  const [forma, setForma] = useState(s.forma_pagamento ?? "cartao");
  const [parcelas, setParcelas] = useState(String(s.parcelas ?? 1));
  const parcelado = !FORMAS_PAGAMENTO[forma as keyof typeof FORMAS_PAGAMENTO]?.comissaoAVista;

  const cronograma = useMemo(() => {
    const p = paraNumero(premio);
    const c = paraNumero(pct);
    if (!inicio || p == null || c == null) return null;
    return cronogramaComissao({ inicio, premio: p, comissao_pct: c, forma_pagamento: forma, parcelas: Number(parcelas) || 1 });
  }, [inicio, premio, pct, forma, parcelas]);
  const total = cronograma?.reduce((t, x) => t + x.valor, 0) ?? 0;

  return (
    <FormAcao acao={salvarSeguro} className="card p-5 sm:p-6">
      {s.id && <input type="hidden" name="id" value={s.id} />}
      {s.renovado_de && <input type="hidden" name="renovado_de" value={s.renovado_de} />}
      {s.cotacao_id && <input type="hidden" name="cotacao_id" value={s.cotacao_id} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Campo rotulo="Cliente *" className="sm:col-span-2 lg:col-span-2">
          <select name="cliente_id" required defaultValue={s.cliente_id ?? ""} className="input">
            <option value="">Escolha o cliente...</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Ramo *">
          <select name="ramo" defaultValue={s.ramo ?? "Auto"} className="input">
            {RAMOS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Campo>

        <Campo rotulo="Seguradora">
          <select
            name="parceiro_id"
            defaultValue={s.parceiro_id ?? ""}
            className="input"
            onChange={(e) => {
              const p = parceiros.find((x) => x.id === Number(e.target.value));
              if (p?.comissao_padrao && !pct) setPct(fmt(p.comissao_padrao));
            }}
          >
            <option value="">—</option>
            {parceiros.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Nº da apólice">
          <input name="apolice" defaultValue={s.apolice ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Placa">
          <input name="placa" defaultValue={s.placa ?? ""} className="input uppercase" />
        </Campo>
        <Campo rotulo="Bem segurado (veículo, imóvel...)" className="sm:col-span-2 lg:col-span-3">
          <input name="descricao" placeholder="Ex.: Fiat Toro Ranch 2024" defaultValue={s.descricao ?? ""} className="input" />
        </Campo>

        <Campo rotulo="Início da vigência *">
          <input
            name="inicio"
            type="date"
            required
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value);
              if (e.target.value && (!fim || fim <= e.target.value)) setFim(maisUmAno(e.target.value));
            }}
            className="input"
          />
        </Campo>
        <Campo rotulo="Fim da vigência (renovação) *">
          <input name="fim" type="date" required value={fim} onChange={(e) => setFim(e.target.value)} className="input" />
        </Campo>
        <Campo rotulo="Situação">
          <select name="status" defaultValue={s.status ?? "ativo"} className="input">
            <option value="ativo">Ativo</option>
            <option value="renovado">Renovado (substituído)</option>
            <option value="cancelado">Cancelado</option>
          </select>
        </Campo>

        <Campo rotulo="Prêmio total (R$) *">
          <input name="premio" inputMode="decimal" required placeholder="0,00" value={premio} onChange={(e) => setPremio(e.target.value)} className="input" />
        </Campo>
        <Campo rotulo="Comissão (%) *">
          <input name="comissao_pct" inputMode="decimal" required placeholder="10" value={pct} onChange={(e) => setPct(e.target.value)} className="input" />
        </Campo>
        <Campo rotulo="Forma de pagamento">
          <select name="forma_pagamento" value={forma} onChange={(e) => setForma(e.target.value)} className="input">
            {Object.entries(FORMAS_PAGAMENTO).map(([k, f]) => (
              <option key={k} value={k}>{f.rotulo}</option>
            ))}
          </select>
        </Campo>
        {parcelado && (
          <Campo rotulo="Nº de parcelas">
            <input name="parcelas" type="number" min={1} max={24} value={parcelas} onChange={(e) => setParcelas(e.target.value)} className="input" />
          </Campo>
        )}

        <Campo rotulo="Observações" className="sm:col-span-2 lg:col-span-3">
          <textarea name="observacoes" rows={2} defaultValue={s.observacoes ?? ""} className="input" />
        </Campo>
      </div>

      {cronograma && (
        <div className="mt-5 rounded-xl bg-safi-orangeLight p-4">
          <p className="text-sm">
            Comissão total: <strong>{dinheiro(total)}</strong>{" "}
            {parcelado && cronograma.length > 1 ? (
              <span className="text-safi-muted">— entra aos poucos, {cronograma.length}x de {dinheiro(cronograma[0].valor)} conforme o cliente paga.</span>
            ) : (
              <span className="text-safi-muted">— entra de uma vez em {mesCurto(cronograma[0].mes)} (100%).</span>
            )}
          </p>
          {parcelado && cronograma.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {cronograma.map((c) => (
                <span key={c.mes} className="chip bg-white">{mesCurto(c.mes)} · {dinheiro(c.valor)}</span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex gap-2">
        <SubmitButton>Salvar seguro</SubmitButton>
        <Link href={s.cliente_id ? `/clientes/${s.cliente_id}` : "/seguros"} className="btn-ghost">Cancelar</Link>
      </div>
    </FormAcao>
  );
}
