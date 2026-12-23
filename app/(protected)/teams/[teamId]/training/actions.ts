// =============================================================
// app/(protected)/teams/[teamId]/training/actions.ts
// =============================================================
// Server Actions für Trainingseinheiten, Anwesenheit und Schwerpunkte.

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
    where: {
      nutzerId_teamId: {
        nutzerId: parseInt(session.user.id ?? "0", 10),
        teamId,
      },
    },
  });
  if (!recht?.kannSchreiben) throw new Error("Kein Schreibrecht für dieses Team.");
  return session;
}

// =============================================================
// TRAININGSEINHEIT ANLEGEN
// =============================================================

export async function trainingseinheitAnlegen(teamId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const datum       = formData.get("datum")?.toString();
  const uhrzeit     = formData.get("uhrzeit")?.toString();
  const dauerStr    = formData.get("dauerMinuten")?.toString();
  const ort         = formData.get("ort")?.toString().trim();
  const notizen     = formData.get("notizen")?.toString().trim() || null;

  if (!datum || !uhrzeit || !dauerStr || !ort) {
    return { fehler: "Datum, Uhrzeit, Dauer und Ort sind Pflichtfelder." };
  }

  const dauerMinuten = parseInt(dauerStr, 10);
  if (isNaN(dauerMinuten) || dauerMinuten < 1) {
    return { fehler: "Dauer muss eine positive Zahl sein." };
  }

  // Datum und Uhrzeit als separate DB-Felder speichern
  const datumObj    = new Date(datum);
  const uhrzeitObj  = new Date(`1970-01-01T${uhrzeit}:00`);

  const einheit = await prisma.trainingseinheit.create({
    data: { teamId, datum: datumObj, uhrzeit: uhrzeitObj, dauerMinuten, ort, notizen },
  });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true, id: einheit.id };
}

// =============================================================
// TRAININGSEINHEIT BEARBEITEN
// =============================================================

export async function trainingseinheitBearbeiten(
  trainingseinheitId: number,
  teamId: number,
  formData: FormData
) {
  await schreibrechtPruefen(teamId);

  const datum       = formData.get("datum")?.toString();
  const uhrzeit     = formData.get("uhrzeit")?.toString();
  const dauerStr    = formData.get("dauerMinuten")?.toString();
  const ort         = formData.get("ort")?.toString().trim();
  const notizen     = formData.get("notizen")?.toString().trim() || null;

  if (!datum || !uhrzeit || !dauerStr || !ort) {
    return { fehler: "Datum, Uhrzeit, Dauer und Ort sind Pflichtfelder." };
  }

  const dauerMinuten = parseInt(dauerStr, 10);
  if (isNaN(dauerMinuten) || dauerMinuten < 1) {
    return { fehler: "Dauer muss eine positive Zahl sein." };
  }

  await prisma.trainingseinheit.update({
    where: { id: trainingseinheitId },
    data: {
      datum:         new Date(datum),
      uhrzeit:       new Date(`1970-01-01T${uhrzeit}:00`),
      dauerMinuten,
      ort,
      notizen,
    },
  });

  revalidatePath(`/teams/${teamId}/training`);
  revalidatePath(`/teams/${teamId}/training/${trainingseinheitId}`);
  return { erfolg: true };
}

// =============================================================
// TRAININGSEINHEIT LÖSCHEN
// =============================================================

export async function trainingseinheitLoeschen(trainingseinheitId: number, teamId: number) {
  await schreibrechtPruefen(teamId);

  await prisma.trainingseinheit.delete({ where: { id: trainingseinheitId } });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true };
}

// =============================================================
// ANWESENHEIT SPEICHERN
// =============================================================

// Ersetzt die komplette Anwesenheitsliste für eine Einheit (deleteMany + createMany).
// spielerIds = Array der anwesenden Spieler-IDs.
export async function anwesenheitSpeichern(
  trainingseinheitId: number,
  teamId: number,
  spielerIds: number[]
) {
  await schreibrechtPruefen(teamId);

  // Alte Einträge löschen und neu setzen (einfachste Methode für Bulk-Toggle)
  await prisma.trainingsAnwesenheit.deleteMany({
    where: { trainingseinheitId },
  });

  if (spielerIds.length > 0) {
    await prisma.trainingsAnwesenheit.createMany({
      data: spielerIds.map((spielerId) => ({ trainingseinheitId, spielerId })),
    });
  }

  revalidatePath(`/teams/${teamId}/training/${trainingseinheitId}`);
  return { erfolg: true };
}

// =============================================================
// TRAININGSINHALT SPEICHERN (Schwerpunkte + Beschreibung in einem)
// =============================================================

// Speichert Schwerpunkte, Techniken, Kleinspielformen-Flag und die Inhaltsbeschreibung gemeinsam.
export async function trainingsinhaltSpeichern(
  trainingseinheitId: number,
  teamId: number,
  schwerpunktIds: number[],
  technikIds: number[],
  inhaltsnotizen: string | null,
  istKleinspielformen: boolean = false
) {
  await schreibrechtPruefen(teamId);

  // Schwerpunkte ersetzen (deleteMany + createMany)
  await prisma.trainingseinheitSchwerpunkt.deleteMany({
    where: { trainingseinheitId },
  });
  if (schwerpunktIds.length > 0) {
    await prisma.trainingseinheitSchwerpunkt.createMany({
      data: schwerpunktIds.map((schwerpunktId) => ({ trainingseinheitId, schwerpunktId })),
    });
  }

  // Techniken ersetzen (deleteMany + createMany)
  await prisma.trainingseinheitTechnik.deleteMany({
    where: { trainingseinheitId },
  });
  if (technikIds.length > 0) {
    await prisma.trainingseinheitTechnik.createMany({
      data: technikIds.map((technikId) => ({ trainingseinheitId, technikId })),
    });
  }

  // Beschreibung und Kleinspielformen-Flag speichern
  await prisma.trainingseinheit.update({
    where: { id: trainingseinheitId },
    data: { inhaltsnotizen: inhaltsnotizen || null, istKleinspielformen },
  });

  revalidatePath(`/teams/${teamId}/training/${trainingseinheitId}`);
  return { erfolg: true };
}

// =============================================================
// TEAM-TECHNIK ANLEGEN (durch Trainer)
// =============================================================

// Legt eine teamspezifische Technik an (nur für dieses Team sichtbar).
export async function teamTechnikAnlegen(teamId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const bezeichnung = formData.get("bezeichnung")?.toString().trim();
  if (!bezeichnung) return { fehler: "Bezeichnung ist ein Pflichtfeld." };

  // Doppelten Namen im selben Team verhindern
  const vorhanden = await prisma.technik.findFirst({ where: { bezeichnung, teamId } });
  if (vorhanden) return { fehler: `"${bezeichnung}" existiert bereits.` };

  await prisma.technik.create({ data: { bezeichnung, teamId } });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true };
}

// =============================================================
// TEAM-TECHNIK LÖSCHEN (durch Trainer)
// =============================================================

export async function teamTechnikLoeschen(technikId: number, teamId: number) {
  await schreibrechtPruefen(teamId);

  // Sicherheitsprüfung: darf nur teamspezifische löschen
  const technik = await prisma.technik.findUnique({ where: { id: technikId } });
  if (!technik || technik.teamId !== teamId) {
    return { fehler: "Diese Technik kann nicht gelöscht werden." };
  }

  await prisma.technik.delete({ where: { id: technikId } });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true };
}

// =============================================================
// GASTSPIELER: VEREINSSPIELER AUS ANDEREM TEAM HINZUFÜGEN
// =============================================================

export async function gastSpielerHinzufuegen(
  trainingseinheitId: number,
  teamId: number,
  spielerId: number
) {
  await schreibrechtPruefen(teamId);

  // Prüfen ob schon als Gast eingetragen
  const vorhanden = await prisma.trainingsGast.findFirst({
    where: { trainingseinheitId, spielerId },
  });
  if (vorhanden) return { fehler: "Spieler ist bereits als Gast eingetragen." };

  await prisma.trainingsGast.create({
    data: { trainingseinheitId, spielerId },
  });

  revalidatePath(`/teams/${teamId}/training/${trainingseinheitId}`);
  return { erfolg: true };
}

// =============================================================
// GASTSPIELER: EXTERNEN PROBESPIELER HINZUFÜGEN
// =============================================================

export async function probeSpielerHinzufuegen(
  trainingseinheitId: number,
  teamId: number,
  formData: FormData
) {
  await schreibrechtPruefen(teamId);

  const vorname  = formData.get("vorname")?.toString().trim();
  const nachname = formData.get("nachname")?.toString().trim();
  const geburtStr = formData.get("geburt")?.toString();
  const verein   = formData.get("verein")?.toString().trim() || null;

  if (!vorname || !nachname) return { fehler: "Vor- und Nachname sind Pflichtfelder." };

  const geburt = geburtStr ? new Date(geburtStr) : null;

  await prisma.trainingsGast.create({
    data: {
      trainingseinheitId,
      probespielerVorname:  vorname,
      probespielerNachname: nachname,
      probespielerGeburt:   geburt,
      probespielerVerein:   verein,
    },
  });

  revalidatePath(`/teams/${teamId}/training/${trainingseinheitId}`);
  return { erfolg: true };
}

// =============================================================
// GASTSPIELER: ENTFERNEN
// =============================================================

export async function gastEntfernen(gastId: number, teamId: number, trainingseinheitId: number) {
  await schreibrechtPruefen(teamId);

  await prisma.trainingsGast.delete({ where: { id: gastId } });

  revalidatePath(`/teams/${teamId}/training/${trainingseinheitId}`);
  return { erfolg: true };
}

// =============================================================
// TEAM-SCHWERPUNKT UMBENENNEN
// =============================================================

export async function teamSchwerpunktUmbenennen(schwerpunktId: number, teamId: number, bezeichnung: string) {
  await schreibrechtPruefen(teamId);

  const bezeichnungTrim = bezeichnung.trim();
  if (!bezeichnungTrim) return { fehler: "Bezeichnung darf nicht leer sein." };

  const schwerpunkt = await prisma.trainingsschwerpunkt.findUnique({ where: { id: schwerpunktId } });
  if (!schwerpunkt || schwerpunkt.teamId !== teamId) return { fehler: "Nicht gefunden." };

  // Doppelten Namen im selben Team verhindern
  const vorhanden = await prisma.trainingsschwerpunkt.findFirst({
    where: { bezeichnung: bezeichnungTrim, teamId, id: { not: schwerpunktId } },
  });
  if (vorhanden) return { fehler: `"${bezeichnungTrim}" existiert bereits.` };

  await prisma.trainingsschwerpunkt.update({ where: { id: schwerpunktId }, data: { bezeichnung: bezeichnungTrim } });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true };
}

// =============================================================
// TEAM-TECHNIK UMBENENNEN
// =============================================================

export async function teamTechnikUmbenennen(technikId: number, teamId: number, bezeichnung: string) {
  await schreibrechtPruefen(teamId);

  const bezeichnungTrim = bezeichnung.trim();
  if (!bezeichnungTrim) return { fehler: "Bezeichnung darf nicht leer sein." };

  const technik = await prisma.technik.findUnique({ where: { id: technikId } });
  if (!technik || technik.teamId !== teamId) return { fehler: "Nicht gefunden." };

  const vorhanden = await prisma.technik.findFirst({
    where: { bezeichnung: bezeichnungTrim, teamId, id: { not: technikId } },
  });
  if (vorhanden) return { fehler: `"${bezeichnungTrim}" existiert bereits.` };

  await prisma.technik.update({ where: { id: technikId }, data: { bezeichnung: bezeichnungTrim } });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true };
}

// =============================================================
// TEAM-SCHWERPUNKT ANLEGEN (durch Trainer)
// =============================================================

// Legt einen teamspezifischen Schwerpunkt an (nur für dieses Team sichtbar).
export async function teamSchwerpunktAnlegen(teamId: number, formData: FormData) {
  await schreibrechtPruefen(teamId);

  const bezeichnung = formData.get("bezeichnung")?.toString().trim();
  if (!bezeichnung) return { fehler: "Bezeichnung ist ein Pflichtfeld." };

  // Doppelten Namen im selben Team verhindern
  const vorhanden = await prisma.trainingsschwerpunkt.findFirst({
    where: { bezeichnung, teamId },
  });
  if (vorhanden) return { fehler: `"${bezeichnung}" existiert bereits.` };

  await prisma.trainingsschwerpunkt.create({
    data: { bezeichnung, teamId },
  });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true };
}

// =============================================================
// TEAM-SCHWERPUNKT LÖSCHEN (durch Trainer)
// =============================================================

export async function teamSchwerpunktLoeschen(schwerpunktId: number, teamId: number) {
  await schreibrechtPruefen(teamId);

  // Sicherheitsprüfung: darf nur teamspezifische löschen, keine globalen
  const schwerpunkt = await prisma.trainingsschwerpunkt.findUnique({
    where: { id: schwerpunktId },
  });
  if (!schwerpunkt || schwerpunkt.teamId !== teamId) {
    return { fehler: "Dieser Schwerpunkt kann nicht gelöscht werden." };
  }

  await prisma.trainingsschwerpunkt.delete({ where: { id: schwerpunktId } });

  revalidatePath(`/teams/${teamId}/training`);
  return { erfolg: true };
}
