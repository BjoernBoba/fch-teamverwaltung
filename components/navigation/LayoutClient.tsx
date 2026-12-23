// =============================================================
// components/navigation/LayoutClient.tsx – Responsives Layout-Wrapper
// =============================================================
// Client Component: verwaltet den Drawer-State der mobilen Sidebar.
// Erhält den fertigen Sidebar-Inhalt als JSX-Prop, damit Sidebar.tsx
// und UserMenu.tsx unverändert bleiben (Server- bzw. Client-Components).

"use client";

import { useState, useEffect, Suspense } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import LadeIndikator from "@/components/navigation/LadeIndikator";

type Props = {
  sidebarContent: React.ReactNode;
  children: React.ReactNode;
};

export default function LayoutClient({ sidebarContent, children }: Props) {
  const [offen, setOffen] = useState(false);
  const pfad = usePathname();

  // Sidebar bei jeder Navigation automatisch schließen
  useEffect(() => {
    setOffen(false);
  }, [pfad]);

  return (
    <div className="flex min-h-screen bg-gray-50">

      {/* Ladeindikator – oben fixiert, erscheint bei interner Navigation */}
      <Suspense fallback={null}>
        <LadeIndikator />
      </Suspense>

      {/* Mobile Top-Bar – nur auf kleinen Bildschirmen sichtbar (< md = 768px) */}
      <header className="md:hidden fixed top-0 inset-x-0 h-14 z-30 bg-[#2D3A3B] flex items-center px-4 gap-3 shadow-md">
        <button
          onClick={() => setOffen(v => !v)}
          className="text-white/70 hover:text-white transition-colors p-1 -ml-1"
          aria-label="Navigation öffnen"
        >
          {offen ? <X size={22} /> : <Menu size={22} />}
        </button>
        {/* FCH-Logo-Bereich – kompakt, passend zur Sidebar */}
        <div className="flex items-center gap-2.5">
          <div className="w-0.5 h-8 bg-[#88BF72] rounded-full" />
          <div>
            <p className="text-[10px] font-semibold text-[#88BF72] uppercase tracking-widest leading-tight">FC 08 Homburg</p>
            <p className="text-sm font-bold text-white leading-tight">Teamverwaltung</p>
          </div>
        </div>
      </header>

      {/* Backdrop – abgedunkelter Hintergrund wenn Drawer offen, schließt beim Klick */}
      {offen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/50"
          onClick={() => setOffen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar-Container:
          - Desktop (≥ md): immer sichtbar (translate-x-0)
          - Mobile: per CSS-Transform ein-/ausgeblendet
          z-50 liegt über dem Backdrop (z-40) */}
      <div
        className={`fixed left-0 top-0 h-full w-64 z-50 flex flex-col bg-[#2D3A3B]
          transition-transform duration-300 ease-in-out
          md:translate-x-0
          ${offen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {sidebarContent}
      </div>

      {/* Hauptinhalt:
          - Desktop: ml-64 für die fixierte Sidebar
          - Mobile: kein ml, aber pt-14 für die fixierte Top-Bar
          - Padding: p-4 auf Mobile, p-8 auf Desktop */}
      <main className="flex-1 md:ml-64 pt-14 md:pt-0 p-4 md:p-8 min-h-screen overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}
