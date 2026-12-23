// =============================================================
// app/(protected)/admin/nutzer/actions.ts – Server Actions
// =============================================================
// Datenbankoperationen für die Nutzerverwaltung:
// Nutzer anlegen/löschen, Passwort zurücksetzen, Teamrechte verwalten.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

// Prüft ob der eingeloggte Nutzer Admin ist – wirft Fehler wenn nicht.
async function nurAdmin() {
  const session = await auth();
  if (!session?.user.istAdmin) {
    throw new Error("Kein Zugriff – nur Admins dürfen diese Aktion ausführen.");
  }
  return session;
}

// =============================================================
// NUTZER
// =============================================================

// Neuen Nutzer anlegen.
// Passwort wird direkt gehasht – nie im Klartext gespeichert.
export async function nutzerErstellen(formData: FormData) {
  await nurAdmin();

  const vorname  = formData.get("vorname")?.toString().trim();
  const nachname = formData.get("nachname")?.toString().trim();
  const username = formData.get("username")?.toString().trim();
  const passwort = formData.get("passwort")?.toString();
  const istAdmin = formData.get("istAdmin") === "true";

  // Eingaben validieren
  if (!vorname || !nachname) return { fehler: "Vor- und Nachname sind Pflichtfelder." };
  if (!username || username.length < 3) return { fehler: "Username muss mindestens 3 Zeichen lang sein." };
  if (!passwort || passwort.length < 6) return { fehler: "Passwort muss mindestens 6 Zeichen lang sein." };

  const passwortHash = await bcrypt.hash(passwort, 10);

  try {
    await prisma.nutzer.create({
      data: { vorname, nachname, username, passwortHash, istAdmin },
    });
  } catch {
    return { fehler: `Der Username "${username}" ist bereits vergeben.` };
  }

  revalidatePath("/admin/nutzer");
  return { erfolg: true };
}

// Nutzer löschen.
// Ein Admin kann sich nicht selbst löschen.
export async function nutzerLoeschen(nutzerId: number) {
  const session = await nurAdmin();

  // Selbstlöschung verhindern
  if (session.user.id === String(nutzerId)) {
    return { fehler: "Du kannst deinen eigenen Account nicht löschen." };
  }

  try {
    await prisma.nutzer.delete({ where: { id: nutzerId } });
  } catch {
    return { fehler: "Nutzer konnte nicht gelöscht werden." };
  }

  revalidatePath("/admin/nutzer");
  return { erfolg: true };
}

// Passwort eines Nutzers zurücksetzen.
// Admin gibt neues Passwort ein – wird sofort gehasht gespeichert.
export async function passwortZuruecksetzen(formData: FormData) {
  await nurAdmin();

  const nutzerId = parseInt(formData.get("nutzerId")?.toString() ?? "", 10);
  const neuesPasswort = formData.get("neuesPasswort")?.toString();

  if (isNaN(nutzerId)) return { fehler: "Ungültige Nutzer-ID." };
  if (!neuesPasswort || neuesPasswort.length < 6) {
    return { fehler: "Passwort muss mindestens 6 Zeichen lang sein." };
  }

  const passwortHash = await bcrypt.hash(neuesPasswort, 10);
  await prisma.nutzer.update({
    where: { id: nutzerId },
    data: { passwortHash },
  });

  revalidatePath("/admin/nutzer");
  return { erfolg: true };
}

// =============================================================
// TEAMRECHTE
// =============================================================

// Teamrecht für einen Nutzer hinzufügen.
// kannLesen ist immer true; kannSchreiben kann zusätzlich gesetzt werden.
export async function teamRechtHinzufuegen(formData: FormData) {
  await nurAdmin();

  const nutzerId     = parseInt(formData.get("nutzerId")?.toString() ?? "", 10);
  const teamId       = parseInt(formData.get("teamId")?.toString() ?? "", 10);
  const kannSchreiben = formData.get("kannSchreiben") === "true";

  if (isNaN(nutzerId) || isNaN(teamId)) return { fehler: "Ungültige IDs." };

  try {
    await prisma.teamRecht.create({
      data: { nutzerId, teamId, kannLesen: true, kannSchreiben },
    });
  } catch {
    return { fehler: "Dieses Teamrecht existiert bereits." };
  }

  revalidatePath("/admin/nutzer");
  return { erfolg: true };
}

// Teamrecht entfernen.
export async function teamRechtEntfernen(teamRechtId: number) {
  await nurAdmin();

  await prisma.teamRecht.delete({ where: { id: teamRechtId } });

  revalidatePath("/admin/nutzer");
  return { erfolg: true };
}

// Schreibrecht eines Teamrechts umschalten (Lesen bleibt immer aktiv).
export async function schreibrechtUmschalten(teamRechtId: number, kannSchreiben: boolean) {
  await nurAdmin();

  await prisma.teamRecht.update({
    where: { id: teamRechtId },
    data: { kannSchreiben },
  });

  revalidatePath("/admin/nutzer");
  return { erfolg: true };
}
