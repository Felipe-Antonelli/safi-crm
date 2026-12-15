"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { q, q1 } from "@/lib/db";
import { exigirSessao } from "@/lib/auth";
import { ErroForm, obrig, tratar, type EstadoAcao } from "@/lib/form";

export async function criarUsuario(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  await exigirSessao();
  return tratar(async () => {
    const nome = obrig(fd, "nome", "nome");
    const email = obrig(fd, "email", "e-mail").toLowerCase();
    const senha = String(fd.get("senha") ?? "");
    if (senha.length < 8) throw new ErroForm("A senha precisa ter pelo menos 8 caracteres.");
    if (await q1("SELECT 1 FROM usuarios WHERE email = $1", [email])) throw new ErroForm("Já existe um usuário com esse e-mail.");
    await q("INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1,$2,$3)", [nome, email, await bcrypt.hash(senha, 10)]);
    revalidatePath("/configuracoes");
    return `Acesso criado para ${nome}. Passe o e-mail e a senha para a pessoa.`;
  });
}

export async function trocarSenha(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const s = await exigirSessao();
  return tratar(async () => {
    const atual = String(fd.get("atual") ?? "");
    const nova = String(fd.get("nova") ?? "");
    const u = await q1<{ senha_hash: string }>("SELECT senha_hash FROM usuarios WHERE id = $1", [s.id]);
    if (!u || !(await bcrypt.compare(atual, u.senha_hash))) throw new ErroForm("Senha atual incorreta.");
    if (nova.length < 8) throw new ErroForm("A nova senha precisa ter pelo menos 8 caracteres.");
    await q("UPDATE usuarios SET senha_hash = $1 WHERE id = $2", [await bcrypt.hash(nova, 10), s.id]);
    return "Senha alterada.";
  });
}

export async function removerUsuario(fd: FormData) {
  const s = await exigirSessao();
  const id = Number(fd.get("id"));
  if (id === s.id) return;
  await q("DELETE FROM usuarios WHERE id = $1", [id]);
  revalidatePath("/configuracoes");
}
