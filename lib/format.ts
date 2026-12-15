const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

export const dinheiro = (v: number | string | null | undefined) => brl.format(Number(v ?? 0));
export const numero = (v: number | string | null | undefined) => num.format(Number(v ?? 0));

/** "2026-12-15" -> "15/12/2026" */
export function data(iso: string | null | undefined) {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** "2026-12-15" -> "15/12" */
export function diaMes(iso: string | null | undefined) {
  if (!iso) return "—";
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}`;
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
/** "2026-12" -> "Dez/26" */
export function mesCurto(ym: string) {
  const [a, m] = ym.split("-");
  return `${MESES[Number(m) - 1]}/${a.slice(2)}`;
}

/** Data de hoje no fuso de Curitiba, "AAAA-MM-DD". */
export function hojeISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export function somarDias(iso: string, dias: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function somarMeses(ym: string, meses: number) {
  const [a, m] = ym.split("-").map(Number);
  const t = a * 12 + (m - 1) + meses;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}

export function diasEntre(deISO: string, ateISO: string) {
  return Math.round((Date.parse(ateISO + "T12:00:00Z") - Date.parse(deISO + "T12:00:00Z")) / 86400000);
}

export function soDigitos(s: string | null | undefined) {
  return (s ?? "").replace(/\D/g, "");
}

export function linkWhats(tel: string | null | undefined, texto?: string) {
  let n = soDigitos(tel);
  if (!n) return null;
  if (n.length <= 11) n = "55" + n;
  return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

/** Quantos dias faltam para o próximo aniversário (0 = hoje). 29/02 vira 28/02 em anos comuns. */
export function diasAteAniversario(nascimento: string, hoje: string) {
  const ano = Number(hoje.slice(0, 4));
  const [, m, d] = nascimento.split("-").map(Number);
  const data = (a: number) => {
    const bissexto = (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
    const dia = m === 2 && d === 29 && !bissexto ? 28 : d;
    return `${a}-${String(m).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
  };
  let alvo = data(ano);
  if (alvo < hoje) alvo = data(ano + 1);
  return diasEntre(hoje, alvo);
}
