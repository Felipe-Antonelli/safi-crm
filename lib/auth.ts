import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";

export const COOKIE = "safi_sessao";
const DURACAO_DIAS = 30;

export type Sessao = { id: number; nome: string; email: string };

function segredo() {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production" && (process.env.DATABASE_URL || process.env.POSTGRES_URL)) {
      throw new Error("Defina AUTH_SECRET nas variáveis de ambiente.");
    }
    return new TextEncoder().encode("segredo-local-apenas-para-testes");
  }
  return new TextEncoder().encode(s);
}

export async function criarSessao(u: Sessao) {
  const token = await new SignJWT({ nome: u.nome, email: u.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(u.id))
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_DIAS}d`)
    .sign(segredo());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_DIAS * 24 * 60 * 60,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(COOKIE);
}

export async function lerSessao(): Promise<Sessao | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, segredo());
    return { id: Number(payload.sub), nome: String(payload.nome), email: String(payload.email) };
  } catch {
    return null;
  }
}

/** Use no topo de páginas e ações: sem login, manda para /login. */
export async function exigirSessao(): Promise<Sessao> {
  const s = await lerSessao();
  if (!s) redirect("/login");
  return s;
}
