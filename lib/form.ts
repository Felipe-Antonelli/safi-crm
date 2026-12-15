/** Lê campos de FormData de forma segura. */
export function txt(fd: FormData, k: string): string | null {
  const v = String(fd.get(k) ?? "").trim();
  return v === "" ? null : v;
}
export function obrig(fd: FormData, k: string, rotulo: string): string {
  const v = txt(fd, k);
  if (!v) throw new ErroForm(`Preencha: ${rotulo}.`);
  return v;
}
/** Aceita "1.234,56", "1234.56", "R$ 1.234,56". */
export function valor(fd: FormData, k: string): number | null {
  const v = txt(fd, k);
  if (v == null) return null;
  return paraNumero(v);
}
export function paraNumero(v: string | number | null | undefined): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = v.replace(/[R$\s%]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export function inteiro(fd: FormData, k: string): number | null {
  const n = valor(fd, k);
  return n == null ? null : Math.round(n);
}
export function dataISO(fd: FormData, k: string): string | null {
  const v = txt(fd, k);
  if (!v) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}
export class ErroForm extends Error {}
export type EstadoAcao = { erro?: string; ok?: string } | undefined;

export async function tratar(fn: () => Promise<void | string>): Promise<EstadoAcao> {
  try {
    const r = await fn();
    return r ? { ok: r } : undefined;
  } catch (e) {
    if (e instanceof ErroForm) return { erro: e.message };
    // redirect() do Next lança um erro especial que precisa seguir adiante
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
    console.error(e);
    return { erro: "Não foi possível salvar. Tente de novo." };
  }
}
