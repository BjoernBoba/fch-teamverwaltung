// =============================================================
// app/api/auth/[...nextauth]/route.ts – NextAuth API Route
// =============================================================
// Diese Datei bindet NextAuth in das Next.js API-System ein.
// Der [...nextauth]-Ordnername bedeutet: alle Anfragen unter /api/auth/*
// werden von NextAuth verarbeitet (z.B. /api/auth/signin, /api/auth/signout).
// Wir müssen hier nichts konfigurieren – alles kommt aus auth.ts.

import { handlers } from "@/auth";

// GET und POST Handler von NextAuth direkt exportieren
export const { GET, POST } = handlers;
