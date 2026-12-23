// =============================================================
// components/navigation/Sidebar.tsx – Linke Navigationsleiste mit Team-Baum
// =============================================================
// Client Component: braucht usePathname() für aktive Hervorhebung und
// useState() für auf-/zugeklappte Team-Knoten.

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Separator } from "@/components/ui/separator";

type Team = {
  id: number;
  bezeichnung: string;
};

type SidebarProps = {
  istAdmin: boolean;
  teams: Team[];
};

// Sub-Einträge unter jedem Team
const TEAM_KNOTEN = [
  { label: "Team-Dashboard", pfadSuffix: "",         icon: "📊" },
  { label: "Spieler",     pfadSuffix: "",          icon: "👥" },
  { label: "Training",    pfadSuffix: "/training", icon: "📋" },
];

// Admin-Navigationspunkte
const ADMIN_NAV = [
  { href: "/admin/nutzer",  label: "Nutzer",         icon: "👤" },
  { href: "/admin/saisons", label: "Saisons & Teams", icon: "🏆" },
];

export default function Sidebar({ istAdmin, teams }: SidebarProps) {
  const pfad = usePathname();
  const router = useRouter();

  // Team-ID aus dem Pfad ableiten (z.B. /teams/3/training → 3)
  const aktivesTeamId = (() => {
    const match = pfad.match(/^\/teams\/(\d+)/);
    return match ? parseInt(match[1], 10) : null;
  })();

  // Aufgeklappte Teams: standardmäßig nur das aktive Team
  const [ausgeklappt, setAusgeklappt] = useState<Set<number>>(
    new Set(aktivesTeamId !== null ? [aktivesTeamId] : [])
  );

  // Wenn sich der aktive Pfad ändert (z.B. Navigation), aktives Team aufklappen
  useEffect(() => {
    if (aktivesTeamId !== null) {
      setAusgeklappt(prev => {
        if (prev.has(aktivesTeamId)) return prev;
        return new Set([...prev, aktivesTeamId]);
      });
    }
  }, [aktivesTeamId]);

  function toggleTeam(teamId: number) {
    setAusgeklappt(prev => {
      const n = new Set(prev);
      if (n.has(teamId)) n.delete(teamId);
      else n.add(teamId);
      return n;
    });
  }

  function teamKlick(teamId: number) {
    // Aufklappen + zur Team-Übersicht navigieren
    setAusgeklappt(prev => new Set([...prev, teamId]));
    router.push(`/teams/${teamId}`);
  }

  return (
    <aside className="flex-1 flex flex-col overflow-y-auto bg-[#2D3A3B]">

      {/* Logo / App-Name */}
      <div className="p-6 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-1 h-10 bg-[#88BF72] rounded-full" />
          <div>
            <p className="text-sm font-semibold text-[#88BF72] uppercase tracking-widest">FC 08 Homburg</p>
            <h1 className="text-lg font-bold text-white leading-tight">Teamverwaltung</h1>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">

        {/* Globales Dashboard */}
        <NavLink
          href="/dashboard"
          label="Dashboard"
          icon="📊"
          aktiv={pfad === "/dashboard"}
        />

        {/* Team-Baum */}
        {teams.length > 0 && (
          <>
            <div className="pt-3 pb-1 px-3">
              <p className="text-xs font-semibold text-white/30 uppercase tracking-wider">Meine Teams</p>
            </div>

            {teams.map(team => {
              const istOffen       = ausgeklappt.has(team.id);
              const istAktivesTeam = team.id === aktivesTeamId;

              return (
                <div key={team.id}>
                  {/* Team-Kopfzeile */}
                  <div className={`flex items-center gap-1 rounded-lg transition-colors ${
                    istAktivesTeam ? "bg-[#88BF72]/15" : "hover:bg-white/5"
                  }`}>
                    {/* Team-Name → navigiert zur Übersicht */}
                    <button
                      onClick={() => teamKlick(team.id)}
                      className={`flex-1 text-left px-3 py-2 text-sm font-medium transition-colors ${
                        istAktivesTeam ? "text-[#88BF72]" : "text-white/80 hover:text-white"
                      }`}
                    >
                      {team.bezeichnung}
                    </button>

                    {/* Pfeil-Toggle */}
                    <button
                      onClick={() => toggleTeam(team.id)}
                      className="px-2 py-2 text-white/30 hover:text-white/60 transition-colors text-xs"
                      aria-label={istOffen ? "Zuklappen" : "Aufklappen"}
                    >
                      {istOffen ? "▾" : "›"}
                    </button>
                  </div>

                  {/* Unterknoten */}
                  {istOffen && (
                    <div className="ml-3 mt-0.5 mb-1 space-y-0.5 border-l border-white/10 pl-2">
                      {/* Spieler */}
                      <UnterNavLink
                        href={`/teams/${team.id}`}
                        label="Spieler"
                        icon="🏃"
                        aktiv={pfad === `/teams/${team.id}` || pfad.startsWith(`/teams/${team.id}/spieler`)}
                      />

                      {/* Spiele */}
                      <UnterNavLink
                        href={`/teams/${team.id}/spiele`}
                        label="Spiele"
                        icon="⚽"
                        aktiv={pfad === `/teams/${team.id}/spiele` || pfad.startsWith(`/teams/${team.id}/spiele/`)}
                      />

                      {/* Training */}
                      <UnterNavLink
                        href={`/teams/${team.id}/training`}
                        label="Training"
                        icon="📋"
                        aktiv={pfad.startsWith(`/teams/${team.id}/training`)}
                      />

                      {/* Dashboard (ehem. Statistiken/Auswertung) */}
                      <UnterNavLink
                        href={`/teams/${team.id}/auswertung`}
                        label="Team-Dashboard"
                        icon="📊"
                        aktiv={pfad.startsWith(`/teams/${team.id}/auswertung`)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {/* Admin-Bereich */}
        {istAdmin && (
          <>
            <Separator className="my-3 bg-white/10" />
            <div className="pb-1 px-3">
              <p className="text-xs font-semibold text-white/30 uppercase tracking-wider">Administration</p>
            </div>
            {ADMIN_NAV.map(e => (
              <NavLink
                key={e.href}
                href={e.href}
                label={e.label}
                icon={e.icon}
                aktiv={pfad.startsWith(e.href)}
              />
            ))}
          </>
        )}
      </nav>
    </aside>
  );
}

// Top-Level Navigationslink
function NavLink({ href, label, icon, aktiv }: {
  href: string;
  label: string;
  icon: string;
  aktiv: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
        aktiv
          ? "bg-[#88BF72]/20 text-[#88BF72] font-medium"
          : "text-white/70 hover:bg-white/10 hover:text-white"
      }`}
    >
      <span>{icon}</span>
      <span>{label}</span>
      {aktiv && <span className="ml-auto w-1 h-4 bg-[#88BF72] rounded-full" />}
    </Link>
  );
}

// Unterknoten-Link im Team-Baum
function UnterNavLink({ href, label, icon, aktiv }: {
  href: string;
  label: string;
  icon: string;
  aktiv: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
        aktiv
          ? "bg-[#88BF72]/20 text-[#88BF72] font-medium"
          : "text-white/50 hover:bg-white/10 hover:text-white/80"
      }`}
    >
      <span>{icon}</span>
      <span>{label}</span>
      {aktiv && <span className="ml-auto w-1 h-3.5 bg-[#88BF72] rounded-full" />}
    </Link>
  );
}
