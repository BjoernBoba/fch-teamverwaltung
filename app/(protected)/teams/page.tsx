// =============================================================
// app/(protected)/teams/page.tsx – Teamübersicht
// =============================================================
// Zeigt alle Teams die der eingeloggte Nutzer sehen darf.
// Admins sehen alle Teams, Trainer nur die ihnen zugewiesenen.

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

export default async function TeamsSeite() {
  const session = await auth();
  if (!session) redirect("/login");

  const istAdmin = session.user.istAdmin ?? false;
  const nutzerId = parseInt(session.user.id ?? "0", 10);

  // Teams laden – Admins sehen alle, Trainer nur ihre zugewiesenen
  const teams = await prisma.team.findMany({
    where: istAdmin
      ? undefined // Admins: alle Teams
      : { teamRechte: { some: { nutzerId, kannLesen: true } } },
    orderBy: [{ saison: { startJahr: "desc" } }, { bezeichnung: "asc" }],
    include: {
      saison: true,
      // Spieleranzahl mitzählen
      _count: { select: { teamSpieler: true } },
    },
  });

  return (
    <div>
      {/* Seitenheader */}
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-wide text-[#2D3A3B] uppercase">
          Meine Teams
        </h1>
        <p className="text-gray-500 mt-1 text-sm">
          {istAdmin
            ? "Alle Teams aller Saisons."
            : "Die Teams für die du Zugriffsrechte hast."}
        </p>
      </div>

      {teams.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          {istAdmin
            ? "Noch keine Teams vorhanden. Lege zuerst eine Saison und Teams an."
            : "Du hast noch keine Teamrechte. Bitte einen Admin dich einem Team zuzuweisen."}
        </div>
      ) : (
        // Teams nach Saison gruppieren
        <TeamGrid teams={teams} />
      )}
    </div>
  );
}

// Teams in einer Kachelansicht gruppiert nach Saison
type TeamMitAnzahl = {
  id: number;
  bezeichnung: string;
  jahrgang: number;
  saison: { id: number; bezeichnung: string };
  _count: { teamSpieler: number };
};

function TeamGrid({ teams }: { teams: TeamMitAnzahl[] }) {
  // Teams nach Saison gruppieren
  const gruppenMap = new Map<string, TeamMitAnzahl[]>();
  for (const team of teams) {
    const key = team.saison.bezeichnung;
    if (!gruppenMap.has(key)) gruppenMap.set(key, []);
    gruppenMap.get(key)!.push(team);
  }
  const gruppen = Array.from(gruppenMap.entries());

  return (
    <div className="space-y-8">
      {gruppen.map(([saison, saisonTeams]) => (
        <div key={saison}>
          {/* Saison-Überschrift */}
          <h2 className="text-lg font-semibold tracking-wide text-[#2D3A3B] uppercase mb-3">
            Saison {saison}
          </h2>

          {/* Teamkacheln */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {saisonTeams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/${team.id}`}
                className="bg-white rounded-xl border border-gray-200 p-5 hover:border-[#88BF72] hover:shadow-md transition-all group"
              >
                {/* Grüner Akzentbalken oben */}
                <div className="w-8 h-1 bg-[#88BF72] rounded-full mb-3 group-hover:w-12 transition-all" />

                <p className="text-xl font-semibold text-[#2D3A3B] tracking-wide" style={{ fontFamily: "var(--font-oswald)" }}>
                  {team.bezeichnung}
                </p>
                <p className="text-sm text-gray-400 mt-1">Jahrgang {team.jahrgang}</p>

                {/* Spieleranzahl */}
                <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
                  <span className="text-[#88BF72]">👥</span>
                  <span>{team._count.teamSpieler} {team._count.teamSpieler === 1 ? "Spieler" : "Spieler"}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
