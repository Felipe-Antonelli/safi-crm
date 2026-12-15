import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { AuthCard } from "@/components/AuthCard";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  const [{ total }] = await q<{ total: number }>("SELECT count(*)::int AS total FROM usuarios");
  if (total === 0) redirect("/primeiro-acesso");
  return (
    <AuthCard titulo="Entrar no CRM" subtitulo="Use seu e-mail e senha da SAFI.">
      <LoginForm />
    </AuthCard>
  );
}
