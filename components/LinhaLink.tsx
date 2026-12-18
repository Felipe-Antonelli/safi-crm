"use client";

import { useRouter } from "next/navigation";
import clsx from "clsx";

/** Linha de tabela inteira clicável (abre `href`), sem atrapalhar links e botões dentro dela. */
export function LinhaLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <tr
      className={clsx("cursor-pointer", className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button, input, select, textarea")) return;
        if (window.getSelection()?.toString()) return; // deixa selecionar/copiar texto
        if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
        else router.push(href);
      }}
      onMouseEnter={() => router.prefetch(href)}
    >
      {children}
    </tr>
  );
}
