// =============================================================
// auth.ts – Vollständige Auth-Konfiguration (nur Node.js-Server)
// =============================================================
// Diese Datei erweitert auth.config.ts um den Credentials-Provider mit
// Datenbankzugriff. Sie läuft NUR auf dem Node.js-Server (nicht in der Middleware).

import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "./auth.config";
import prisma from "@/lib/prisma";

// Eingabe-Validierung: Username und Passwort müssen vorhanden sein
const anmeldeSchema = z.object({
  username: z.string().min(1, "Benutzername ist erforderlich"),
  password: z.string().min(1, "Passwort ist erforderlich"),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  // Basis-Konfiguration aus auth.config.ts übernehmen (Edge-kompatibel)
  ...authConfig,

  // Credentials-Provider hier überschreiben – hier darf DB-Zugriff stattfinden
  providers: [
    Credentials({
      credentials: {
        username: { label: "Benutzername", type: "text" },
        password: { label: "Passwort", type: "password" },
      },

      // authorize() wird beim Login aufgerufen – prüft Username + Passwort gegen die DB
      async authorize(credentials) {
        // 1. Eingaben validieren
        const validierung = anmeldeSchema.safeParse(credentials);
        if (!validierung.success) return null;

        const { username, password } = validierung.data;

        // 2. Nutzer in der Datenbank suchen (Groß-/Kleinschreibung ignorieren)
        const nutzer = await prisma.nutzer.findFirst({
          where: { username: { equals: username, mode: "insensitive" } },
        });

        // 3. Nutzer nicht gefunden → Login verweigern
        if (!nutzer) return null;

        // 4. Passwort mit bcrypt-Hash vergleichen
        const passwortKorrekt = await bcrypt.compare(password, nutzer.passwortHash);
        if (!passwortKorrekt) return null;

        // 5. Login erfolgreich – Nutzerdaten zurückgeben (werden im JWT gespeichert)
        return {
          id: String(nutzer.id),
          name: `${nutzer.vorname} ${nutzer.nachname}`,
          email: nutzer.username,
          istAdmin: nutzer.istAdmin,
          vorname: nutzer.vorname,
          nachname: nutzer.nachname,
          username: nutzer.username,
        };
      },
    }),
  ],
});
