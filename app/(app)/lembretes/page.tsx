import Link from "next/link";
import { Cake, Check, ClipboardList, FileText, ListChecks, RefreshCw, Trash2 } from "lucide-react";
import clsx from "clsx";
import { q } from "@/lib/db";
import { data, dinheiro, diaMes, diasAteAniversario, diasEntre, hojeISO, linkWhats, somarDias } from "@/lib/format";
import { listarClientesOpcoes } from "@/lib/opcoes";
import { PageHeader, Vazio } from "@/components/ui";
import { FormAcao } from "@/components/FormAcao";
import { SubmitButton } from "@/components/SubmitButton";
import { WhatsIcon } from "@/components/WhatsIcon";
import { alternarTarefa, criarTarefa, excluirTarefa } from "./actions";

export const metadata = { title: "Lembretes" };

export default async function Lembretes() {
  const hoje = hojeISO();
  const [todosNasc, vencimentos, followups, tarefas, feitas, clientes] = await Promise.all([
    q<{ id: number; nome: string; telefone: string | null; nascimento: string }>(
      "SELECT id, nome, telefone, nascimento::text AS nascimento FROM clientes WHERE nascimento IS NOT NULL",
    ),
    q<{ id: number; cliente_id: number; nome: string; telefone: string | null; ramo: string; parceiro: string | null; fim: string; premio: string }>(
      `SELECT s.id, s.cliente_id, c.nome, c.telefone, s.ramo, p.nome AS parceiro, s.fim::text AS fim, s.premio::text AS premio
         FROM seguros s JOIN clientes c ON c.id = s.cliente_id LEFT JOIN parceiros p ON p.id = s.parceiro_id
        WHERE s.status = 'ativo' AND s.fim BETWEEN $1 AND $2 ORDER BY s.fim`,
      [somarDias(hoje, -60), somarDias(hoje, 60)],
    ),
    q<{ id: number; nome: string; ramo: string | null; proximo_contato: string }>(
      `SELECT ct.id, COALESCE(c.nome, ct.contato_nome, 'Cotação') AS nome, ct.ramo, ct.proximo_contato::text AS proximo_contato
         FROM cotacoes ct LEFT JOIN clientes c ON c.id = ct.cliente_id
        WHERE ct.status IN ('nova','proposta','followup') AND ct.proximo_contato <= $1 ORDER BY ct.proximo_contato`,
      [somarDias(hoje, 7)],
    ),
    q<{ id: number; titulo: string; data: string; tipo: string; cliente_id: number | null; cliente: string | null }>(
      `SELECT t.id, t.titulo, t.data::text AS data, t.tipo, t.cliente_id, c.nome AS cliente
         FROM tarefas t LEFT JOIN clientes c ON c.id = t.cliente_id WHERE NOT t.feita ORDER BY t.data, t.id`,
    ),
    q<{ id: number; titulo: string; data: string }>(
      `SELECT id, titulo, data::text AS data FROM tarefas WHERE feita ORDER BY data DESC, id DESC LIMIT 10`,
    ),
    listarClientesOpcoes(),
  ]);

  const aniversarios = todosNasc
    .map((c) => ({ ...c, dias: diasAteAniversario(c.nascimento, hoje) }))
    .filter((c) => c.dias <= 30)
    .sort((a, b) => a.dias - b.dias);
  return (
    <>
      <PageHeader titulo="Lembretes" sub="Aniversários, renovações, retornos de cotação e o que mais você precisa lembrar." />

      <div className="grid gap-5 xl:grid-cols-2 [&>*]:min-w-0">
        <section className="card">
          <div className="card-head">
            <h2 className="card-title"><RefreshCw className="h-4 w-4 text-safi-orange" /> Renovações (60 dias) e vencidos</h2>
            <span className="text-xs text-safi-muted">{vencimentos.length}</span>
          </div>
          {vencimentos.length === 0 ? (
            <Vazio>Nenhum seguro vencendo nos próximos 60 dias.</Vazio>
          ) : (
            <ul>
              {vencimentos.map((v) => {
                const dias = diasEntre(hoje, v.fim);
                const w = linkWhats(v.telefone, `Olá, ${v.nome.split(" ")[0]}! Tudo bem? Seu seguro ${v.ramo.toLowerCase()} vence em ${data(v.fim)}. Já posso preparar a renovação para você?`);
                return (
                  <li key={v.id} className="flex items-center gap-3 border-t border-safi-line px-5 py-3.5 first:border-t-0">
                    <span className={clsx("w-14 shrink-0 rounded-md border px-1.5 py-1 text-center text-xs font-bold", dias < 0 ? "border-red-200 bg-red-50 text-red-700" : dias <= 15 ? "border-amber-200 bg-amber-50 text-amber-800" : "border-safi-line")}>
                      {dias < 0 ? `-${-dias}d` : `${dias}d`}
                    </span>
                    <Link href={`/clientes/${v.cliente_id}`} className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{v.nome}</p>
                      <p className="truncate text-xs text-safi-muted">{v.ramo} · {v.parceiro ?? "—"} · vence {data(v.fim)} · {dinheiro(v.premio)}</p>
                    </Link>
                    {w && <a href={w} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50" aria-label="WhatsApp"><WhatsIcon className="h-4 w-4" /></a>}
                    <Link href={`/seguros/novo?renovar=${v.id}`} className="btn-ghost btn-sm">Renovar</Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section className="card">
            <div className="card-head">
              <h2 className="card-title"><Cake className="h-4 w-4 text-safi-orange" /> Aniversários nos próximos 30 dias</h2>
              <span className="text-xs text-safi-muted">{aniversarios.length}</span>
            </div>
            {aniversarios.length === 0 ? (
              <Vazio>Ninguém nos próximos 30 dias. Cadastre a data de nascimento dos clientes pra aparecer aqui.</Vazio>
            ) : (
              <ul>
                {aniversarios.map((a) => {
                  const w = linkWhats(a.telefone, `Feliz aniversário, ${a.nome.split(" ")[0]}! 🎉 A equipe da SAFI Corretora deseja muita saúde e um ano incrível!`);
                  return (
                    <li key={a.id} className="flex items-center gap-3 border-t border-safi-line px-5 py-3 first:border-t-0">
                      <span className={clsx("w-14 shrink-0 rounded-md border px-1.5 py-1 text-center text-xs font-bold", a.dias === 0 ? "border-safi-orange bg-safi-orange text-safi-navy" : "border-safi-line")}>
                        {a.dias === 0 ? "hoje" : diaMes(a.nascimento)}
                      </span>
                      <Link href={`/clientes/${a.id}`} className="min-w-0 flex-1 truncate font-semibold">{a.nome}</Link>
                      {w && <a href={w} target="_blank" rel="noopener noreferrer" className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50" aria-label="Enviar parabéns"><WhatsIcon className="h-4 w-4" /></a>}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title"><ClipboardList className="h-4 w-4 text-safi-orange" /> Retornos de cotação (até 7 dias)</h2>
              <span className="text-xs text-safi-muted">{followups.length}</span>
            </div>
            {followups.length === 0 ? (
              <Vazio>Nenhum retorno agendado.</Vazio>
            ) : (
              <ul>
                {followups.map((f) => (
                  <li key={f.id} className="border-t border-safi-line first:border-t-0">
                    <Link href={`/cotacoes?abrir=${f.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-safi-gray/60">
                      <span className={clsx("w-14 shrink-0 rounded-md border px-1.5 py-1 text-center text-xs font-bold", f.proximo_contato < hoje ? "border-red-200 bg-red-50 text-red-700" : f.proximo_contato === hoje ? "border-amber-200 bg-amber-50 text-amber-800" : "border-safi-line")}>
                        {f.proximo_contato === hoje ? "hoje" : diaMes(f.proximo_contato)}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{f.nome}</span>
                      <span className="text-xs text-safi-muted">{f.ramo ?? ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="card mt-5">
        <div className="card-head">
          <h2 className="card-title"><ListChecks className="h-4 w-4 text-safi-orange" /> Tarefas</h2>
          <span className="text-xs text-safi-muted">{tarefas.length} pendente(s)</span>
        </div>
        <div className="border-b border-safi-line p-4">
          <FormAcao acao={criarTarefa}>
            <div className="grid gap-2 md:grid-cols-[1fr_220px_160px_140px_auto]">
              <input name="titulo" required placeholder="O que precisa lembrar?" className="input" />
              <select name="cliente_id" className="input" defaultValue="">
                <option value="">Sem cliente</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
              <input name="data" type="date" required defaultValue={hoje} className="input" />
              <select name="tipo" className="input">
                <option value="tarefa">Tarefa</option>
                <option value="ligacao">Ligação</option>
                <option value="visita">Visita</option>
                <option value="documento">Documento</option>
              </select>
              <SubmitButton pendente="...">Criar</SubmitButton>
            </div>
          </FormAcao>
        </div>
        {tarefas.length === 0 ? (
          <Vazio>Nenhuma tarefa pendente.</Vazio>
        ) : (
          <ul>
            {tarefas.map((t) => (
              <li key={t.id} className="flex items-center gap-3 border-t border-safi-line px-5 py-3 first:border-t-0">
                <form action={alternarTarefa}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="flex h-5 w-5 items-center justify-center rounded border-2 border-safi-line hover:border-safi-orange" aria-label="Marcar como feita" />
                </form>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.titulo}</p>
                  <p className="text-xs text-safi-muted">
                    <span className={clsx(t.data < hoje && "font-semibold text-red-700", t.data === hoje && "font-semibold text-amber-700")}>
                      {t.data === hoje ? "Hoje" : data(t.data)}
                    </span>
                    {" · "}<span className="capitalize">{t.tipo}</span>
                    {t.cliente && <> · <Link href={`/clientes/${t.cliente_id}`} className="underline">{t.cliente}</Link></>}
                  </p>
                </div>
                <form action={excluirTarefa}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700" aria-label="Excluir"><Trash2 className="h-4 w-4" /></button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {feitas.length > 0 && (
          <details className="border-t border-safi-line px-5 py-3">
            <summary className="cursor-pointer text-xs font-semibold text-safi-muted">Concluídas recentemente</summary>
            <ul className="mt-2 space-y-1.5">
              {feitas.map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-sm text-safi-muted">
                  <form action={alternarTarefa}>
                    <input type="hidden" name="id" value={t.id} />
                    <button className="flex h-5 w-5 items-center justify-center rounded bg-emerald-600 text-white" aria-label="Desmarcar"><Check className="h-3.5 w-3.5" /></button>
                  </form>
                  <span className="line-through">{t.titulo}</span> <span className="text-xs">({data(t.data)})</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-safi-muted"><FileText className="h-3.5 w-3.5" /> O sininho no topo mostra o que vence ou precisa de retorno hoje.</p>
    </>
  );
}
