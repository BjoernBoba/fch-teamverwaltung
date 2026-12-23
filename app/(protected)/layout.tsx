// =============================================================
// app/(protected)/layout.tsx – Layout für alle eingeloggten Seiten
// =============================================================
// Server Component: lädt Session und Teams, übergibt Sidebar-Inhalt
// als JSX-Prop an LayoutClient (der den mobilen Drawer-State hält).

import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import Sidebar from "@/components/navigation/Sidebar";
import UserMenu from "@/components/navigation/UserMenu";
import LayoutClient from "@/components/navigation/LayoutClient";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const istAdmin = session?.user.istAdmin ?? false;
  const nutzerId = parseInt(session?.user.id ?? "0", 10);

  // Teams des Nutzers laden: Admins sehen alle, Trainer nur ihre eigenen
  const teams = istAdmin
    ? await prisma.team.findMany({ orderBy: { bezeichnung: "asc" } })
    : await prisma.team.findMany({
        where: { teamRechte: { some: { nutzerId } } },
        orderBy: { bezeichnung: "asc" },
      });

  // Sidebar-Inhalt als JSX-Prop – bleibt Server-Component-gerendert
  const sidebarContent = (
    <>
      <Sidebar istAdmin={istAdmin} teams={teams.map(t => ({ id: t.id, bezeichnung: t.bezeichnung }))} />
      <UserMenu />
    </>
  );

  return (
    <LayoutClient sidebarContent={sidebarContent}>
      {children}
    </LayoutClient>
  );
}
