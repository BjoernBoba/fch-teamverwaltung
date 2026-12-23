// =============================================================
// app/(protected)/admin/saisons/actions.ts – Server Actions
// =============================================================
// Alle Datenbankoperationen für Saisons und Teams.
// Server Actions laufen nur auf dem Server – kein API-Route nötig.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

// Hilfsfunktion: prüft ob der eingeloggte Nutzer Admin ist.
// Wirft einen Fehler wenn nicht – verhindert unbefugten Zugriff.
async function nurAdmin() {
  const session = await auth();
  if (!session?.user.istAdmin) {
    throw new Error("Kein Zugriff – nur Admins dürfen diese Aktion ausführen.");
  }
}

// =============================================================
// SAISONS
// =============================================================

// Neue Saison anlegen.
// bezeichnung: z.B. "2026/27", startJahr: z.B. 2026
export async function saisonErstellen(formData: FormData) {
  await nurAdmin();

  const bezeichnung = formData.get("bezeichnung")?.toString().trim();
  const startJahrRoh = formData.get("startJahr")?.toString().trim();

  // Eingaben validieren
  if (!bezeichnung || bezeichnung.length < 2) {
    return { fehler: "Bezeichnung muss mindestens 2 Zeichen lang sein." };
  }
  const startJahr = parseInt(startJahrRoh ?? "", 10);
  if (isNaN(startJahr) || startJahr < 2000 || startJahr > 2100) {
    return { fehler: "Bitte ein gültiges Startjahr angeben (z.B. 2026)." };
  }

  try {
    await prisma.saison.create({
      data: { bezeichnung, startJahr },
    });
  } catch {
    // Fehlercode 23505 = unique constraint verletzt (Bezeichnung bereits vorhanden)
    return { fehler: `Eine Saison mit der Bezeichnung "${bezeichnung}" existiert bereits.` };
  }

  // Seite neu laden damit die neue Saison erscheint
  revalidatePath("/admin/saisons");
  return { erfolg: true };
}

// Saison löschen – nur wenn keine Teams mehr vorhanden sind.
export async function saisonLoeschen(saisonId: number) {
  await nurAdmin();

  try {
    await prisma.saison.delete({ where: { id: saisonId } });
  } catch {
    // Prisma wirft einen Fehler wenn noch Teams existieren (Restrict)
    return { fehler: "Saison kann nicht gelöscht werden – es sind noch Teams vorhanden." };
  }

  revalidatePath("/admin/saisons");
  return { erfolg: true };
}

// =============================================================
// TEAMS
// =============================================================

// Neues Team innerhalb einer Saison anlegen.
// saisonId: ID der zugehörigen Saison
// bezeichnung: z.B. "U15", jahrgang: z.B. 2012
export async function teamErstellen(formData: FormData) {
  await nurAdmin();

  const saisonIdRoh = formData.get("saisonId")?.toString();
  const bezeichnung = formData.get("bezeichnung")?.toString().trim();
  const jahrgangRoh = formData.get("jahrgang")?.toString().trim();

  // Eingaben validieren
  const saisonId = parseInt(saisonIdRoh ?? "", 10);
  if (isNaN(saisonId)) {
    return { fehler: "Ungültige Saison-ID." };
  }
  if (!bezeichnung || bezeichnung.length < 1) {
    return { fehler: "Teambezeichnung darf nicht leer sein." };
  }
  const jahrgang = parseInt(jahrgangRoh ?? "", 10);
  if (isNaN(jahrgang) || jahrgang < 2000 || jahrgang > 2030) {
    return { fehler: "Bitte einen gültigen Jahrgang angeben (z.B. 2012)." };
  }

  await prisma.team.create({
    data: { saisonId, bezeichnung, jahrgang },
  });

  revalidatePath("/admin/saisons");
  return { erfolg: true };
}

// Team löschen – schlägt fehl wenn noch Spieler, Trainings oder Spiele verknüpft sind.
export async function teamLoeschen(teamId: number) {
  await nurAdmin();

  try {
    await prisma.team.delete({ where: { id: teamId } });
  } catch {
    return { fehler: "Team kann nicht gelöscht werden – es sind noch Spieler, Trainings oder Spiele verknüpft." };
  }

  revalidatePath("/admin/saisons");
  return { erfolg: true };
}
