import "server-only";
import { q } from "./db";
import { FORMAS_PAGAMENTO, cronogramaComissao, cronogramaConsorcio, round2 } from "./regras";
import { numero, somarMeses } from "./format";

/** Uma comissão que deve cair num mês (um seguro, uma parcela de boleto ou um consórcio). */
export type ItemFechamento = {
  tipo: "seguro" | "consorcio";
  recTipo: "seguro" | "consorcio" | "consorcio_flex"; // chave do recebimento
  refId: number;
  mes: string;
  clienteId: number;
  cliente: string;
  produto: string; // "Auto", "Saúde", "Consórcio Imóvel"
  detalhe: string | null; // bem/plano
  parceiro: string | null;
  como: string; // "Cartão (100%)", "Boleto 2/6", "Valor único", "Adesão"
  previsto: number;
  recebido: { valor: number; em: string } | null;
};

const rotuloForma = (f: string) => (FORMAS_PAGAMENTO as Record<string, { rotulo: string }>)[f]?.rotulo ?? f;

/** Todas as comissões previstas entre deMes e ateMes (AAAA-MM), com o que já foi marcado como recebido. */
export async function itensPeriodo(deMes: string, ateMes: string): Promise<ItemFechamento[]> {
  const fim = `${somarMeses(ateMes, 1)}-01`;
  const [seguros, consorcios, recebidos] = await Promise.all([
    q<{
      id: number; cliente_id: number; cliente: string; ramo: string; descricao: string | null; parceiro: string | null; inicio: string;
      premio: string; comissao_pct: string; comissao_valor: string | null; forma_pagamento: string; parcelas: number; status: string;
    }>(
      `SELECT s.id, s.cliente_id, c.nome AS cliente, s.ramo, s.descricao, p.nome AS parceiro, s.inicio::text AS inicio,
              s.premio::text AS premio, s.comissao_pct::text AS comissao_pct, s.comissao_valor::text AS comissao_valor,
              s.forma_pagamento, s.parcelas, s.status
         FROM seguros s JOIN clientes c ON c.id = s.cliente_id LEFT JOIN parceiros p ON p.id = s.parceiro_id
        WHERE s.inicio >= $1 AND s.inicio < $2`,
      [`${somarMeses(deMes, -24)}-01`, fim],
    ),
    q<{ id: number; cliente_id: number; cliente: string; tipo: string; parceiro: string | null; adesao: string; valor_carta: string; comissao_pct: string; status: string; flex_pct: string; contemplado_em: string | null }>(
      `SELECT k.id, k.cliente_id, c.nome AS cliente, k.tipo, p.nome AS parceiro, k.adesao::text AS adesao,
              k.valor_carta::text AS valor_carta, k.comissao_pct::text AS comissao_pct, k.status,
              k.flex_pct::text AS flex_pct, k.contemplado_em::text AS contemplado_em
         FROM consorcios k JOIN clientes c ON c.id = k.cliente_id LEFT JOIN parceiros p ON p.id = k.parceiro_id
        WHERE (k.adesao >= $1 AND k.adesao < $2) OR (k.contemplado_em >= $1 AND k.contemplado_em < $2)`,
      [`${somarMeses(deMes, -12)}-01`, fim],
    ),
    q<{ tipo: string; ref_id: number; mes: string; valor: string; recebido_em: string }>(
      `SELECT tipo, ref_id, mes, valor::text AS valor, recebido_em::text AS recebido_em FROM recebimentos WHERE mes >= $1 AND mes <= $2`,
      [deMes, ateMes],
    ),
  ]);
  const rec = new Map(recebidos.map((r) => [`${r.tipo}:${r.ref_id}:${r.mes}`, { valor: Number(r.valor), em: r.recebido_em }]));
  const out: ItemFechamento[] = [];

  for (const s of seguros) {
    const crono = cronogramaComissao({
      inicio: s.inicio, premio: Number(s.premio), comissao_pct: Number(s.comissao_pct), comissao_valor: s.comissao_valor,
      forma_pagamento: s.forma_pagamento, parcelas: s.parcelas,
    });
    crono.forEach((c, i) => {
      if (c.mes < deMes || c.mes > ateMes) return;
      const recebido = rec.get(`seguro:${s.id}:${c.mes}`) ?? null;
      if (s.status === "cancelado" && !recebido) return; // cancelado: só mostra o que já caiu
      if (c.valor <= 0 && !recebido) return;
      const como =
        s.comissao_valor != null ? "Valor único" : crono.length > 1 ? `${rotuloForma(s.forma_pagamento)} ${i + 1}/${crono.length}` : `${rotuloForma(s.forma_pagamento)} (100%)`;
      out.push({
        tipo: "seguro", recTipo: "seguro", refId: s.id, mes: c.mes, clienteId: s.cliente_id, cliente: s.cliente, produto: s.ramo, detalhe: s.descricao,
        parceiro: s.parceiro, como, previsto: c.valor, recebido,
      });
    });
  }
  for (const k of consorcios) {
    const crono = cronogramaConsorcio(k);
    for (const c of crono) {
      if (!c.mes || c.mes < deMes || c.mes > ateMes) continue;
      const recTipo = c.contemplacao ? "consorcio_flex" : "consorcio";
      const recebido = rec.get(`${recTipo}:${k.id}:${c.mes}`) ?? null;
      if (k.status === "cancelado" && !recebido) continue;
      if (c.valor <= 0 && !recebido) continue;
      out.push({
        tipo: "consorcio", recTipo, refId: k.id, mes: c.mes, clienteId: k.cliente_id, cliente: k.cliente, produto: `Consórcio ${k.tipo}`,
        detalhe: `carta ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(k.valor_carta))}`,
        parceiro: k.parceiro, como: c.contemplacao
          ? `Contemplação · ${numero(k.flex_pct)}% flex (${String(c.pct).replace(".", ",")}%)`
          : `Parcela ${c.parcela} da cota (${String(c.pct).replace(".", ",")}%)`, previsto: c.valor, recebido,
      });
    }
  }
  return out.sort((a, b) => a.mes.localeCompare(b.mes) || a.cliente.localeCompare(b.cliente, "pt-BR"));
}

export type ResumoFechamento = { mes: string; previsto: number; recebido: number; itens: number; pendentes: number };

export function resumir(itens: ItemFechamento[], meses: string[]): ResumoFechamento[] {
  const m = new Map(meses.map((x) => [x, { mes: x, previsto: 0, recebido: 0, itens: 0, pendentes: 0 }]));
  for (const i of itens) {
    const r = m.get(i.mes);
    if (!r) continue;
    r.itens += 1;
    r.previsto += i.previsto;
    if (i.recebido) r.recebido += i.recebido.valor;
    else r.pendentes += 1;
  }
  return meses.map((x) => {
    const r = m.get(x)!;
    return { ...r, previsto: round2(r.previsto), recebido: round2(r.recebido) };
  });
}

