// =============================================================
// app/(protected)/teams/[teamId]/spiele/[spielId]/page.tsx
// =============================================================
// Detailansicht eines Spiels: Stammdaten, Ergebnis, Kader, Tore, Platzverweise.

import { notFound } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import SpielDetail from "@/components/teams/SpielDetail";

type Props = {
  params: Promise<{ teamId: string; spielId: string }>;
};

export default async function SpielDetailSeite({ params }: Props) {
  const { teamId: teamIdStr, spielId: spielIdStr } = await params;
  const teamId  = parseInt(teamIdStr, 10);
  const spielId = parseInt(spielIdStr, 10);
  if (isNaN(teamId) || isNaN(spielId)) notFound();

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

  // Spiel mit allen Relationen laden
  const spiel = await prisma.spiel.findUnique({
    where: { id: spielId },
    include: {
      team: { select: { bezeichnung: true } },
      teilnahmen: {
        include: { spieler: { select: { id: true, vorname: true, nachname: true, rueckennummer: true } } },
        orderBy: [{ einsatzStatus: "asc" }, { spieler: { nachname: "asc" } }],
      },
      tore: {
        include: {
          spieler:         { select: { id: true, vorname: true, nachname: true, rueckennummer: true } },
          vorlagenSpieler: { select: { id: true, vorname: true, nachname: true, rueckennummer: true } },
        },
        orderBy: [{ minute: "asc" }, { id: "asc" }],
      },
      platzverweise: {
        include: { spieler: { select: { id: true, vorname: true, nachname: true, rueckennummer: true } } },
        orderBy: [{ minute: "asc" }, { id: "asc" }],
      },
      auswechslungen: {
        include: {
          rausSpieler: { select: { id: true, vorname: true, nachname: true, rueckennummer: true } },
          reinSpieler: { select: { id: true, vorname: true, nachname: true, rueckennummer: true } },
        },
        orderBy: [{ minute: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!spiel || spiel.teamId !== teamId) notFound();

  // Spieler des Teams die zum Spieldatum noch aktiv waren (für Kader-Auswahl)
  const teamSpielerRaw = await prisma.spieler.findMany({
    where: {
      teams: {
        some: {
          teamId,
          OR: [
            { inaktivAb: null },
            { inaktivAb: { gt: spiel.datum } },
          ],
        },
      },
    },
    select: {
      id: true,
      vorname: true,
      nachname: true,
      rueckennummer: true,
      positionen: {
        where: { prioritaet: 1 },
        select: { position: { select: { bezeichnung: true } } },
      },
    },
    orderBy: [{ nachname: "asc" }, { vorname: "asc" }],
  });

  // Hauptposition in flaches Feld umwandeln
  const teamSpieler = teamSpielerRaw.map(s => ({
    id:            s.id,
    vorname:       s.vorname,
    nachname:      s.nachname,
    rueckennummer: s.rueckennummer,
    hauptposition: s.positionen[0]?.position.bezeichnung ?? null,
  }));

  // Spieler aus anderen Teams als Gastspieler-Kandidaten laden
  const teamSpielerIds = teamSpieler.map(s => s.id);
  const gastKandidatenRaw = await prisma.spieler.findMany({
    where: { id: { notIn: teamSpielerIds.length > 0 ? teamSpielerIds : [-1] } },
    select: {
      id: true,
      vorname: true,
      nachname: true,
      rueckennummer: true,
      positionen: {
        where: { prioritaet: 1 },
        select: { position: { select: { bezeichnung: true } } },
      },
    },
    orderBy: [{ nachname: "asc" }, { vorname: "asc" }],
  });

  const gastKandidaten = gastKandidatenRaw.map(s => ({
    id:            s.id,
    vorname:       s.vorname,
    nachname:      s.nachname,
    rueckennummer: s.rueckennummer,
    hauptposition: s.positionen[0]?.position.bezeichnung ?? null,
  }));

  return (
    <SpielDetail
      teamId={teamId}
      teamBezeichnung={spiel.team.bezeichnung}
      spiel={spiel}
      teamSpieler={teamSpieler}
      gastKandidaten={gastKandidaten}
      kannSchreiben={kannSchreiben}
    />
  );
}
