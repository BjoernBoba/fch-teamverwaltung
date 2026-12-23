// =============================================================
// app/(protected)/teams/[teamId]/auswertung/page.tsx
// =============================================================
// Server Component: Lädt alle für die Auswertung benötigten Daten
// und reicht sie an die drei Widget-Dateien weiter.

import { notFound } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import SpielAuswertung    from "@/components/teams/auswertung/SpielAuswertung";
import SpielerAuswertung  from "@/components/teams/auswertung/SpielerAuswertung";
import TrainingsAuswertung from "@/components/teams/auswertung/TrainingsAuswertung";

type Props = { params: Promise<{ teamId: string }> };

export default async function AuswertungSeite({ params }: Props) {
  const { teamId: teamIdStr } = await params;
  const teamId = parseInt(teamIdStr, 10);
  if (isNaN(teamId)) notFound();

  // Zugriffsprüfung (analog zu anderen Team-Seiten)
  const session = await auth();
  const istAdmin = session?.user.istAdmin ?? false;
  const nutzerId = parseInt(session?.user.id ?? "0", 10);

  if (!istAdmin) {
    const recht = await prisma.teamRecht.findUnique({
      where: { nutzerId_teamId: { nutzerId, teamId } },
    });
    if (!recht) notFound();
  }

  // Alle Daten parallel laden
  const [spiele, trainingseinheiten, teamSpielerRoh] = await Promise.all([

    // Spiele mit Toren, Teilnahmen und Platzverweisen
    prisma.spiel.findMany({
      where: { teamId },
      orderBy: [{ datum: "asc" }, { uhrzeit: "asc" }],
      include: {
        tore: {
          include: {
            spieler:          { select: { id: true, vorname: true, nachname: true } },
            vorlagenSpieler:  { select: { id: true, vorname: true, nachname: true } },
          },
          orderBy: { minute: "asc" },
        },
        teilnahmen: {
          include: {
            spieler: { select: { id: true, vorname: true, nachname: true } },
          },
        },
        platzverweise: {
          include: {
            spieler: { select: { id: true, vorname: true, nachname: true } },
          },
          orderBy: { minute: "asc" },
        },
      },
    }),

    // Trainingseinheiten mit Anwesenheiten und Gästezählern — nur bereits absolvierte
    prisma.trainingseinheit.findMany({
      where: { teamId, datum: { lte: new Date() } },
      orderBy: [{ datum: "asc" }],
      include: {
        anwesenheiten: {
          include: {
            spieler: { select: { id: true, vorname: true, nachname: true } },
          },
        },
        gaeste: { select: { id: true } },
      },
    }),

    // Aktuelle Teamkader für "ehemaliger Spieler"-Erkennung
    prisma.teamSpieler.findMany({
      where: { teamId },
      include: {
        spieler: { select: { id: true, vorname: true, nachname: true } },
      },
    }),
  ]);

  // Gastspieler ermitteln: Spieler in Teilnahmen die NICHT zum Team gehören,
  // aber aktuell in einem anderen Team registriert sind.
  const aktiveTeamIds = new Set(teamSpielerRoh.map(ts => ts.spieler.id));
  const teilnehmerIds = [...new Set(spiele.flatMap(s => s.teilnahmen.map(t => t.spielerId)))];
  const nichtAktiveTeilnehmer = teilnehmerIds.filter(id => !aktiveTeamIds.has(id));

  let gastIdsArr: number[] = [];
  if (nichtAktiveTeilnehmer.length > 0) {
    const gastEintraege = await prisma.teamSpieler.findMany({
      where: { spielerId: { in: nichtAktiveTeilnehmer } },
      select: { spielerId: true },
    });
    gastIdsArr = [...new Set(gastEintraege.map(ts => ts.spielerId))];
  }

  // Inaktive Spieler (inaktivAb gesetzt und heute oder früher): für "ehem."-Markierung
  const heute = new Date();
  heute.setHours(0, 0, 0, 0);
  const inaktivIdsArr = teamSpielerRoh
    .filter(ts => ts.inaktivAb && new Date(ts.inaktivAb) <= heute)
    .map(ts => ts.spieler.id);

  // inaktivAb pro Spieler – für Trainingsbeteiligung-Auswertung (Nenner filtern)
  const inaktivInfo = teamSpielerRoh
    .filter(ts => ts.inaktivAb !== null)
    .map(ts => ({ spielerId: ts.spieler.id, inaktivAb: ts.inaktivAb! }));

  const teamSpieler = teamSpielerRoh;

  return (
    <div className="space-y-6">
      {/* Spiel-Widgets: Saisonbilanz, Letzte/Nächste Spiele, Spieltyp, Torminuten */}
      <SpielAuswertung spiele={spiele} teamId={teamId} />

      {/* Spieler-Widgets: Topscorer, Einsatz, Platzverweise */}
      <SpielerAuswertung spiele={spiele} teamSpieler={teamSpieler} gastIds={gastIdsArr} inaktivIds={inaktivIdsArr} teamId={teamId} />

      {/* Trainings-Widgets: Verlauf, Beteiligung pro Spieler */}
      <TrainingsAuswertung einheiten={trainingseinheiten} teamSpielerAnzahl={teamSpieler.length} inaktivInfo={inaktivInfo} teamId={teamId} />
    </div>
  );
}
