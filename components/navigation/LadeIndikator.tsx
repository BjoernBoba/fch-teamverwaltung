// =============================================================
// components/navigation/LadeIndikator.tsx
// =============================================================
// Dünner Fortschrittsbalken am oberen Rand während der Navigation.
// Startet beim Klick auf einen internen Link, verschwindet wenn
// die neue Seite geladen ist (usePathname hat sich geändert).

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Phase = "idle" | "laedt" | "fertig";

export default function LadeIndikator() {
  const pathname  = usePathname();
  const [phase, setPhase]         = useState<Phase>("idle");
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const letzterPfad               = useRef(pathname);
  const abbruchTimer              = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cursor-Position verfolgen
  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      setCursorPos({ x: e.clientX, y: e.clientY });
    }
    document.addEventListener("mousemove", handleMouseMove);
    return () => document.removeEventListener("mousemove", handleMouseMove);
  }, []);

  // Link-Klick → Balken starten
  useEffect(() => {
    function handleKlick(e: MouseEvent) {
      const link = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
      if (!link) return;

      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("http") || link.target === "_blank") return;

      setPhase("laedt");

      if (abbruchTimer.current) clearTimeout(abbruchTimer.current);
      abbruchTimer.current = setTimeout(() => setPhase("idle"), 10_000);
    }

    document.addEventListener("click", handleKlick);
    return () => document.removeEventListener("click", handleKlick);
  }, []);

  // Pathname-Änderung → fertigstellen
  useEffect(() => {
    if (pathname !== letzterPfad.current) {
      letzterPfad.current = pathname;
      if (abbruchTimer.current) clearTimeout(abbruchTimer.current);

      setPhase("fertig");
      const t = setTimeout(() => setPhase("idle"), 500);
      return () => clearTimeout(t);
    }
  }, [pathname]);

  if (phase === "idle") return null;

  const laedt = phase === "laedt";

  return (
    <>
      {/* Spinner am Cursor */}
      {laedt && (
        <div
          className="fixed z-[200] pointer-events-none"
          style={{ left: cursorPos.x + 14, top: cursorPos.y + 14 }}
        >
          <div className="w-5 h-5 rounded-full border-2 border-gray-200 border-t-[#88BF72] animate-spin" />
        </div>
      )}

      {/* Fortschrittsbalken oben */}
      <div
        className="fixed top-0 left-0 right-0 z-[200] h-[4px] bg-[#88BF72]"
        style={
          laedt
            ? {
                animation: "ladebalken 2s cubic-bezier(0.05, 0.6, 0.6, 0.95) forwards",
                boxShadow: "0 0 10px 2px rgba(136, 191, 114, 0.7)",
              }
            : { width: "100%", opacity: 0, transition: "opacity 0.4s ease", boxShadow: "0 0 10px 2px rgba(136, 191, 114, 0.7)" }
        }
      />
    </>
  );
}
