// =============================================================
// app/(protected)/teams/[teamId]/training/[trainingseinheitId]/page.tsx
// =============================================================
// Detailansicht einer Trainingseinheit: Stammdaten, Anwesenheit, Schwerpunkte.

import { notFound } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import TrainingsDetail from "@/components/teams/TrainingsDetail";

type Props = {
  params: Promise<{ teamId: string; trainingseinheitId: string }>;
};

export default async function TrainingsDetailSeite({ params }: Props) {
  const { teamId: teamIdStr, trainingseinheitId: einheitIdStr } = await params;
  const teamId = parseInt(teamIdStr, 10);
  const einheitId = parseInt(einheitIdStr, 10);
  if (isNaN(teamId) || isNaN(einheitId)) notFound();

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

  // Trainingseinheit laden
  const einheit = await prisma.trainingseinheit.findUnique({
    where: { id: einheitId },
    include: {
      anwesenheiten: { select: { spielerId: true } },
      schwerpunkte:  { select: { schwerpunktId: true } },
      techniken:     { select: { technikId: true } },
      gaeste: {
        include: {
          spieler: {
            select: {
              id: true, vorname: true, nachname: true,
              teams: { include: { team: { select: { bezeichnung: true } } } },
            },
          },
        },
        orderBy: { id: "asc" },
      },
    },
  });
  if (!einheit || einheit.teamId !== teamId) notFound();

  // Alle Spieler des Teams, die zum Datum der Einheit noch aktiv waren
  // (inaktivAb null = aktiv, oder inaktivAb liegt nach dem Trainingstag)
  const spieler = await prisma.spieler.findMany({
    where: {
      teams: {
        some: {
          teamId,
          OR: [
            { inaktivAb: null },
            { inaktivAb: { gt: einheit.datum } },
          ],
        },
      },
    },
    orderBy: [{ nachname: "asc" }, { vorname: "asc" }],
  });

  // Alle Schwerpunkte: globale Spielphasen + teamspezifische Taktik-Schwerpunkte
  const schwerpunkte = await prisma.trainingsschwerpunkt.findMany({
    where: { OR: [{ teamId: null }, { teamId }] },
    orderBy: { bezeichnung: "asc" },
  });

  // Technische Schwerpunkte des Teams
  const techniken = await prisma.technik.findMany({
    where: { teamId },
    orderBy: { bezeichnung: "asc" },
  });

  // Spieler aus anderen Teams (für Gast-Hinzufügen – Fall 1)
  const andereSpieler = await prisma.spieler.findMany({
    where: {
      AND: [
        { teams: { none: { teamId } } },   // nicht im aktuellen Team
        { teams: { some: {} } },            // aber in mindestens einem anderen Team
      ],
    },
    select: {
      id: true, vorname: true, nachname: true,
      teams: { include: { team: { select: { bezeichnung: true } } } },
    },
    orderBy: [{ nachname: "asc" }, { vorname: "asc" }],
  });

  return (
    <TrainingsDetail
      teamId={teamId}
      einheit={einheit}
      anwesendeIds={einheit.anwesenheiten.map((a) => a.spielerId)}
      aktiveSchwerpunktIds={einheit.schwerpunkte.map((s) => s.schwerpunktId)}
      aktiveTechnikIds={einheit.techniken.map((t) => t.technikId)}
      inhaltsnotizen={einheit.inhaltsnotizen}
      istKleinspielformen={einheit.istKleinspielformen}
      spieler={spieler}
      schwerpunkte={schwerpunkte}
      techniken={techniken}
      gaeste={einheit.gaeste}
      andereSpieler={andereSpieler}
      kannSchreiben={kannSchreiben}
    />
  );
}
