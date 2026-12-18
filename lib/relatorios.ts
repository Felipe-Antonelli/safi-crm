import "server-only";
import { q } from "./db";
import { SQL_COMISSAO, comissaoSeguro, cronogramaComissao, cronogramaConsorcio, round2 } from "./regras";
import { somarMeses } from "./format";

export type Mes = {
  mes: string; // AAAA-MM
  apolices: number;
  premios: number;
  comissao: number; // competência: comissão das apólices emitidas no mês
  caixa: number; // comissão que entra no mês (cartão 100% no mês; boleto parcelado mês a mês)
  consorcios: number;
  cartas: number;
  comissaoConsorcio: number; // competência: comissão total dos consórcios vendidos no mês
  caixaConsorcio: number; // comissão de consórcio que entra no mês (fracionada pela tabela)
};

/** Meses de `inicio` (AAAA-MM) até `fim` (AAAA-MM), inclusive. */
export function mesesEntre(inicio: string, fim: string) {
  const out: string[] = [];
  for (let m = inicio; m <= fim; m = somarMeses(m, 1)) out.push(m);
  return out;
}

export async function resumoMensal(deMes: string, ateMes: string): Promise<Mes[]> {
  const meses = mesesEntre(deMes, ateMes);
  const mapa = new Map<string, Mes>(
    meses.map((m) => [m, { mes: m, apolices: 0, premios: 0, comissao: 0, caixa: 0, consorcios: 0, cartas: 0, comissaoConsorcio: 0, caixaConsorcio: 0 }]),
  );
  const inicioPeriodo = `${deMes}-01`;
  const fimPeriodo = `${somarMeses(ateMes, 1)}-01`;

  // para o caixa, apólices emitidas até 24 meses antes ainda podem ter parcelas caindo no período
  const seguros = await q<{ inicio: string; premio: string; comissao_pct: string; comissao_valor: string | null; forma_pagamento: string; parcelas: number; status: string }>(
    `SELECT inicio::text AS inicio, premio::text AS premio, comissao_pct::text AS comissao_pct, comissao_valor::text AS comissao_valor, forma_pagamento, parcelas, status
       FROM seguros WHERE inicio >= $1 AND inicio < $2`,
    [`${somarMeses(deMes, -24)}-01`, fimPeriodo],
  );
  for (const s of seguros) {
    const premio = Number(s.premio);
    const pct = Number(s.comissao_pct);
    const m = mapa.get(s.inicio.slice(0, 7));
    if (m && s.inicio >= inicioPeriodo) {
      m.apolices += 1;
      m.premios += premio;
      m.comissao += comissaoSeguro({ premio, comissao_pct: pct, comissao_valor: s.comissao_valor });
    }
    if (s.status === "cancelado") continue;
    for (const c of cronogramaComissao({ inicio: s.inicio, premio, comissao_pct: pct, comissao_valor: s.comissao_valor, forma_pagamento: s.forma_pagamento, parcelas: s.parcelas })) {
      const mc = mapa.get(c.mes);
      if (mc) mc.caixa += c.valor;
    }
  }

  const consorcios = await q<{ adesao: string; tipo: string; valor_carta: string; comissao_pct: string; flex_pct: string; contemplado_em: string | null }>(
    `SELECT adesao::text AS adesao, tipo, valor_carta::text AS valor_carta, comissao_pct::text AS comissao_pct,
            flex_pct::text AS flex_pct, contemplado_em::text AS contemplado_em
       FROM consorcios
      WHERE status <> 'cancelado' AND ((adesao >= $1 AND adesao < $2) OR (contemplado_em >= $3 AND contemplado_em < $2))`,
    [`${somarMeses(deMes, -12)}-01`, fimPeriodo, inicioPeriodo],
  );
  for (const k of consorcios) {
    const m = mapa.get(k.adesao.slice(0, 7));
    if (m && k.adesao >= inicioPeriodo) {
      m.consorcios += 1;
      m.cartas += Number(k.valor_carta);
      m.comissaoConsorcio += (Number(k.valor_carta) * Number(k.comissao_pct)) / 100;
    }
    for (const c of cronogramaConsorcio(k)) {
      const mc = c.mes ? mapa.get(c.mes) : undefined;
      if (mc) mc.caixaConsorcio += c.valor;
    }
  }

  return meses.map((m) => {
    const x = mapa.get(m)!;
    return { ...x, premios: round2(x.premios), comissao: round2(x.comissao), caixa: round2(x.caixa), cartas: round2(x.cartas), comissaoConsorcio: round2(x.comissaoConsorcio), caixaConsorcio: round2(x.caixaConsorcio) };
  });
}

export async function carteiraPor(campo: "ramo" | "seguradora", hoje: string) {
  const col = campo === "ramo" ? "s.ramo" : "COALESCE(p.nome, 'Não informada')";
  return q<{ nome: string; qtd: number; premios: string; comissao: string }>(
    `SELECT ${col} AS nome, count(*)::int AS qtd, sum(s.premio)::text AS premios, sum(${SQL_COMISSAO})::text AS comissao
       FROM seguros s LEFT JOIN parceiros p ON p.id = s.parceiro_id
      WHERE s.status = 'ativo' AND s.fim >= $1
      GROUP BY 1 ORDER BY sum(s.premio) DESC`,
    [hoje],
  );
}

/** Clientes com seguro ativo em um só ramo: candidatos a oferecer outro produto. */
export async function oportunidades(hoje: string) {
  return q<{ id: number; nome: string; telefone: string | null; ramos: string[] }>(
    `SELECT c.id, c.nome, c.telefone, array_agg(DISTINCT s.ramo) AS ramos
       FROM clientes c JOIN seguros s ON s.cliente_id = c.id AND s.status = 'ativo' AND s.fim >= $1
      WHERE NOT EXISTS (SELECT 1 FROM consorcios k WHERE k.cliente_id = c.id AND k.status <> 'cancelado')
      GROUP BY c.id HAVING count(DISTINCT s.ramo) = 1
      ORDER BY max(s.premio) DESC LIMIT 15`,
    [hoje],
  );
}

export async function funilCotacoes(desde: string) {
  return q<{ origem: string; total: number; fechadas: number; perdidas: number; abertas: number }>(
    `SELECT COALESCE(NULLIF(ct.origem, ''), c.origem, 'Não informada') AS origem,
            count(*)::int AS total,
            count(*) FILTER (WHERE ct.status = 'fechada')::int AS fechadas,
            count(*) FILTER (WHERE ct.status = 'perdida')::int AS perdidas,
            count(*) FILTER (WHERE ct.status IN ('nova','proposta','followup'))::int AS abertas
       FROM cotacoes ct LEFT JOIN clientes c ON c.id = ct.cliente_id
      WHERE ct.criado_em >= $1
      GROUP BY 1 ORDER BY count(*) DESC`,
    [desde],
  );
}
