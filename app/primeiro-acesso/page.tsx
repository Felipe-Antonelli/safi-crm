import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { AuthCard } from "@/components/AuthCard";
import { PrimeiroAcessoForm } from "./Form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Primeiro acesso" };

export default async function PrimeiroAcesso() {
  const [{ total }] = await q<{ total: number }>("SELECT count(*)::int AS total FROM usuarios");
  if (total > 0) redirect("/login");
  return (
    <AuthCard titulo="Primeiro acesso" subtitulo="Crie o usuário administrador do CRM. Depois você cadastra os outros em Configurações.">
      <PrimeiroAcessoForm />
    </AuthCard>
  );
}
