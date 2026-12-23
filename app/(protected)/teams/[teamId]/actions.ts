// =============================================================
// app/(protected)/teams/[teamId]/actions.ts – Server Actions
// =============================================================
// Datenbankoperationen für die Spielerverwaltung eines Teams.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

// Prüft ob der eingeloggte Nutzer auf das Team zugreifen darf.
// Admins dürfen immer, Trainer nur wenn sie ein Teamrecht haben.
async function teamZugriffPruefen(teamId: number) {
  const session = await auth();
  if (!session) throw new Error("Nicht eingeloggt.");

  const istAdmin = session.user.istAdmin ?? false;
  if (istAdmin) return session; // Admins haben immer Zugriff

  // Trainer: Schreibrecht prüfen
  const recht = await prisma.teamRecht.findUnique({
    where: {
      nutzerId_teamId: {
        nutzerId: parseInt(session.user.id ?? "0", 10),
        teamId,
      },
    },
  });

  if (!recht?.kannSchreiben) {
    throw new Error("Kein Schreibrecht für dieses Team.");
  }

  return session;
}

// =============================================================
// SPIELER ANLEGEN
// =============================================================

// Neuen Spieler anlegen und direkt dem Team zuordnen.
// Speichert auch Positionen und starken Fuß wenn angegeben.
export async function spielerAnlegen(teamId: number, formData: FormData) {
  await teamZugriffPruefen(teamId);

  const vorname      = formData.get("vorname")?.toString().trim();
  const nachname     = formData.get("nachname")?.toString().trim();
  const geburtsdatum = formData.get("geburtsdatum")?.toString();
  const rueckennummerRoh = formData.get("rueckennummer")?.toString().trim();
  const starkerFussRoh   = formData.get("starkerFuss")?.toString();

  if (!vorname || !nachname) return { fehler: "Vor- und Nachname sind Pflichtfelder." };
  if (!geburtsdatum) return { fehler: "Geburtsdatum ist ein Pflichtfeld." };

  const rueckennummer = rueckennummerRoh ? parseInt(rueckennummerRoh, 10) : null;
  if (rueckennummerRoh && isNaN(rueckennummer!)) {
    return { fehler: "Rückennummer muss eine Zahl sein." };
  }

  const gueltigeWerte = ["RECHTS", "LINKS", "BEIDFUESSIG"];
  const starkerFuss = starkerFussRoh && gueltigeWerte.includes(starkerFussRoh)
    ? (starkerFussRoh as "RECHTS" | "LINKS" | "BEIDFUESSIG")
    : null;

  // Positionen aus formData lesen (pos1, pos2, pos3)
  const positionIds: (number | null)[] = [1, 2, 3].map((i) => {
    const val = formData.get(`pos${i}`)?.toString();
    return val ? parseInt(val, 10) : null;
  });

  // Spieler anlegen und direkt mit dem Team verknüpfen
  const neuerSpieler = await prisma.spieler.create({
    data: {
      vorname,
      nachname,
      geburtsdatum: new Date(geburtsdatum),
      rueckennummer,
      starkerFuss,
      // Direkt TeamSpieler-Verknüpfung anlegen
      teams: { create: { teamId } },
    },
  });

  // Positionen speichern (nur befüllte Slots)
  const positionenDaten = positionIds
    .map((positionId, index) => ({ positionId, prioritaet: index + 1 }))
    .filter((p) => p.positionId !== null) as { positionId: number; prioritaet: number }[];

  if (positionenDaten.length > 0) {
    await prisma.spielerPosition.createMany({
      data: positionenDaten.map((p) => ({ spielerId: neuerSpieler.id, ...p })),
    });
  }

  revalidatePath(`/teams/${teamId}`);
  return { erfolg: true };
}

// =============================================================
// SPIELER BEARBEITEN
// =============================================================

// Stammdaten eines Spielers aktualisieren (Name, Geburtsdatum, Rückennummer, starker Fuß).
export async function spielerBearbeiten(teamId: number, spielerId: number, formData: FormData) {
  await teamZugriffPruefen(teamId);

  const vorname      = formData.get("vorname")?.toString().trim();
  const nachname     = formData.get("nachname")?.toString().trim();
  const geburtsdatum = formData.get("geburtsdatum")?.toString();
  const rueckennummerRoh = formData.get("rueckennummer")?.toString().trim();
  const starkerFussRoh   = formData.get("starkerFuss")?.toString();

  if (!vorname || !nachname) return { fehler: "Vor- und Nachname sind Pflichtfelder." };
  if (!geburtsdatum) return { fehler: "Geburtsdatum ist ein Pflichtfeld." };

  const rueckennummer = rueckennummerRoh ? parseInt(rueckennummerRoh, 10) : null;

  // Starker-Fuß-Enum validieren
  const gueltigeWerte = ["RECHTS", "LINKS", "BEIDFUESSIG"];
  const starkerFuss = starkerFussRoh && gueltigeWerte.includes(starkerFussRoh)
    ? (starkerFussRoh as "RECHTS" | "LINKS" | "BEIDFUESSIG")
    : null;

  await prisma.spieler.update({
    where: { id: spielerId },
    data: {
      vorname,
      nachname,
      geburtsdatum: new Date(geburtsdatum),
      rueckennummer,
      starkerFuss,
    },
  });

  revalidatePath(`/teams/${teamId}`);
  return { erfolg: true };
}

// =============================================================
// POSITIONEN
// =============================================================

// Positionen eines Spielers setzen (ersetzt alle bestehenden Positionen).
// prioritaeten: Array mit positionId pro Slot (null = kein Eintrag für diesen Slot)
export async function positionenSetzen(
  teamId: number,
  spielerId: number,
  positionIds: (number | null)[]
) {
  await teamZugriffPruefen(teamId);

  // Alle bestehenden Positionen dieses Spielers löschen
  await prisma.spielerPosition.deleteMany({ where: { spielerId } });

  // Neue Positionen anlegen (nur befüllte Slots)
  const neuePositionen = positionIds
    .map((positionId, index) => ({ positionId, prioritaet: index + 1 }))
    .filter((p) => p.positionId !== null) as { positionId: number; prioritaet: number }[];

  if (neuePositionen.length > 0) {
    await prisma.spielerPosition.createMany({
      data: neuePositionen.map((p) => ({ spielerId, ...p })),
    });
  }

  revalidatePath(`/teams/${teamId}`);
  return { erfolg: true };
}

// =============================================================
// SPIELER AUS TEAM ENTFERNEN
// =============================================================

// Entfernt den Spieler aus diesem Team (löscht TeamSpieler-Eintrag).
// Der Spieler selbst bleibt bestehen falls er in anderen Teams ist.
export async function spielerAusTeamEntfernen(teamId: number, spielerId: number) {
  await teamZugriffPruefen(teamId);

  await prisma.teamSpieler.delete({
    where: { teamId_spielerId: { teamId, spielerId } },
  });

  revalidatePath(`/teams/${teamId}`);
  return { erfolg: true };
}

// =============================================================
// SPIELER INAKTIV SETZEN / REAKTIVIEREN
// =============================================================

// Setzt einen Spieler ab einem Datum auf inaktiv (z.B. Vereinswechsel, aufgehört).
// Ab diesem Datum erscheint er nicht mehr in Trainings- und Spielauswahl.
export async function spielerInaktivSetzen(teamId: number, spielerId: number, inaktivAb: string) {
  await teamZugriffPruefen(teamId);

  const datum = new Date(inaktivAb);
  if (isNaN(datum.getTime())) return { fehler: "Ungültiges Datum." };

  await prisma.teamSpieler.update({
    where: { teamId_spielerId: { teamId, spielerId } },
    data: { inaktivAb: datum },
  });

  revalidatePath(`/teams/${teamId}`);
  return { erfolg: true };
}

// Setzt einen inaktiven Spieler wieder auf aktiv (inaktivAb zurück auf null).
export async function spielerReaktivieren(teamId: number, spielerId: number) {
  await teamZugriffPruefen(teamId);

  await prisma.teamSpieler.update({
    where: { teamId_spielerId: { teamId, spielerId } },
    data: { inaktivAb: null },
  });

  revalidatePath(`/teams/${teamId}`);
  return { erfolg: true };
}

// =============================================================
// BESTEHENDEN SPIELER ZUORDNEN
// =============================================================

// Ordnet einen bereits existierenden Spieler (aus einem anderen Team) diesem Team zu.
export async function spielerZuordnen(teamId: number, spielerId: number) {
  await teamZugriffPruefen(teamId);

  try {
    await prisma.teamSpieler.create({ data: { teamId, spielerId } });
  } catch {
    return { fehler: "Dieser Spieler ist diesem Team bereits zugeordnet." };
  }

  revalidatePath(`/teams/${teamId}`);
  return { erfolg: true };
}

// =============================================================
// HILFSFUNKTION: Alle verfügbaren Spieler laden (für Zuordnen-Dialog)
// =============================================================

// Lädt alle Spieler die noch NICHT in diesem Team sind, mit ihren aktuellen Teams.
// Wird beim Öffnen des Zuordnen-Dialogs einmalig geladen (kein Lazy-Search).
export async function verfuegbareSpielerLaden(teamId: number) {
  await auth(); // nur Login prüfen, kein Schreibrecht nötig

  return prisma.spieler.findMany({
    where: { teams: { none: { teamId } } },
    include: {
      // Aktuelle Team-Zugehörigkeiten für die Anzeige mitmachen
      teams: {
        include: { team: { include: { saison: true } } },
      },
    },
    orderBy: [{ nachname: "asc" }, { vorname: "asc" }],
  });
}

// =============================================================
// HILFSFUNKTION: Spieler suchen (für Zuordnen-Dialog)
// =============================================================

// Sucht Spieler die noch NICHT in diesem Team sind (für Zuordnen-Funktion).
export async function spielerSuchen(teamId: number, suchbegriff: string) {
  await auth(); // nur Login prüfen, kein Schreibrecht nötig für Suche

  if (suchbegriff.trim().length < 2) return [];

  return prisma.spieler.findMany({
    where: {
      AND: [
        // Nicht bereits in diesem Team
        { teams: { none: { teamId } } },
        // Name enthält Suchbegriff
        {
          OR: [
            { vorname: { contains: suchbegriff, mode: "insensitive" } },
            { nachname: { contains: suchbegriff, mode: "insensitive" } },
          ],
        },
      ],
    },
    take: 10, // max. 10 Treffer
    orderBy: [{ nachname: "asc" }, { vorname: "asc" }],
  });
}
