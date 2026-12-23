// =============================================================
// types/next-auth.d.ts – TypeScript-Erweiterung für NextAuth Session
// =============================================================
// Standardmäßig kennt NextAuth nur "name", "email" und "image" im Session-User.
// Wir erweitern die Typen damit TypeScript unsere eigenen Felder
// (istAdmin, vorname, nachname, username) kennt und keine Fehler wirft.

import "next-auth";
import "next-auth/jwt";

// Erweiterung des Session-User-Objekts
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      istAdmin: boolean;    // true = Admin, darf alles verwalten
      vorname: string;
      nachname: string;
      username: string;     // Anmeldename (eindeutig)
    };
  }

  // Erweiterung des User-Objekts das authorize() zurückgibt
  interface User {
    istAdmin: boolean;
    vorname: string;
    nachname: string;
    username: string;
  }
}

// Erweiterung des JWT-Tokens (was im Cookie gespeichert wird)
declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    istAdmin: boolean;
    vorname: string;
    nachname: string;
    username: string;
  }
}
