// =============================================================
// scripts/seed.ts – Erstellt den ersten Admin-Nutzer
// =============================================================
// Dieses Script wird EINMALIG ausgeführt um deinen Admin-Account anzulegen.
// Ausführen mit: npx tsx scripts/seed.ts
//
// WICHTIG: Das Passwort wird gehasht gespeichert – niemals im Klartext!
// Du kannst dieses Script auch erneut ausführen um weitere Nutzer anzulegen.

import "dotenv/config"; // lädt die .env Datei (DATABASE_URL)
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

// Prisma Client mit PostgreSQL-Adapter initialisieren (Prisma 7)
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("🌱 Starte Seed-Script...");

  // =============================================================
  // Admin-Nutzer anlegen
  // =============================================================
  // ANPASSEN: Ändere username, passwort, vorname und nachname auf deine Daten!
  const adminDaten = {
    username: "BjoernRieger",           // ← hier deinen gewünschten Benutzernamen eintragen
    passwort: "Helle123FCH!", // ← hier ein sicheres Passwort eintragen
    vorname: "Björn",            // ← deinen Vornamen
    nachname: "Rieger",             // ← deinen Nachnamen
  };

  // Prüfen ob der Nutzer bereits existiert (verhindert doppeltes Anlegen)
  const vorhandenerNutzer = await prisma.nutzer.findUnique({
    where: { username: adminDaten.username },
  });

  if (vorhandenerNutzer) {
    console.log(`ℹ️  Nutzer "${adminDaten.username}" existiert bereits – überspringe.`);
  } else {
    // Passwort hashen (10 = Stärke des Hashing-Algorithmus, Standard ist gut so)
    const passwortHash = await bcrypt.hash(adminDaten.passwort, 10);

    // Admin-Nutzer in der Datenbank anlegen
    const neuerNutzer = await prisma.nutzer.create({
      data: {
        username: adminDaten.username,
        passwortHash,
        vorname: adminDaten.vorname,
        nachname: adminDaten.nachname,
        istAdmin: true, // Dieser Nutzer ist Admin
      },
    });

    console.log(`✅ Admin-Nutzer erstellt: "${neuerNutzer.username}" (ID: ${neuerNutzer.id})`);
    console.log(`   Name: ${neuerNutzer.vorname} ${neuerNutzer.nachname}`);
    console.log(`   istAdmin: ${neuerNutzer.istAdmin}`);
  }

  // =============================================================
  // Standard-Positionen anlegen
  // =============================================================
  // Diese Positionen können später von Admins erweitert oder angepasst werden.
  // upsert = anlegen falls nicht vorhanden, sonst überspringen.
  const standardPositionen = [
    { bezeichnung: "Torwart",                   reihenfolge: 1 },
    { bezeichnung: "Innenverteidiger",           reihenfolge: 2 },
    { bezeichnung: "Außenverteidiger",           reihenfolge: 3 },
    { bezeichnung: "Zentrales MF (Defensiv)",   reihenfolge: 4 },
    { bezeichnung: "Zentrales MF (Offensiv)",   reihenfolge: 5 },
    { bezeichnung: "Flügelspieler",              reihenfolge: 6 },
    { bezeichnung: "Stürmer",                    reihenfolge: 7 },
  ];

  for (const pos of standardPositionen) {
    await prisma.position.upsert({
      where:  { bezeichnung: pos.bezeichnung },
      update: {},                              // bereits vorhanden → nichts ändern
      create: pos,
    });
  }
  console.log(`✅ ${standardPositionen.length} Standard-Positionen sichergestellt.`);

  console.log("✅ Seed abgeschlossen.");
}

// Script ausführen und Verbindung danach schließen
main()
  .catch((fehler) => {
    console.error("❌ Fehler im Seed-Script:", fehler);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect(); // Datenbankverbindung sauber schließen
  });
