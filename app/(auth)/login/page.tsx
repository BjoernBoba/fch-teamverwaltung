// =============================================================
// app/(auth)/login/page.tsx – Login-Seite im FCH-Design
// =============================================================

"use client";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";

// useSearchParams() muss in einer eigenen Komponente mit Suspense-Wrapper liegen
function LoginFormular() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [username, setUsername] = useState("");
  const [passwort, setPasswort] = useState("");
  const [fehler, setFehler] = useState("");
  const [laedt, setLaedt] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFehler("");
    setLaedt(true);

    const ergebnis = await signIn("credentials", {
      username,
      password: passwort,
      redirect: false,
    });

    setLaedt(false);

    if (ergebnis?.error) {
      setFehler("Benutzername oder Passwort ist falsch.");
      return;
    }

    const ziel = searchParams.get("callbackUrl") ?? "/dashboard";
    router.push(ziel);
    router.refresh();
  }

  return (
    <div className="w-full max-w-sm">

      {/* Mobiler Header (nur auf kleinen Screens) */}
      <div className="lg:hidden text-center mb-8">
        <h1 className="text-2xl font-bold text-[#2D3A3B]">FC 08 Homburg</h1>
        <p className="text-[#88BF72] font-semibold">Teamverwaltung</p>
      </div>

      <h2 className="text-2xl font-bold text-[#2D3A3B] mb-1">Anmelden</h2>
      <p className="text-gray-500 text-sm mb-8">Bitte melde dich mit deinen Zugangsdaten an.</p>

      <form onSubmit={handleSubmit} className="space-y-5">

        {/* Benutzername */}
        <div>
          <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
            Benutzername
          </label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#88BF72] focus:border-[#88BF72]"
            placeholder="Benutzername eingeben"
          />
        </div>

        {/* Passwort */}
        <div>
          <label htmlFor="passwort" className="block text-sm font-medium text-gray-700 mb-1">
            Passwort
          </label>
          <input
            id="passwort"
            type="password"
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
            required
            autoComplete="current-password"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#88BF72] focus:border-[#88BF72]"
            placeholder="Passwort eingeben"
          />
        </div>

        {/* Fehlermeldung */}
        {fehler && (
          <p className="text-red-600 text-sm bg-red-50 px-3 py-2 rounded-lg border border-red-200">
            {fehler}
          </p>
        )}

        {/* Anmelden-Button im FCH-Grün */}
        <button
          type="submit"
          disabled={laedt}
          className="w-full py-2.5 px-4 bg-[#88BF72] hover:bg-[#79af63] text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {laedt ? "Wird angemeldet..." : "Anmelden"}
        </button>
      </form>
    </div>
  );
}

export default function LoginSeite() {
  return (
    <div className="min-h-screen flex">

      {/* Linke Seite – dunkles FCH-Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#2D3A3B] flex-col items-center justify-center p-12">
        {/* Grüner Akzentbalken */}
        <div className="w-1 h-16 bg-[#88BF72] rounded-full mb-8" />
        <h1 className="text-4xl font-bold text-white text-center leading-tight mb-3">
          FC 08 Homburg
        </h1>
        <p className="text-[#88BF72] text-lg font-semibold tracking-wide mb-6">
          Teamverwaltung
        </p>
        <p className="text-white/40 text-sm text-center max-w-xs">
          Jugendteams verwalten, Trainingseinheiten dokumentieren und Statistiken einsehen.
        </p>
      </div>

      {/* Rechte Seite – Login-Formular */}
      <div className="flex-1 flex items-center justify-center bg-gray-50 p-8">
        {/* Suspense erforderlich wegen useSearchParams() */}
        <Suspense>
          <LoginFormular />
        </Suspense>
      </div>
    </div>
  );
}
