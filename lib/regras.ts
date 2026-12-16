import { somarMeses } from "./format";

export const RAMOS = ["Auto", "Moto", "Caminhão", "Residencial", "Empresarial", "Vida", "Saúde", "Viagem", "Pet", "Rural", "Responsabilidade Civil", "Outro"] as const;
export const TIPOS_CONSORCIO = ["Imóvel", "Veículo", "Serviços", "Outro"] as const;
export const ORIGENS = ["Indicação", "Instagram", "Google", "Site", "WhatsApp", "Renovação", "Outro"] as const;

export const FORMAS_PAGAMENTO = {
  cartao: { rotulo: "Cartão de crédito", comissaoAVista: true },
  avista: { rotulo: "À vista (Pix/boleto único)", comissaoAVista: true },
  boleto: { rotulo: "Boleto parcelado", comissaoAVista: false },
  debito: { rotulo: "Débito em conta parcelado", comissaoAVista: false },
} as const;
export type FormaPagamento = keyof typeof FORMAS_PAGAMENTO;

export const STATUS_COTACAO = {
  nova: "Nova cotação",
  proposta: "Proposta enviada",
  followup: "Follow-up",
  fechada: "Fechada",
  perdida: "Perdida",
} as const;
export type StatusCotacao = keyof typeof STATUS_COTACAO;

/**
 * Como a comissão de um seguro entra no caixa:
 * - Cartão de crédito / à vista: 100% da comissão no mês de início da vigência.
 * - Boleto ou débito parcelado: a comissão é dividida pelas parcelas, uma por mês,
 *   conforme o cliente vai pagando (a partir do mês de início).
 * Seguros cancelados param de gerar parcelas a partir do cancelamento (não modelado: some tudo).
 */
export function cronogramaComissao(s: {
  inicio: string;
  premio: number;
  comissao_pct: number;
  forma_pagamento: string;
  parcelas: number;
}): { mes: string; valor: number }[] {
  const total = round2((Number(s.premio) * Number(s.comissao_pct)) / 100);
  const mes0 = s.inicio.slice(0, 7);
  const forma = (FORMAS_PAGAMENTO as Record<string, { comissaoAVista: boolean }>)[s.forma_pagamento];
  const n = Math.max(1, Number(s.parcelas) || 1);
  if (!forma || forma.comissaoAVista || n === 1) return [{ mes: mes0, valor: total }];
  const parcela = Math.floor((total / n) * 100) / 100;
  const out = Array.from({ length: n }, (_, i) => ({ mes: somarMeses(mes0, i), valor: parcela }));
  out[n - 1].valor = round2(total - parcela * (n - 1));
  return out;
}

export const round2 = (v: number) => Math.round(v * 100) / 100;

export type SituacaoSeguro = "ativo" | "vencendo" | "vencido" | "cancelado" | "renovado";

export function situacaoSeguro(status: string, fim: string, hoje: string): SituacaoSeguro {
  if (status === "cancelado") return "cancelado";
  if (status === "renovado") return "renovado";
  if (fim < hoje) return "vencido";
  const limite = new Date(hoje + "T12:00:00Z");
  limite.setUTCDate(limite.getUTCDate() + 30);
  if (fim <= limite.toISOString().slice(0, 10)) return "vencendo";
  return "ativo";
}
