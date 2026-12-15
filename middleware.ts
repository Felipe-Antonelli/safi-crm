import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const PUBLICAS = ["/login", "/primeiro-acesso"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLICAS.some((p) => pathname.startsWith(p))) return NextResponse.next();

  const token = req.cookies.get("safi_sessao")?.value;
  if (token) {
    try {
      const s = process.env.AUTH_SECRET ?? "segredo-local-apenas-para-testes";
      await jwtVerify(token, new TextEncoder().encode(s));
      return NextResponse.next();
    } catch {
      /* token inválido: segue para o login */
    }
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|icon.png|escudo|.*\\.svg$).*)"],
};
