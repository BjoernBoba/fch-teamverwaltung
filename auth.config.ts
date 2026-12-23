// =============================================================
// auth.config.ts – Edge-kompatibler Teil der Auth-Konfiguration
// =============================================================
// Diese Datei enthält nur Teile die OHNE Node.js-APIs auskommen:
// - Seiten-Konfiguration (wo ist die Login-Seite?)
// - Session-Einstellungen
// - JWT- und Session-Callbacks (lesen nur den Token, kein DB-Zugriff)
//
// Sie wird von der Middleware verwendet, die in der Edge Runtime läuft.
// Die Datenbank-Abfrage (authorize) ist in auth.ts, das nur im Node.js-Server läuft.

import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  // Eigene Login-Seite statt NextAuth-Standard
  pages: {
    signIn: "/login",
  },

  // JWT-Session: wird als Cookie gespeichert, kein DB-Lookup bei jeder Anfrage
  session: {
    strategy: "jwt" as const,
    maxAge: 30 * 24 * 60 * 60, // 30 Tage
  },

  // Callbacks: werden auch in der Middleware aufgerufen → kein DB-Zugriff hier!
  callbacks: {
    // jwt() schreibt/liest Nutzerdaten im Token
    async jwt({ token, user }) {
      if (user) {
        // Beim ersten Login: Nutzerdaten aus authorize() in den Token schreiben
        token.id = user.id ?? "";
        token.istAdmin = (user as { istAdmin: boolean }).istAdmin;
        token.vorname = (user as { vorname: string }).vorname;
        token.nachname = (user as { nachname: string }).nachname;
        token.username = (user as { username: string }).username;
      }
      return token;
    },

    // session() stellt Nutzerdaten für das Frontend bereit
    async session({ session, token }) {
      session.user.id = token.id as string;
      session.user.istAdmin = token.istAdmin as boolean;
      session.user.vorname = token.vorname as string;
      session.user.nachname = token.nachname as string;
      session.user.username = token.username as string;
      return session;
    },
  },

  // providers werden in auth.ts überschrieben (mit DB-Zugriff)
  providers: [],
} satisfies NextAuthConfig;
