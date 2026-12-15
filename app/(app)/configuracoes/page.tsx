import { q } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { Campo, PageHeader } from "@/components/ui";
import { FormAcao } from "@/components/FormAcao";
import { SubmitButton } from "@/components/SubmitButton";
import { criarUsuario, removerUsuario, trocarSenha } from "./actions";

export const metadata = { title: "Configurações" };

export default async function Configuracoes() {
  const s = await exigirSessao();
  const usuarios = await q<{ id: number; nome: string; email: string; criado_em: string }>(
    "SELECT id, nome, email, to_char(criado_em, 'DD/MM/YYYY') AS criado_em FROM usuarios ORDER BY id",
  );
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader titulo="Configurações" />

      <section className="card">
        <div className="card-head"><h2 className="card-title">Quem acessa o CRM</h2></div>
        <ul>
          {usuarios.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 border-t border-safi-line px-5 py-3 first:border-t-0">
              <div>
                <p className="font-semibold">{u.nome} {u.id === s.id && <span className="text-xs font-normal text-safi-muted">(você)</span>}</p>
                <p className="text-xs text-safi-muted">{u.email} · desde {u.criado_em}</p>
              </div>
              {u.id !== s.id && (
                <form action={removerUsuario}>
                  <input type="hidden" name="id" value={u.id} />
                  <button className="btn-danger btn-sm">Remover acesso</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        <FormAcao acao={criarUsuario} className="border-t border-safi-line p-5">
          <p className="mb-3 text-sm font-semibold">Adicionar pessoa</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Nome"><input name="nome" required className="input" /></Campo>
            <Campo rotulo="E-mail"><input name="email" type="email" required className="input" /></Campo>
            <Campo rotulo="Senha inicial"><input name="senha" type="text" minLength={8} required autoComplete="off" className="input" /></Campo>
          </div>
          <div className="mt-3"><SubmitButton>Criar acesso</SubmitButton></div>
        </FormAcao>
      </section>

      <section className="card">
        <div className="card-head"><h2 className="card-title">Trocar minha senha</h2></div>
        <FormAcao acao={trocarSenha} className="p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Senha atual"><input name="atual" type="password" required autoComplete="current-password" className="input" /></Campo>
            <Campo rotulo="Nova senha"><input name="nova" type="password" minLength={8} required autoComplete="new-password" className="input" /></Campo>
          </div>
          <div className="mt-3"><SubmitButton>Alterar senha</SubmitButton></div>
        </FormAcao>
      </section>
    </div>
  );
}
