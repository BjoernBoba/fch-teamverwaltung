// =============================================================
// app/(protected)/teams/[teamId]/spiele/page.tsx – Spielübersicht
// =============================================================
// Zeigt alle Spiele des Teams (anstehende zuerst, dann vergangene).

import { notFound } from "next/navigation";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import SpielListe from "@/components/teams/SpielListe";

type Props = { params: Promise<{ teamId: string }> };

export default async function SpieleSeite({ params }: Props) {
  const { teamId: teamIdStr } = await params;
  const teamId = parseInt(teamIdStr, 10);
  if (isNaN(teamId)) notFound();

  const session = await auth();
  const istAdmin = session?.user.istAdmin ?? false;
  const nutzerId = parseInt(session?.user.id ?? "0", 10);

  // Schreibrecht prüfen
  let kannSchreiben = istAdmin;
  if (!istAdmin) {
    const recht = await prisma.teamRecht.findUnique({
      where: { nutzerId_teamId: { nutzerId, teamId } },
    });
    kannSchreiben = recht?.kannSchreiben ?? false;
  }

  // Alle Spiele des Teams laden, inklusive Tor- und Teilnahme-Zähler
  const spiele = await prisma.spiel.findMany({
    where: { teamId },
    orderBy: [{ datum: "asc" }, { uhrzeit: "asc" }],
    include: {
      _count: { select: { tore: true, teilnahmen: true } },
    },
  });

  return (
    <SpielListe
      teamId={teamId}
      spiele={spiele}
      kannSchreiben={kannSchreiben}
    />
  );
}
