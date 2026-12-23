// =============================================================
// components/navigation/UserMenu.tsx – Nutzerbereich unten in der Sidebar
// =============================================================
// Zeigt den eingeloggten Nutzer und den Logout-Button.
// Passt zum dunklen FCH-Design der Sidebar.

import { auth, signOut } from "@/auth";

export default async function UserMenu() {
  const session = await auth();

  return (
    // Trennlinie oben mit leicht transparentem Weiß auf dunklem Hintergrund
    <div className="p-4 border-t border-white/10 bg-[#2D3A3B]">

      {/* Nutzerinformationen */}
      <div className="flex items-center gap-3 mb-3">
        {/* Avatar-Kreis mit Initialen */}
        <div className="w-8 h-8 rounded-full bg-[#88BF72]/30 flex items-center justify-center flex-shrink-0">
          <span className="text-[#88BF72] text-xs font-bold">
            {session?.user.vorname?.[0]}{session?.user.nachname?.[0]}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-white truncate">
            {session?.user.vorname} {session?.user.nachname}
          </p>
          <p className="text-xs text-white/40 truncate">{session?.user.username}</p>
        </div>
      </div>

      {/* Logout-Button */}
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button
          type="submit"
          className="w-full text-left text-xs text-white/40 hover:text-red-400 transition-colors py-1"
        >
          Abmelden
        </button>
      </form>
    </div>
  );
}
