// =============================================================
// app/(protected)/teams/[teamId]/spieler/[spielerId]/page.tsx
// =============================================================
// Server Component: Lädt alle Daten eines Spielers und reicht sie
// an die Client-Komponente SpielerDetailSeite weiter.

import { notFound } from "next/navigation";
import { auth }     from "@/auth";
import prisma       from "@/lib/prisma";
import SpielerDetailSeite from "@/components/teams/spieler/SpielerDetailSeite";

type Props = { params: Promise<{ teamId: string; spielerId: string }> };

export default async function SpielerDetailPage({ params }: Props) {
  const { teamId: teamIdStr, spielerId: spielerIdStr } = await params;
  const teamId   = parseInt(teamIdStr, 10);
  const spielerId = parseInt(spielerIdStr, 10);
  if (isNaN(teamId) || isNaN(spielerId)) notFound();

  // Zugriffscheck (analog zu anderen Team-Seiten)
  const session  = await auth();
  const istAdmin = session?.user.istAdmin ?? false;
  const nutzerId = parseInt(session?.user.id ?? "0", 10);

  if (!istAdmin) {
    const recht = await prisma.teamRecht.findUnique({
      where: { nutzerId_teamId: { nutzerId, teamId } },
    });
    if (!recht) notFound();
  }

  // Alle Daten parallel laden
  const [spieler, spiele, trainings, teamSpielerEintrag, andereTeamSpiele, andereTeamTrainings] = await Promise.all([

    // Spieler-Stammdaten inkl. Positionen
    prisma.spieler.findUnique({
      where: { id: spielerId },
      include: {
        positionen: {
          include: {
            position: { select: { id: true, bezeichnung: true, reihenfolge: true } },
          },
          orderBy: { prioritaet: "asc" },
        },
      },
    }),

    // Alle Spiele des Teams – nur die für diesen Spieler relevanten Relationen
    prisma.spiel.findMany({
      where: { teamId },
      orderBy: [{ datum: "asc" }, { uhrzeit: "asc" }],
      select: {
        id:          true,
        datum:       true,
        gegner:      true,
        istHeimspiel: true,
        spielTyp:    true,
        toreHeim:    true,
        toreGast:    true,
        dauerMinuten: true,
        // Nur Teilnahme dieses Spielers
        teilnahmen: {
          where: { spielerId },
          select: { einsatzStatus: true, einsatzMinuten: true },
        },
        // Nur Tore bei denen dieser Spieler Torschütze oder Vorlagengeber war
        tore: {
          where: { OR: [{ spielerId }, { vorlagenSpielerId: spielerId }] },
          select: { id: true, spielerId: true, vorlagenSpielerId: true, istEigentor: true },
        },
        // Nur Platzverweise dieses Spielers
        platzverweise: {
          where: { spielerId },
          select: { id: true, typ: true, minute: true },
        },
      },
    }),

    // Trainingseinheiten des Teams – nur Anwesenheit dieses Spielers (nur absolvierte)
    prisma.trainingseinheit.findMany({
      where: { teamId, datum: { lte: new Date() } },
      orderBy: { datum: "asc" },
      select: {
        id:    true,
        datum: true,
        anwesenheiten: {
          where: { spielerId },
          select: { spielerId: true },
        },
      },
    }),

    // Prüfen ob Spieler noch aktiv im Team (für "ehem."-Kennzeichnung)
    prisma.teamSpieler.findFirst({
      where: { teamId, spielerId },
      select: { spielerId: true },
    }),

    // Spiele in anderen Teams — nur Einträge wo der Spieler eine Teilnahme hatte
    prisma.spielTeilnahme.findMany({
      where: {
        spielerId,
        spiel: { teamId: { not: teamId } },
      },
      select: {
        einsatzStatus:  true,
        einsatzMinuten: true,
        spiel: {
          select: {
            id:          true,
            datum:       true,
            gegner:      true,
            istHeimspiel: true,
            spielTyp:    true,
            toreHeim:    true,
            toreGast:    true,
            teamId:      true,
            team:        { select: { id: true, bezeichnung: true } },
            // Tore und Vorlagen dieses Spielers in diesem Spiel
            tore: {
              where: { OR: [{ spielerId }, { vorlagenSpielerId: spielerId }] },
              select: { id: true, spielerId: true, vorlagenSpielerId: true, istEigentor: true },
            },
          },
        },
      },
      orderBy: { spiel: { datum: "desc" } },
    }),

    // Trainingseinheiten anderer Teams — nur Einheiten wo der Spieler als Gast anwesend war
    prisma.trainingseinheit.findMany({
      where: {
        teamId: { not: teamId },
        gaeste: { some: { spielerId } },   // Gast-Relation, nicht Anwesenheit (Stammspieler)
      },
      select: {
        id:          true,
        datum:       true,
        uhrzeit:     true,
        ort:         true,
        dauerMinuten: true,
        teamId:      true,
        team:        { select: { id: true, bezeichnung: true } },
      },
      orderBy: { datum: "desc" },
    }),
  ]);

  if (!spieler) notFound();

  return (
    <SpielerDetailSeite
      spieler={spieler}
      spiele={spiele}
      trainings={trainings}
      teamId={teamId}
      istAktiv={teamSpielerEintrag !== null}
      andereTeamSpiele={andereTeamSpiele}
      andereTeamTrainings={andereTeamTrainings}
    />
  );
}
