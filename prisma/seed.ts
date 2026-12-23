// =============================================================
// prisma/seed.ts – Initiale Stammdaten einspielen
// =============================================================
// Wird ausgeführt mit: npm run seed
// Idempotent: bereits vorhandene Einträge werden aktualisiert,
// fehlende werden angelegt.

import "dotenv/config";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

// Die 5 fest vorgegebenen Spielphasen (teamId = null → global für alle Teams).
// Farben: grün = Ballbesitz, rot = Gegner hat Ball, orange/blau = Umschalten, lila = Standard.
const SPIELPHASEN = [
  { bezeichnung: "Eigener Ballbesitz",   farbe: "#16a34a" }, // grün
  { bezeichnung: "Ballbesitz Gegner",    farbe: "#dc2626" }, // rot
  { bezeichnung: "Umschalten Offensiv",  farbe: "#d97706" }, // orange
  { bezeichnung: "Umschalten Defensiv",  farbe: "#2563eb" }, // blau
  { bezeichnung: "Standardsituation",    farbe: "#7c3aed" }, // lila
];

async function main() {
  console.log("Seeding: Spielphasen einspielen / aktualisieren...");

  for (const phase of SPIELPHASEN) {
    const vorhanden = await prisma.trainingsschwerpunkt.findFirst({
      where: { bezeichnung: phase.bezeichnung, teamId: null },
    });

    if (vorhanden) {
      // Bestehenden Eintrag mit Farbe aktualisieren
      await prisma.trainingsschwerpunkt.update({
        where: { id: vorhanden.id },
        data: { farbe: phase.farbe },
      });
      console.log(`  ↺ ${phase.bezeichnung} (aktualisiert)`);
    } else {
      await prisma.trainingsschwerpunkt.create({
        data: { bezeichnung: phase.bezeichnung, farbe: phase.farbe, teamId: null },
      });
      console.log(`  ✓ ${phase.bezeichnung} (neu)`);
    }
  }

  console.log("Seeding abgeschlossen.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
