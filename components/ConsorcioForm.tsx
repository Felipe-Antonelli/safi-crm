"use client";

import Link from "next/link";
import { useState } from "react";
import { FormAcao } from "./FormAcao";
import { SubmitButton } from "./SubmitButton";
import { Campo } from "./ui";
import { ClienteLidoCampos, type ClienteLido } from "./ClienteLidoCampos";
import { salvarConsorcio } from "@/app/(app)/consorcios/actions";
import { COMISSAO_CONSORCIO_PADRAO, TIPOS_CONSORCIO, cronogramaConsorcio } from "@/lib/regras";
import { dinheiro, hojeISO, mesCurto } from "@/lib/format";
import { paraNumero } from "@/lib/form";

export type ConsorcioDados = {
  id?: number;
  cliente_id?: number;
  parceiro_id?: number | null;
  tipo?: string;
  grupo?: string | null;
  cota?: string | null;
  valor_carta?: string | number;
  prazo_meses?: number | null;
  parcela?: string | number | null;
  comissao_pct?: string | number;
  flex_pct?: string | number | null;
  adesao?: string;
  status?: string;
  contemplado_em?: string | null;
  observacoes?: string | null;
  cotacao_id?: number | null;
  arquivo_id?: number | null;
};
export type { ClienteLido };
type Opcao = { id: number; nome: string; comissao_padrao?: string | null };
const fmt = (v: string | number | null | undefined) => (v == null || v === "" ? "" : String(v).replace(".", ","));

export function ConsorcioForm({
  k = {},
  clientes,
  parceiros,
  clienteLido,
}: {
  k?: ConsorcioDados;
  clientes: Opcao[];
  parceiros: Opcao[];
  clienteLido?: ClienteLido;
}) {
  const [carta, setCarta] = useState(fmt(k.valor_carta));
  const [pct, setPct] = useState(k.id ? fmt(k.comissao_pct) : fmt(k.comissao_pct ?? COMISSAO_CONSORCIO_PADRAO));
  const [tipo, setTipo] = useState(k.tipo ?? "Imóvel");
  const [adesao, setAdesao] = useState(k.adesao ?? "");
  const [status, setStatus] = useState(k.status ?? "ativo");
  const [flex, setFlex] = useState(String(Number(k.flex_pct ?? 0)));
  const [contemplado, setContemplado] = useState(k.contemplado_em ?? "");
  const comissao = ((paraNumero(carta) ?? 0) * (paraNumero(pct) ?? 0)) / 100;
  const crono =
    comissao > 0
      ? cronogramaConsorcio({
          adesao: adesao || hojeISO(),
          tipo,
          valor_carta: paraNumero(carta) ?? 0,
          comissao_pct: paraNumero(pct) ?? 0,
          flex_pct: Number(flex) || 0,
          contemplado_em: status === "contemplado" && contemplado ? contemplado : null,
        })
      : [];
  const naContemplacao = crono.find((c) => c.contemplacao);

  return (
    <FormAcao acao={salvarConsorcio} className="card p-5 sm:p-6">
      {k.id && <input type="hidden" name="id" value={k.id} />}
      {k.cotacao_id && <input type="hidden" name="cotacao_id" value={k.cotacao_id} />}
      {k.arquivo_id && <input type="hidden" name="arquivo_id" value={k.arquivo_id} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ClienteLidoCampos clientes={clientes} inicial={k.cliente_id} clienteLido={clienteLido} origem="do contrato" />
        <Campo rotulo="Tipo *">
          <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="input">
            {TIPOS_CONSORCIO.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Administradora">
          <select
            name="parceiro_id"
            defaultValue={k.parceiro_id ?? ""}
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
        <Campo rotulo="Grupo">
          <input name="grupo" defaultValue={k.grupo ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Cota">
          <input name="cota" defaultValue={k.cota ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Valor da carta (R$) *">
          <input name="valor_carta" inputMode="decimal" required value={carta} onChange={(e) => setCarta(e.target.value)} className="input" />
        </Campo>
        <Campo rotulo="Prazo (meses)">
          <input name="prazo_meses" type="number" min={1} defaultValue={k.prazo_meses ?? ""} className="input" />
        </Campo>
        <Campo rotulo="Parcela (R$)">
          <input name="parcela" inputMode="decimal" defaultValue={fmt(k.parcela)} className="input" />
        </Campo>
        <Campo rotulo="Comissão (%)">
          <input name="comissao_pct" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} className="input" />
        </Campo>
        <Campo rotulo="Parcela flex (reduzida)">
          <select name="flex_pct" value={flex} onChange={(e) => setFlex(e.target.value)} className="input">
            <option value="0">Não (parcela cheia)</option>
            {[30, 50, 70].map((f) => (
              <option key={f} value={f}>Flex {f}%: {f}% da comissão só na contemplação</option>
            ))}
            {!["0", "30", "50", "70"].includes(flex) && <option value={flex}>Flex {flex}%</option>}
          </select>
        </Campo>
        <Campo rotulo="Data de adesão *">
          <input name="adesao" type="date" required value={adesao} onChange={(e) => setAdesao(e.target.value)} className="input" />
        </Campo>
        <Campo rotulo="Situação">
          <select name="status" value={status} onChange={(e) => setStatus(e.target.value)} className="input">
            <option value="ativo">Ativo</option>
            <option value="contemplado">Contemplado</option>
            <option value="cancelado">Cancelado</option>
          </select>
        </Campo>
        {status === "contemplado" && (
          <Campo rotulo="Contemplado em">
            <input name="contemplado_em" type="date" value={contemplado} onChange={(e) => setContemplado(e.target.value)} className="input" />
          </Campo>
        )}
        <Campo rotulo="Observações" className="sm:col-span-2 lg:col-span-3">
          <textarea name="observacoes" rows={2} defaultValue={k.observacoes ?? ""} className="input" />
        </Campo>
      </div>
      {comissao > 0 && (
        <div className="mt-5 rounded-xl bg-safi-orangeLight p-4 text-sm">
          <p>
            Comissão total: <strong>{dinheiro(comissao)}</strong>{" "}
            <span className="text-safi-muted">
              — {naContemplacao ? `${dinheiro(comissao - naContemplacao.valor)} agora, ` : ""}paga fracionada conforme o cliente paga as parcelas da cota (
              {tipo === "Imóvel" ? "tabela de imóveis" : "tabela de bens móveis"}){naContemplacao ? ` e ${dinheiro(naContemplacao.valor)} na contemplação (flex ${flex}%)` : ""}:
            </span>
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {crono.map((c) =>
              c.contemplacao ? (
                <span key="contemplacao" className="chip border-safi-orange bg-white font-semibold">
                  Na contemplação{c.mes ? ` · ${mesCurto(c.mes)}` : " (quando for contemplado)"} · {String(c.pct).replace(".", ",")}% · {dinheiro(c.valor)}
                </span>
              ) : (
                <span key={c.parcela} className="chip bg-white">
                  {c.parcela}ª parcela{adesao && c.mes ? ` · ${mesCurto(c.mes)}` : ""} · {String(c.pct).replace(".", ",")}% · {dinheiro(c.valor)}
                </span>
              ),
            )}
          </div>
        </div>
      )}
      <div className="mt-6 flex gap-2">
        <SubmitButton>Salvar consórcio</SubmitButton>
        <Link href={k.cliente_id ? `/clientes/${k.cliente_id}` : "/consorcios"} className="btn-ghost">Cancelar</Link>
      </div>
    </FormAcao>
  );
}
