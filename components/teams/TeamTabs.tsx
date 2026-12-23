// =============================================================
// components/teams/TeamTabs.tsx – Tab-Navigation für Teamseiten
// =============================================================
// Client Component: hebt den aktiven Tab anhand des aktuellen Pfads hervor.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function TeamTabs({ teamId }: { teamId: number }) {
  const pfad = usePathname();

  // Ein Tab ist aktiv wenn der Pfad exakt passt oder mit dem Pfad beginnt
  const tabs = [
    { label: "Spieler",    href: `/teams/${teamId}` },
    { label: "Spiele",     href: `/teams/${teamId}/spiele` },
    { label: "Training",   href: `/teams/${teamId}/training` },
    { label: "Auswertung", href: `/teams/${teamId}/auswertung` },
  ];

  return (
    <div className="flex gap-1 border-b border-gray-200">
      {tabs.map((tab) => {
        // Spieler-Tab: nur exakt /teams/[id] aktiv, nicht /teams/[id]/training
        const aktiv = tab.href === `/teams/${teamId}`
          ? pfad === tab.href
          : pfad.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              aktiv
                ? "border-[#88BF72] text-[#2D3A3B]"
                : "border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-300"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
