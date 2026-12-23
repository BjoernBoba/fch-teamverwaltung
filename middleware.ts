// =============================================================
// middleware.ts – Routenschutz (läuft in der Edge Runtime)
// =============================================================
// Die Middleware prüft bei jeder Anfrage ob der Nutzer eingeloggt ist.
// Sie verwendet nur auth.config.ts (kein Prisma, kein Node.js) → Edge-kompatibel.
// Das JWT-Cookie wird geprüft ohne Datenbankzugriff.

import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Leichtgewichtige Auth-Instanz nur mit Edge-kompatibler Konfiguration
const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const istEingeloggt = !!req.auth;
  const { pathname } = req.nextUrl;

  // Öffentliche Seiten die ohne Login erreichbar sind
  const oeffentlichePfade = ["/login"];
  const istOeffentlich = oeffentlichePfade.some((pfad) =>
    pathname.startsWith(pfad)
  );

  // Nicht eingeloggt und kein öffentlicher Pfad → zur Login-Seite weiterleiten
  if (!istEingeloggt && !istOeffentlich) {
    const loginUrl = new URL("/login", req.url);
    // Ursprüngliche Ziel-URL mitgeben für Weiterleitung nach erfolgreichem Login
    loginUrl.searchParams.set("callbackUrl", pathname);
    return Response.redirect(loginUrl);
  }

  // Bereits eingeloggt und versucht Login-Seite aufzurufen → zum Dashboard
  if (istEingeloggt && istOeffentlich) {
    return Response.redirect(new URL("/dashboard", req.url));
  }
});

// Middleware auf allen Pfaden aktiv, außer: statische Dateien, Next.js-Interna, Auth-API
export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.png$|.*\\.svg$).*)",
  ],
};
