// =============================================================
// app/(protected)/admin/nutzer/page.tsx – Admin: Nutzerverwaltung
// =============================================================
// Server Component: lädt alle Nutzer mit Teamrechten und alle Teams.
// Nur Admins dürfen diese Seite sehen.

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import NutzerListe from "@/components/admin/NutzerListe";

export default async function NutzerSeite() {
  const session = await auth();

  // Zugriffsschutz: nur Admins
  if (!session?.user.istAdmin) {
    redirect("/dashboard");
  }

  // Alle Nutzer mit ihren Teamrechten laden (alphabetisch nach Nachname)
  const nutzer = await prisma.nutzer.findMany({
    orderBy: [{ nachname: "asc" }, { vorname: "asc" }],
    include: {
      teamRechte: {
        include: {
          team: {
            include: { saison: true }, // Saisonbezeichnung für die Anzeige
          },
        },
        orderBy: { team: { bezeichnung: "asc" } },
      },
    },
  });

  // Alle Teams für das Teamrechte-Formular (neueste Saison zuerst)
  const alleTeams = await prisma.team.findMany({
    orderBy: [{ saison: { startJahr: "desc" } }, { bezeichnung: "asc" }],
    include: { saison: true },
  });

  return (
    <div>
      {/* Seitenheader */}
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-wide text-[#2D3A3B] uppercase">
          Nutzerverwaltung
        </h1>
        <p className="text-gray-500 mt-1 text-sm">
          Lege Trainer-Accounts an und verwalte deren Teamzugänge.
        </p>
      </div>

      {/* Interaktive Nutzerliste (Client Component) */}
      <NutzerListe
        nutzer={nutzer}
        alleTeams={alleTeams}
        aktuelleNutzerId={parseInt(session.user.id ?? "0", 10)}
      />
    </div>
  );
}
