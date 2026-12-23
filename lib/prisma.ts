// =============================================================
// lib/prisma.ts – Prisma Client Singleton
// =============================================================
// In Next.js (Dev-Modus) wird der Code bei jedem Speichern neu geladen (Hot Reload).
// Ohne diesen Singleton würde dabei jedes Mal eine neue Datenbankverbindung geöffnet,
// was schnell zum Fehler "too many connections" führt.
// Lösung: Den Client global speichern und nur einmal erstellen.
//
// Prisma 7 benötigt einen expliziten Datenbank-Adapter (PrismaPg für PostgreSQL).
// Die Verbindungs-URL kommt aus der .env Datei (DATABASE_URL).
// Next.js lädt .env automatisch – kein dotenv-Import nötig.
import { PrismaClient } from "@/app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Typescript: globale Variable für den Prisma Client deklarieren
declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// Hilfsfunktion: erstellt einen neuen Prisma Client mit PostgreSQL-Adapter
function erstellePrismaClient(): PrismaClient {
  // PrismaPg-Adapter mit der Verbindungs-URL aus der Umgebungsvariable
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
  });
  return new PrismaClient({ adapter });
}

// Im Production-Betrieb immer neuen Client erstellen.
// Im Development-Betrieb: vorhandenen globalen Client wiederverwenden.
const prisma = global.prisma ?? erstellePrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}

export default prisma;
