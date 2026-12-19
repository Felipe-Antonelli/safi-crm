"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FormAcao } from "./FormAcao";
import { SubmitButton } from "./SubmitButton";
import { Campo } from "./ui";
import { ClienteLidoCampos, type ClienteLido } from "./ClienteLidoCampos";
import { salvarSeguro } from "@/app/(app)/seguros/actions";
import { FORMAS_PAGAMENTO, RAMOS, configRamo, cronogramaComissao, parceiroAtendeRamo } from "@/lib/regras";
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
  comissao_valor?: string | number | null;
  forma_pagamento?: string;
  parcelas?: number;
  status?: string;
  observacoes?: string | null;
  renovado_de?: number | null;
  cotacao_id?: number | null;
  dados?: Record<string, string> | null;
  arquivo_id?: number | null;
  tipo_doc?: "apolice" | "proposta";
};
type Opcao = { id: number; nome: string; comissao_padrao?: string | null; ramos?: string[] | string | null };

// o driver pode devolver TEXT[] como array ou como texto "{a,b}"
const listaRamos = (v: Opcao["ramos"]): string[] | null =>
  Array.isArray(v) ? v : typeof v === "string" && v.length > 2 ? v.slice(1, -1).split(",").map((x) => x.replace(/^"|"$/g, "")) : null;

function maisUmAno(iso: string) {
  const [a, m, d] = iso.split("-");
  return `${Number(a) + 1}-${m}-${d}`;
}
const fmt = (v: string | number | undefined) => (v === undefined || v === "" ? "" : String(v).replace(".", ","));

export function SeguroForm({ s = {}, clientes, parceiros, clienteLido }: { s?: SeguroDados; clientes: Opcao[]; parceiros: Opcao[]; clienteLido?: ClienteLido }) {
  const [inicio, setInicio] = useState(s.inicio ?? "");
  const [fim, setFim] = useState(s.fim ?? "");
  const [premio, setPremio] = useState(fmt(s.premio));
  const [pct, setPct] = useState(fmt(s.comissao_pct));
  const [forma, setForma] = useState(s.forma_pagamento ?? "cartao");
  const [parcelas, setParcelas] = useState(String(s.parcelas ?? 1));
  const [ramo, setRamo] = useState(s.ramo ?? "Auto");
  const [parceiroId, setParceiroId] = useState(s.parceiro_id ? String(s.parceiro_id) : "");
  const cfg = configRamo(ramo);
  const temValor = s.comissao_valor !== null && s.comissao_valor !== undefined && s.comissao_valor !== "";
  const [modo, setModo] = useState<"pct" | "valor">(temValor || (!s.id && configRamo(s.ramo ?? "Auto").comissaoFixa) ? "valor" : "pct");
  const [valorFixo, setValorFixo] = useState(temValor ? fmt(s.comissao_valor!) : "");
  const parceirosDoRamo = parceiros.filter((p) => parceiroAtendeRamo(listaRamos(p.ramos), ramo) || String(p.id) === parceiroId);
  const parcelado = !FORMAS_PAGAMENTO[forma as keyof typeof FORMAS_PAGAMENTO]?.comissaoAVista;

  const cronograma = useMemo(() => {
    if (!inicio) return null;
    if (modo === "valor") {
      const v = paraNumero(valorFixo);
      if (v == null) return null;
      return cronogramaComissao({ inicio, premio: 0, comissao_pct: 0, comissao_valor: v, forma_pagamento: forma, parcelas: 1 });
    }
    const p = paraNumero(premio);
    const c = paraNumero(pct);
    if (p == null || c == null) return null;
    return cronogramaComissao({ inicio, premio: p, comissao_pct: c, forma_pagamento: forma, parcelas: Number(parcelas) || 1 });
  }, [inicio, premio, pct, forma, parcelas, modo, valorFixo]);
  const comissaoParcelada = modo === "pct" && parcelado;
  const total = cronograma?.reduce((t, x) => t + x.valor, 0) ?? 0;

  return (
    <FormAcao acao={salvarSeguro} className="card p-5 sm:p-6">
      {s.id && <input type="hidden" name="id" value={s.id} />}
      {s.renovado_de && <input type="hidden" name="renovado_de" value={s.renovado_de} />}
      {s.cotacao_id && <input type="hidden" name="cotacao_id" value={s.cotacao_id} />}
      {s.arquivo_id && <input type="hidden" name="arquivo_id" value={s.arquivo_id} />}
      {s.arquivo_id && <input type="hidden" name="tipo_doc" value={s.tipo_doc ?? "apolice"} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ClienteLidoCampos clientes={clientes} inicial={s.cliente_id} clienteLido={clienteLido} origem={s.tipo_doc === "proposta" ? "da proposta" : "da apólice"} className="sm:col-span-2 lg:col-span-2" />
        <Campo rotulo="Ramo *">
          <select
            name="ramo"
            value={ramo}
            onChange={(e) => {
              const novo = e.target.value;
              setRamo(novo);
              if (!s.id) setModo(configRamo(novo).comissaoFixa ? "valor" : "pct");
              const atual = parceiros.find((p) => String(p.id) === parceiroId);
              if (atual && !parceiroAtendeRamo(listaRamos(atual.ramos), novo)) setParceiroId("");
            }}
            className="input"
          >
            {RAMOS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Campo>

        <Campo rotulo={ramo === "Saúde" ? "Operadora" : "Seguradora"}>
          <select
            name="parceiro_id"
            value={parceiroId}
            className="input"
            onChange={(e) => {
              setParceiroId(e.target.value);
              const p = parceiros.find((x) => x.id === Number(e.target.value));
              if (p?.comissao_padrao && !pct) setPct(fmt(p.comissao_padrao));
            }}
          >
            <option value="">—</option>
            {parceirosDoRamo.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo={ramo === "Saúde" ? "Nº do contrato" : "Nº da apólice"}>
          <input name="apolice" defaultValue={s.apolice ?? ""} className="input" />
        </Campo>
        {cfg.placa ? (
          <Campo rotulo="Placa">
            <input name="placa" defaultValue={s.placa ?? ""} className="input uppercase" />
          </Campo>
        ) : (
          <div className="hidden lg:block" />
        )}
        <Campo rotulo={cfg.bem.rotulo} className="sm:col-span-2 lg:col-span-3">
          <input name="descricao" placeholder={cfg.bem.placeholder} defaultValue={s.descricao ?? ""} className="input" />
        </Campo>

        {cfg.extras.map((c) => (
          <Campo key={`${ramo}-${c.chave}`} rotulo={c.rotulo} className={c.largo ? "sm:col-span-2 lg:col-span-3" : undefined}>
            {c.opcoes ? (
              <select name={`extra_${c.chave}`} defaultValue={s.dados?.[c.chave] ?? ""} className="input">
                <option value="">—</option>
                {c.opcoes.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input
                name={`extra_${c.chave}`}
                defaultValue={s.dados?.[c.chave] ?? ""}
                placeholder={c.placeholder}
                inputMode={c.numero ? "decimal" : undefined}
                className="input"
              />
            )}
          </Campo>
        ))}

        <Campo rotulo={`${cfg.inicio ?? "Início da vigência"} *`}>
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
        <Campo rotulo={`${cfg.fim ?? "Fim da vigência (renovação)"} *`}>
          <input name="fim" type="date" required value={fim} onChange={(e) => setFim(e.target.value)} className="input" />
        </Campo>
        <Campo rotulo="Situação">
          <select name="status" defaultValue={s.status ?? "ativo"} className="input">
            <option value="ativo">Ativo</option>
            <option value="renovado">Renovado (substituído)</option>
            <option value="cancelado">Cancelado</option>
          </select>
        </Campo>

        <Campo rotulo={`${cfg.premio ?? "Prêmio total (R$)"}${modo === "pct" ? " *" : ""}`}>
          <input name="premio" inputMode="decimal" required={modo === "pct"} placeholder="0,00" value={premio} onChange={(e) => setPremio(e.target.value)} className="input" />
        </Campo>
        <div>
          <input type="hidden" name="comissao_modo" value={modo} />
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="label mb-0">Comissão *</span>
            <span className="inline-flex rounded-lg border border-safi-line p-0.5 text-xs">
              {(["valor", "pct"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModo(m)}
                  className={`rounded-md px-2 py-0.5 ${modo === m ? "bg-safi-navy text-white" : "text-safi-muted"}`}
                >
                  {m === "valor" ? "Valor (R$)" : "% do prêmio"}
                </button>
              ))}
            </span>
          </div>
          {modo === "valor" ? (
            <input name="comissao_valor" inputMode="decimal" required placeholder="Ex.: 446,00" value={valorFixo} onChange={(e) => setValorFixo(e.target.value)} className="input" aria-label="Comissão (R$)" />
          ) : (
            <input name="comissao_pct" inputMode="decimal" required placeholder="10" value={pct} onChange={(e) => setPct(e.target.value)} className="input" aria-label="Comissão (%)" />
          )}
        </div>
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
            {comissaoParcelada && cronograma.length > 1 ? (
              <span className="text-safi-muted">— entra aos poucos, {cronograma.length}x de {dinheiro(cronograma[0].valor)} conforme o cliente paga.</span>
            ) : (
              <span className="text-safi-muted">
                — {modo === "valor" ? "valor único, recebido" : "entra"} de uma vez em {mesCurto(cronograma[0].mes)}{modo === "valor" ? "" : " (100%)"}.
              </span>
            )}
          </p>
          {comissaoParcelada && cronograma.length > 1 && (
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
