// =============================================================
// app/(protected)/admin/saisons/page.tsx – Admin: Saisons & Teams
// =============================================================
// Server Component: lädt alle Saisons mit ihren Teams aus der DB.
// Nur Admins dürfen diese Seite sehen – andere werden zum Dashboard weitergeleitet.

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import SaisonListe from "@/components/admin/SaisonListe";

export default async function SaisonsSeite() {
  const session = await auth();

  // Zugriffsschutz: nur Admins dürfen diese Seite sehen
  if (!session?.user.istAdmin) {
    redirect("/dashboard");
  }

  // Alle Saisons mit Teams laden, neueste zuerst (nach Startjahr absteigend)
  const saisons = await prisma.saison.findMany({
    orderBy: { startJahr: "desc" },
    include: {
      teams: {
        orderBy: { bezeichnung: "asc" }, // Teams alphabetisch sortieren
      },
    },
  });

  return (
    <div>
      {/* Seitenheader */}
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-wide text-[#2D3A3B] uppercase">
          Saisons & Teams
        </h1>
        <p className="text-gray-500 mt-1 text-sm font-[family-name:var(--font-inter)]">
          Verwalte Spieljahre und weise ihnen Teams zu.
        </p>
      </div>

      {/* Interaktive Saison-Liste (Client Component) */}
      <SaisonListe saisons={saisons} />
    </div>
  );
}
