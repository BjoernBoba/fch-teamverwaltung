// =============================================================
// app/(protected)/teams/[teamId]/spiele/actions.ts
// =============================================================
// Server Actions für die Spielverwaltung.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

// Prüft Schreibrecht auf das Team (Admin immer, Trainer nur mit kannSchreiben).
async function schreibrechtPruefen(teamId: number) {
  const session = await auth();
  if (!session) throw new Error("Nicht eingeloggt.");

  const istAdmin = session.user.istAdmin ?? false;
  if (istAdmin) return session;

  const recht = await prisma.teamRecht.findUnique({
    where: { nutzerId_teamId: { nutzerId: parseInt(session.user.id ?? "0", 10), teamId } },
  });
  if (!recht?.kannSchreiben) throw new Error("Kein Schreibrecht für dieses Team.");
  return session;
}

// =============================================================
// SPIEL ANLEGEN
// =============================================================

export async function spielAnlegen(teamId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const datum        = formData.get("datum")?.toString();
  const uhrzeit      = formData.get("uhrzeit")?.toString();
  const dauerStr     = formData.get("dauerMinuten")?.toString();
  const ort          = formData.get("ort")?.toString().trim();
  const gegner       = formData.get("gegner")?.toString().trim();
  const heimStr      = formData.get("istHeimspiel")?.toString();
  const notizen      = formData.get("notizen")?.toString().trim() || null;
  const spielTypRaw  = formData.get("spielTyp")?.toString();
  const spielTyp     = (["MEISTERSCHAFT", "POKAL", "FREUNDSCHAFT", "SONSTIGES"].includes(spielTypRaw ?? "")
    ? spielTypRaw : "MEISTERSCHAFT") as "MEISTERSCHAFT" | "POKAL" | "FREUNDSCHAFT" | "SONSTIGES";

  if (!datum || !uhrzeit || !dauerStr || !ort || !gegner || heimStr === undefined) {
    return { fehler: "Datum, Uhrzeit, Dauer, Ort, Gegner und Heimspiel sind Pflichtfelder." };
  }

  const dauerMinuten = parseInt(dauerStr, 10);
  if (isNaN(dauerMinuten) || dauerMinuten < 1) {
    return { fehler: "Dauer muss eine positive Zahl sein." };
  }

  const spiel = await prisma.spiel.create({
    data: {
      teamId,
      datum:        new Date(datum),
      uhrzeit:      new Date(`1970-01-01T${uhrzeit}:00`),
      dauerMinuten,
      ort,
      gegner,
      istHeimspiel: heimStr === "true",
      notizen,
      spielTyp,
    },
  });

  revalidatePath(`/teams/${teamId}/spiele`);
  return { erfolg: true, id: spiel.id };
}

// =============================================================
// SPIEL BEARBEITEN (Stammdaten)
// =============================================================

export async function spielBearbeiten(spielId: number, teamId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const datum        = formData.get("datum")?.toString();
  const uhrzeit      = formData.get("uhrzeit")?.toString();
  const dauerStr     = formData.get("dauerMinuten")?.toString();
  const ort          = formData.get("ort")?.toString().trim();
  const gegner       = formData.get("gegner")?.toString().trim();
  const heimStr      = formData.get("istHeimspiel")?.toString();
  const notizen      = formData.get("notizen")?.toString().trim() || null;
  const spielTypRaw  = formData.get("spielTyp")?.toString();
  const spielTyp     = (["MEISTERSCHAFT", "POKAL", "FREUNDSCHAFT", "SONSTIGES"].includes(spielTypRaw ?? "")
    ? spielTypRaw : "MEISTERSCHAFT") as "MEISTERSCHAFT" | "POKAL" | "FREUNDSCHAFT" | "SONSTIGES";

  if (!datum || !uhrzeit || !dauerStr || !ort || !gegner || heimStr === undefined) {
    return { fehler: "Alle Pflichtfelder müssen ausgefüllt sein." };
  }

  const dauerMinuten = parseInt(dauerStr, 10);
  if (isNaN(dauerMinuten) || dauerMinuten < 1) {
    return { fehler: "Dauer muss eine positive Zahl sein." };
  }

  await prisma.spiel.update({
    where: { id: spielId },
    data: {
      datum:        new Date(datum),
      uhrzeit:      new Date(`1970-01-01T${uhrzeit}:00`),
      dauerMinuten,
      ort,
      gegner,
      istHeimspiel: heimStr === "true",
      notizen,
      spielTyp,
    },
  });

  revalidatePath(`/teams/${teamId}/spiele`);
  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// SPIEL LÖSCHEN
// =============================================================

export async function spielLoeschen(spielId: number, teamId: number) {
  await schreibrechtPruefen(teamId);

  await prisma.spiel.delete({ where: { id: spielId } });

  revalidatePath(`/teams/${teamId}/spiele`);
  return { erfolg: true };
}

// =============================================================
// ERGEBNIS SPEICHERN
// =============================================================

export async function ergebnisSpeichern(
  spielId: number,
  teamId: number,
  toreHeim: number | null,
  toreGast: number | null,
  toreHeimHalbzeit: number | null,
  toreGastHalbzeit: number | null,
) {
  await schreibrechtPruefen(teamId);

  await prisma.spiel.update({
    where: { id: spielId },
    data: { toreHeim, toreGast, toreHeimHalbzeit, toreGastHalbzeit },
  });

  revalidatePath(`/teams/${teamId}/spiele`);
  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// KADER SPEICHERN (Teilnahmen – deleteMany + createMany)
// =============================================================

type KaderEintrag = {
  spielerId: number;
  einsatzStatus: "STARTELF" | "BANK";
  einsatzMinuten: number | null;
  positionX: number | null; // Taktische Position auf dem Spielfeld (nur Startelf)
  positionY: number | null;
};

type WechselEintrag = {
  rausSpielerId: number;
  reinSpielerId: number;
  minute: number | null;
};

export async function kaderSpeichern(
  spielId: number,
  teamId: number,
  eintraege: KaderEintrag[],
  wechsel: WechselEintrag[],
) {
  await schreibrechtPruefen(teamId);

  // Alle bisherigen Teilnahmen für dieses Spiel löschen und neu setzen
  await prisma.spielTeilnahme.deleteMany({ where: { spielId } });

  if (eintraege.length > 0) {
    await prisma.spielTeilnahme.createMany({
      data: eintraege.map((e) => ({
        spielId,
        spielerId:      e.spielerId,
        einsatzStatus:  e.einsatzStatus,
        einsatzMinuten: e.einsatzMinuten,
        positionX:      e.positionX,
        positionY:      e.positionY,
      })),
    });
  }

  // Auswechslungen löschen und neu anlegen
  await prisma.auswechslung.deleteMany({ where: { spielId } });

  if (wechsel.length > 0) {
    await prisma.auswechslung.createMany({
      data: wechsel.map((w) => ({
        spielId,
        rausSpielerId: w.rausSpielerId,
        reinSpielerId: w.reinSpielerId,
        minute:        w.minute,
      })),
    });
  }

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// TOR HINZUFÜGEN
// =============================================================

export async function torHinzufuegen(spielId: number, teamId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const spielerIdStr         = formData.get("spielerId")?.toString();
  const vorlagenSpielerIdStr = formData.get("vorlagenSpielerId")?.toString();
  const minuteStr            = formData.get("minute")?.toString();
  const istEigentor          = formData.get("istEigentor") === "true";
  const standHeimStr         = formData.get("standHeim")?.toString();
  const standGastStr         = formData.get("standGast")?.toString();

  // Eigentor: kein eigener Spieler nötig; sonst Pflichtfeld
  if (!istEigentor && !spielerIdStr) {
    return { fehler: "Bitte einen Torschützen auswählen." };
  }

  const spielerId         = spielerIdStr         ? parseInt(spielerIdStr, 10)         : null;
  const vorlagenSpielerId = vorlagenSpielerIdStr  ? parseInt(vorlagenSpielerIdStr, 10) : null;
  const minute            = minuteStr             ? parseInt(minuteStr, 10)            : null;
  const standHeim         = standHeimStr          ? parseInt(standHeimStr, 10)         : null;
  const standGast         = standGastStr          ? parseInt(standGastStr, 10)         : null;

  await prisma.tor.create({
    data: {
      spielId,
      spielerId:         istEigentor ? null : spielerId,
      vorlagenSpielerId: istEigentor ? null : vorlagenSpielerId,
      minute:            minute !== null && !isNaN(minute) ? minute : null,
      standHeim:         standHeim !== null && !isNaN(standHeim) ? standHeim : null,
      standGast:         standGast !== null && !isNaN(standGast) ? standGast : null,
      istEigentor,
    },
  });

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// TOR ENTFERNEN
// =============================================================

export async function torEntfernen(torId: number, teamId: number, spielId: number) {
  await schreibrechtPruefen(teamId);

  await prisma.tor.delete({ where: { id: torId } });

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// TOR BEARBEITEN
// =============================================================

export async function torBearbeiten(torId: number, teamId: number, spielId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const spielerIdStr         = formData.get("spielerId")?.toString();
  const vorlagenSpielerIdStr = formData.get("vorlagenSpielerId")?.toString();
  const minuteStr            = formData.get("minute")?.toString();
  const istEigentor          = formData.get("istEigentor") === "true";
  const standHeimStr         = formData.get("standHeim")?.toString();
  const standGastStr         = formData.get("standGast")?.toString();

  if (!istEigentor && !spielerIdStr) {
    return { fehler: "Bitte einen Torschützen auswählen." };
  }

  const spielerId         = spielerIdStr         ? parseInt(spielerIdStr, 10)         : null;
  const vorlagenSpielerId = vorlagenSpielerIdStr  ? parseInt(vorlagenSpielerIdStr, 10) : null;
  const minute            = minuteStr             ? parseInt(minuteStr, 10)            : null;
  const standHeim         = standHeimStr !== "" && standHeimStr !== undefined ? parseInt(standHeimStr, 10) : null;
  const standGast         = standGastStr !== "" && standGastStr !== undefined ? parseInt(standGastStr, 10) : null;

  await prisma.tor.update({
    where: { id: torId },
    data: {
      spielerId:         istEigentor ? null : spielerId,
      vorlagenSpielerId: istEigentor ? null : vorlagenSpielerId,
      minute:            minute !== null && !isNaN(minute) ? minute : null,
      standHeim:         standHeim !== null && !isNaN(standHeim) ? standHeim : null,
      standGast:         standGast !== null && !isNaN(standGast) ? standGast : null,
      istEigentor,
    },
  });

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// PLATZVERWEIS HINZUFÜGEN
// =============================================================

export async function platzverweisHinzufuegen(spielId: number, teamId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const spielerIdStr = formData.get("spielerId")?.toString();
  const minuteStr    = formData.get("minute")?.toString();
  const typ          = formData.get("typ")?.toString() as "ROT" | "ROTGELB" | "ZEITSTRAFE" | undefined;

  if (!spielerIdStr || !typ) return { fehler: "Spieler und Typ sind Pflichtfelder." };

  const spielerId = parseInt(spielerIdStr, 10);
  const minute    = minuteStr ? parseInt(minuteStr, 10) : null;

  await prisma.platzverweis.create({
    data: {
      spielId,
      spielerId,
      minute: minute && !isNaN(minute) ? minute : null,
      typ,
    },
  });

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// PLATZVERWEIS BEARBEITEN
// =============================================================

export async function platzverweisBearbeiten(pvId: number, teamId: number, spielId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const spielerIdStr = formData.get("spielerId")?.toString();
  const minuteStr    = formData.get("minute")?.toString();
  const typ          = formData.get("typ")?.toString() as "ROT" | "ROTGELB" | "ZEITSTRAFE" | undefined;

  if (!spielerIdStr || !typ) return { fehler: "Spieler und Typ sind Pflichtfelder." };

  const spielerId = parseInt(spielerIdStr, 10);
  const minute    = minuteStr ? parseInt(minuteStr, 10) : null;

  await prisma.platzverweis.update({
    where: { id: pvId },
    data: {
      spielerId,
      minute: minute !== null && !isNaN(minute) ? minute : null,
      typ,
    },
  });

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// PLATZVERWEIS ENTFERNEN
// =============================================================

export async function platzverweisEntfernen(platzverweisId: number, teamId: number, spielId: number) {
  await schreibrechtPruefen(teamId);

  await prisma.platzverweis.delete({ where: { id: platzverweisId } });

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}

// =============================================================
// SPIELNOTIZEN SPEICHERN
// =============================================================

export async function spielNotizenSpeichern(spielId: number, teamId: number, spielNotizen: string | null) {
  await schreibrechtPruefen(teamId);

  await prisma.spiel.update({
    where: { id: spielId },
    data: { spielNotizen: spielNotizen || null },
  });

  revalidatePath(`/teams/${teamId}/spiele/${spielId}`);
  return { erfolg: true };
}
