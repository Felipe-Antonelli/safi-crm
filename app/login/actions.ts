"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { q, q1 } from "@/lib/db";
import { criarSessao, encerrarSessao } from "@/lib/auth";

export type EstadoForm = { erro?: string } | undefined;

export async function entrar(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const senha = String(fd.get("senha") ?? "");
  const u = await q1<{ id: number; nome: string; email: string; senha_hash: string }>(
    "SELECT id, nome, email, senha_hash FROM usuarios WHERE email = $1",
    [email],
  );
  if (!u || !(await bcrypt.compare(senha, u.senha_hash))) {
    return { erro: "E-mail ou senha incorretos." };
  }
  await criarSessao({ id: u.id, nome: u.nome, email: u.email });
  redirect("/");
}

export async function criarPrimeiroUsuario(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const [{ total }] = await q<{ total: number }>("SELECT count(*)::int AS total FROM usuarios");
  if (total > 0) return { erro: "O primeiro acesso já foi feito. Entre com seu e-mail e senha." };
  const nome = String(fd.get("nome") ?? "").trim();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const senha = String(fd.get("senha") ?? "");
  if (!nome || !email.includes("@")) return { erro: "Preencha nome e e-mail." };
  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  const hash = await bcrypt.hash(senha, 10);
  const [u] = await q<{ id: number }>(
    "INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, $2, $3) RETURNING id",
    [nome, email, hash],
  );
  await criarSessao({ id: u.id, nome, email });
  redirect("/");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}
