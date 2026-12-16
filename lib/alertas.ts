import "server-only";
import { q } from "./db";
import { hojeISO, somarDias } from "./format";

export type Alerta = { tipo: "vencimento" | "aniversario" | "followup" | "tarefa"; titulo: string; detalhe: string; href: string; urgente: boolean };

export async function buscarAlertas(): Promise<Alerta[]> {
  const hoje = hojeISO();
  const em15 = somarDias(hoje, 15);
  const ha15 = somarDias(hoje, -15);
  const amanha = somarDias(hoje, 1);

  const [venc, aniv, follow, tarefas] = await Promise.all([
    q<{ id: number; cliente_id: number; nome: string; ramo: string; fim: string }>(
      `SELECT s.id, s.cliente_id, c.nome, s.ramo, s.fim::text AS fim
         FROM seguros s JOIN clientes c ON c.id = s.cliente_id
        WHERE s.status = 'ativo' AND s.fim BETWEEN $1 AND $2
        ORDER BY s.fim`,
      [ha15, em15],
    ),
    q<{ id: number; nome: string; nascimento: string }>(
      `SELECT id, nome, nascimento::text AS nascimento FROM clientes
        WHERE nascimento IS NOT NULL AND to_char(nascimento, 'MM-DD') IN ($1, $2)`,
      [hoje.slice(5), amanha.slice(5)],
    ),
    q<{ id: number; nome: string; proximo_contato: string }>(
      `SELECT ct.id, COALESCE(c.nome, ct.contato_nome, 'Cotação') AS nome, ct.proximo_contato::text AS proximo_contato
         FROM cotacoes ct LEFT JOIN clientes c ON c.id = ct.cliente_id
        WHERE ct.status IN ('nova','proposta','followup') AND ct.proximo_contato <= $1
        ORDER BY ct.proximo_contato`,
      [hoje],
    ),
    q<{ id: number; titulo: string; data: string }>(
      `SELECT id, titulo, data::text AS data FROM tarefas WHERE NOT feita AND data <= $1 ORDER BY data`,
      [hoje],
    ),
  ]);

  const out: Alerta[] = [];
  for (const t of tarefas)
    out.push({ tipo: "tarefa", titulo: t.titulo, detalhe: t.data < hoje ? "Tarefa atrasada" : "Tarefa para hoje", href: "/lembretes", urgente: t.data < hoje });
  for (const f of follow)
    out.push({ tipo: "followup", titulo: `Retornar: ${f.nome}`, detalhe: f.proximo_contato < hoje ? "Follow-up atrasado" : "Follow-up para hoje", href: `/cotacoes?abrir=${f.id}`, urgente: f.proximo_contato < hoje });
  for (const v of venc)
    out.push({
      tipo: "vencimento",
      titulo: `${v.nome} · ${v.ramo}`,
      detalhe: v.fim < hoje ? `Venceu em ${v.fim.split("-").reverse().join("/")} — renovar` : `Vence em ${v.fim.split("-").reverse().join("/")}`,
      href: `/clientes/${v.cliente_id}`,
      urgente: v.fim <= somarDias(hoje, 7),
    });
  for (const a of aniv)
    out.push({ tipo: "aniversario", titulo: `Aniversário: ${a.nome}`, detalhe: a.nascimento.slice(5) === hoje.slice(5) ? "É hoje!" : "É amanhã", href: `/clientes/${a.id}`, urgente: false });
  return out;
}
