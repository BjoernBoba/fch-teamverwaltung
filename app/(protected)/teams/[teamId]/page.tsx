// =============================================================
// app/(protected)/teams/[teamId]/page.tsx – Spieler-Tab
// =============================================================
// Zeigt die Spielerliste des Teams. Header + Zugriffsprüfung
// erfolgen im übergeordneten layout.tsx.

import { notFound } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import SpielerListe from "@/components/teams/SpielerListe";

type Props = { params: Promise<{ teamId: string }> };

export default async function SpielerSeite({ params }: Props) {
  const { teamId: teamIdStr } = await params;
  const teamId = parseInt(teamIdStr, 10);
  if (isNaN(teamId)) notFound();

  const session = await auth();
  const istAdmin = session?.user.istAdmin ?? false;
  const nutzerId = parseInt(session?.user.id ?? "0", 10);

  // Spieler des Teams über TeamSpieler laden, damit inaktivAb verfügbar ist
  const teamSpielerRoh = await prisma.teamSpieler.findMany({
    where: { teamId },
    include: {
      spieler: { include: { positionen: { include: { position: true } } } },
    },
  });

  // inaktivAb in das Spieler-Objekt einfalten und nach Name sortieren
  const spieler = teamSpielerRoh
    .map(ts => ({ ...ts.spieler, inaktivAb: ts.inaktivAb }))
    .sort((a, b) => a.nachname.localeCompare(b.nachname, "de") || a.vorname.localeCompare(b.vorname, "de"));

  // Alle verfügbaren Positionen für Formulare
  const allePositionen = await prisma.position.findMany({
    orderBy: { reihenfolge: "asc" },
  });

  // Schreibrecht: Admin immer, sonst aus TeamRecht
  let kannSchreiben = istAdmin;
  if (!istAdmin) {
    const recht = await prisma.teamRecht.findUnique({
      where: { nutzerId_teamId: { nutzerId, teamId } },
    });
    kannSchreiben = recht?.kannSchreiben ?? false;
  }

  return (
    <div>
      {/* Spieleranzahl-Badge */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">
          {spieler.filter(s => !s.inaktivAb || s.inaktivAb > new Date()).length} aktive Spieler im Team
          {spieler.some(s => s.inaktivAb && s.inaktivAb <= new Date()) && (
            <span className="ml-2 text-gray-400">
              · {spieler.filter(s => s.inaktivAb && s.inaktivAb <= new Date()).length} inaktiv
            </span>
          )}
        </p>
      </div>

      <SpielerListe
        teamId={teamId}
        spieler={spieler}
        allePositionen={allePositionen}
        kannSchreiben={kannSchreiben}
      />
    </div>
  );
}
