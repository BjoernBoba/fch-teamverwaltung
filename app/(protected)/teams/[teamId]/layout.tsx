// =============================================================
// app/(protected)/teams/[teamId]/layout.tsx – Team-Layout
// =============================================================
// Gemeinsamer Header + Tab-Navigation (Spieler | Training) für alle
// Unterseiten eines Teams. Prüft Zugriffsberechtigung einmalig hier.

import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

type Props = {
  params: Promise<{ teamId: string }>;
  children: React.ReactNode;
};

export default async function TeamLayout({ params, children }: Props) {
  const { teamId: teamIdStr } = await params;
  const teamId = parseInt(teamIdStr, 10);
  if (isNaN(teamId)) notFound();

  const session = await auth();
  if (!session) redirect("/login");

  const istAdmin = session.user.istAdmin ?? false;
  const nutzerId = parseInt(session.user.id ?? "0", 10);

  // Zugriffsprüfung: Admin oder TeamRecht vorhanden
  if (!istAdmin) {
    const recht = await prisma.teamRecht.findUnique({
      where: { nutzerId_teamId: { nutzerId, teamId } },
    });
    if (!recht) notFound();
  }

  // Team mit Saison laden
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { saison: true },
  });
  if (!team) notFound();

  return (
    <div>
      {/* Breadcrumb Navigation */}
      <div className="mb-2 text-sm text-gray-400">
        <Link href="/teams" className="hover:text-[#88BF72]">Meine Teams</Link>
        <span className="mx-2">›</span>
        <span className="text-gray-600">{team.bezeichnung}</span>
      </div>

      {/* Seitenheader */}
      <div className="mb-6">
        <p className="text-sm text-[#88BF72] font-medium tracking-wider uppercase mb-1">
          Saison {team.saison.bezeichnung}
        </p>
        <h1 className="text-3xl font-semibold tracking-wide text-[#2D3A3B] uppercase">
          {team.bezeichnung}
        </h1>
        <p className="text-gray-500 mt-1 text-sm">Jahrgang {team.jahrgang}</p>
      </div>

      {/* Tab-Navigation entfernt – Navigation erfolgt ausschließlich über die Sidebar */}

      {/* Seiteninhalt des jeweiligen Tabs */}
      <div className="mt-6">{children}</div>
    </div>
  );
}
