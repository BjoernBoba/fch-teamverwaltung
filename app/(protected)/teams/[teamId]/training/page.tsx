// =============================================================
// app/(protected)/teams/[teamId]/training/page.tsx – Trainingsübersicht
// =============================================================
// Zeigt alle Trainingseinheiten des Teams (neueste zuerst).
// Trainer können neue Einheiten anlegen.

import { notFound } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import TrainingsListe from "@/components/teams/TrainingsListe";

type Props = { params: Promise<{ teamId: string }> };

export default async function TrainingSeite({ params }: Props) {
  const { teamId: teamIdStr } = await params;
  const teamId = parseInt(teamIdStr, 10);
  if (isNaN(teamId)) notFound();

  const session = await auth();
  const istAdmin = session?.user.istAdmin ?? false;
  const nutzerId = parseInt(session?.user.id ?? "0", 10);

  // Schreibrecht prüfen
  let kannSchreiben = istAdmin;
  if (!istAdmin) {
    const recht = await prisma.teamRecht.findUnique({
      where: { nutzerId_teamId: { nutzerId, teamId } },
    });
    kannSchreiben = recht?.kannSchreiben ?? false;
  }

  // Alle Trainingseinheiten des Teams laden (neueste zuerst)
  // Anwesenheitszahl + Schwerpunkte + Techniken für die Übersicht mitzählen
  const einheiten = await prisma.trainingseinheit.findMany({
    where: { teamId },
    orderBy: [{ datum: "desc" }, { uhrzeit: "desc" }],
    include: {
      _count: { select: { anwesenheiten: true, gaeste: true } },
      schwerpunkte: {
        include: {
          schwerpunkt: {
            select: { id: true, bezeichnung: true, farbe: true, teamId: true },
          },
        },
      },
      techniken: {
        include: {
          technik: {
            select: { id: true, bezeichnung: true, farbe: true, teamId: true },
          },
        },
      },
    },
  });

  // TeamSpieler mit inaktivAb laden – für korrekten Nenner in der Anwesenheitsquote
  const teamSpielerRoh = await prisma.teamSpieler.findMany({
    where: { teamId },
    select: { spielerId: true, inaktivAb: true },
  });
  const spielerAnzahl = teamSpielerRoh.length;
  // Nur Spieler mit gesetztem inaktivAb weitergeben (inaktivAb-Daten sind Date-Objekte)
  const inaktivInfo = teamSpielerRoh
    .filter(ts => ts.inaktivAb !== null)
    .map(ts => ({ spielerId: ts.spielerId, inaktivAb: ts.inaktivAb! }));

  return (
    <TrainingsListe
      teamId={teamId}
      einheiten={einheiten}
      spielerAnzahl={spielerAnzahl}
      inaktivInfo={inaktivInfo}
      kannSchreiben={kannSchreiben}
    />
  );
}
