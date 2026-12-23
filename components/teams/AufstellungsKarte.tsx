// =============================================================
// components/teams/AufstellungsKarte.tsx
// Drag-and-Drop Aufstellungseditor mit visuellem Spielfeld
// =============================================================
// Zeigt ein Spielfeld (SVG), auf dem Spieler per Drag & Drop
// positioniert werden können. Daneben eine Ersatzbank und eine
// Liste verfügbarer (noch nicht eingeplanter) Spieler.
// Gastspieler aus anderen Teams können über eine Suche hinzugefügt werden.

"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { kaderSpeichern } from "@/app/(protected)/teams/[teamId]/spiele/actions";

// =============================================================
// Typen
// =============================================================

type MiniSpieler = { id: number; vorname: string; nachname: string; rueckennummer: number | null; hauptposition?: string | null };

// Nur die Felder die AufstellungsKarte aus den Teilnahmen braucht
type Teilnahme = {
  spielerId: number;
  einsatzStatus: "STARTELF" | "BANK" | null;
  einsatzMinuten: number | null;
  positionX: number | null;
  positionY: number | null;
};

// Gespeicherte Auswechslung aus der Datenbank
type AuswechslungProp = {
  id: number;
  rausSpielerId: number;
  reinSpielerId: number;
  minute: number | null;
};

// Lokale Auswechslung im State (temporäre ID für neue Einträge)
type Wechsel = {
  id: string;
  rausId: number;
  reinId: number;
  minute: number | null;
};

type Bereich = "feld" | "bank" | "pool";

type SpielerZustand = {
  bereich: Bereich;
  posX: number; // Prozentwert 0-100 auf dem Spielfeld (nur "feld" relevant)
  posY: number;
  minuten: string; // Einsatzminuten als String für das Eingabefeld
};

type Props = {
  teamId: number;
  spielId: number;
  dauerMinuten: number;
  teamSpieler: MiniSpieler[];
  gastKandidaten?: MiniSpieler[]; // Spieler aus anderen Teams als mögliche Gastspieler
  teilnahmen: Teilnahme[];
  auswechslungen: AuswechslungProp[];
  kannSchreiben: boolean;
};

// =============================================================
// Standard-Aufstellung 4-3-3 (Angriff nach oben, y=0 oben)
// =============================================================

const DEFAULT_POSITIONEN: Array<{ x: number; y: number }> = [
  { x: 50, y: 85 }, // Torwart
  { x: 18, y: 68 }, // Linker Außenverteidiger
  { x: 37, y: 72 }, // Innenverteidiger links
  { x: 63, y: 72 }, // Innenverteidiger rechts
  { x: 82, y: 68 }, // Rechter Außenverteidiger
  { x: 25, y: 48 }, // Linkes Mittelfeld
  { x: 50, y: 51 }, // Zentrales Mittelfeld
  { x: 75, y: 48 }, // Rechtes Mittelfeld
  { x: 22, y: 24 }, // Linker Flügel
  { x: 50, y: 18 }, // Mittelstürmer
  { x: 78, y: 24 }, // Rechter Flügel
];

// =============================================================
// Hilfsfunktionen
// =============================================================

// Zwei Initialen für den Spieler-Chip
function initialen(s: MiniSpieler): string {
  return (s.vorname[0] + s.nachname[0]).toUpperCase();
}

// Nachname auf max. 10 Zeichen kürzen (erlaubt z.B. "Konieczny")
function kurzName(s: MiniSpieler): string {
  return s.nachname.length > 10 ? s.nachname.slice(0, 9) + "." : s.nachname;
}

// Torwart zuerst, dann aufsteigend nach Rückennummer (keine Nummer = am Ende)
function sortiereKader(spieler: MiniSpieler[]): MiniSpieler[] {
  return [...spieler].sort((a, b) => {
    const aTW = a.hauptposition === "Torwart";
    const bTW = b.hauptposition === "Torwart";
    if (aTW && !bTW) return -1;
    if (!aTW && bTW) return 1;
    if (a.rueckennummer !== null && b.rueckennummer !== null)
      return a.rueckennummer - b.rueckennummer;
    if (a.rueckennummer !== null) return -1;
    if (b.rueckennummer !== null) return 1;
    return a.nachname.localeCompare(b.nachname, "de");
  });
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function AufstellungsKarte({
  teamId, spielId, dauerMinuten, teamSpieler, gastKandidaten = [], teilnahmen, auswechslungen, kannSchreiben,
}: Props) {
  const pitchRef        = useRef<HTMLDivElement>(null);
  const istErstesRender = useRef(true);  // Initialen Ladezustand beim Mount nicht auto-speichern
  const autoSaveTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPending, startTransition] = useTransition();
  const [gespeichert, setGespeichert] = useState(false);
  const [dragOverBereich, setDragOverBereich] = useState<Bereich | null>(null);
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [gastSuche, setGastSuche] = useState("");

  // Auswechslungen aus gespeichertem Zustand initialisieren
  const [wechsel, setWechsel] = useState<Wechsel[]>(() =>
    auswechslungen.map(a => ({
      id:     String(a.id),
      rausId: a.rausSpielerId,
      reinId: a.reinSpielerId,
      minute: a.minute,
    }))
  );
  const [zeigeWechselFormular, setZeigeWechselFormular] = useState(false);

  // Gastspieler die bereits gespeicherte Teilnahmen haben (beim Laden wiederherstellen)
  const [gastHinzugefuegt, setGastHinzugefuegt] = useState<MiniSpieler[]>(() => {
    const teamIds = new Set(teamSpieler.map(s => s.id));
    return teilnahmen
      .filter(t => !teamIds.has(t.spielerId))
      .map(t => gastKandidaten.find(g => g.id === t.spielerId))
      .filter((s): s is MiniSpieler => s !== undefined);
  });

  // Alle Spieler (Team + hinzugefügte Gäste) kombiniert
  const alleSpieler = [...teamSpieler, ...gastHinzugefuegt];

  // Initialen Zustand aus den gespeicherten Teilnahmen aufbauen
  const [aufstellung, setAufstellung] = useState<Map<number, SpielerZustand>>(() => {
    let feldIdx = 0;
    const eintraege: Array<[number, SpielerZustand]> = [];

    // Team-Stammkader
    for (const s of teamSpieler) {
      const t = teilnahmen.find(t => t.spielerId === s.id);
      if (!t || !t.einsatzStatus) {
        eintraege.push([s.id, { bereich: "pool", posX: 50, posY: 50, minuten: "" }]);
      } else if (t.einsatzStatus === "STARTELF") {
        const def = DEFAULT_POSITIONEN[feldIdx++] ?? { x: 50, y: 50 };
        eintraege.push([s.id, {
          bereich: "feld",
          posX: t.positionX ?? def.x,
          posY: t.positionY ?? def.y,
          minuten: t.einsatzMinuten?.toString() ?? "",
        }]);
      } else {
        eintraege.push([s.id, {
          bereich: "bank",
          posX: 50, posY: 50,
          minuten: t.einsatzMinuten?.toString() ?? "",
        }]);
      }
    }

    // Bereits gespeicherte Gastspieler mit ihren Teilnahmen
    const teamIds = new Set(teamSpieler.map(s => s.id));
    for (const t of teilnahmen.filter(t => !teamIds.has(t.spielerId))) {
      if (t.einsatzStatus === "STARTELF") {
        eintraege.push([t.spielerId, {
          bereich: "feld",
          posX: t.positionX ?? 50,
          posY: t.positionY ?? 50,
          minuten: t.einsatzMinuten?.toString() ?? "",
        }]);
      } else {
        eintraege.push([t.spielerId, {
          bereich: "bank",
          posX: 50, posY: 50,
          minuten: t.einsatzMinuten?.toString() ?? "",
        }]);
      }
    }

    return new Map(eintraege);
  });

  // --- State-Änderungen ---

  // Spieler in einen anderen Bereich verschieben, optional mit neuer Position
  function setBereich(spielerId: number, bereich: Bereich, posX?: number, posY?: number) {
    setAufstellung(prev => {
      const n = new Map(prev);
      const alt = n.get(spielerId)!;
      // Startelf: volle Spieldauer als Standard-Minutenwert setzen (nur wenn noch leer)
      const minuten = bereich === "feld" && alt.minuten === ""
        ? String(dauerMinuten)
        : alt.minuten;
      n.set(spielerId, {
        ...alt,
        bereich,
        minuten,
        posX: posX ?? alt.posX,
        posY: posY ?? alt.posY,
      });
      return n;
    });
    setGespeichert(false);
  }

  function setMinuten(spielerId: number, minuten: string) {
    setAufstellung(prev => {
      const n = new Map(prev);
      n.set(spielerId, { ...n.get(spielerId)!, minuten });
      return n;
    });
    setGespeichert(false);
  }

  // Gastspieler aus der Kandidatenliste zur Aufstellung hinzufügen (landet im Pool)
  function gastSpielerHinzufuegen(spieler: MiniSpieler) {
    setGastHinzugefuegt(prev => [...prev, spieler]);
    setAufstellung(prev => {
      const n = new Map(prev);
      n.set(spieler.id, { bereich: "pool", posX: 50, posY: 50, minuten: "" });
      return n;
    });
    setGastSuche("");
    setGespeichert(false);
  }

  // Gastspieler komplett aus der Aufstellung entfernen
  function gastEntfernen(spielerId: number) {
    setGastHinzugefuegt(prev => prev.filter(g => g.id !== spielerId));
    setAufstellung(prev => {
      const n = new Map(prev);
      n.delete(spielerId);
      return n;
    });
    setGespeichert(false);
  }

  // Auswechslung eintragen: Spielzeiten beider Spieler automatisch anpassen
  function wechselHinzufuegen(rausId: number, reinId: number, minute: number | null) {
    setWechsel(prev => [...prev, {
      id: Math.random().toString(36).slice(2),
      rausId, reinId, minute,
    }]);
    setAufstellung(prev => {
      const n = new Map(prev);
      const raus = n.get(rausId);
      const rein = n.get(reinId);
      if (minute !== null) {
        if (raus) n.set(rausId, { ...raus, minuten: String(minute) });
        if (rein) n.set(reinId, { ...rein, minuten: String(dauerMinuten - minute) });
      }
      return n;
    });
    setGespeichert(false);
    setZeigeWechselFormular(false);
  }

  // Auswechslung entfernen: Spielzeiten zurücksetzen
  function wechselEntfernen(id: string) {
    const w = wechsel.find(w => w.id === id);
    if (!w) return;
    setWechsel(prev => prev.filter(w => w.id !== id));
    setAufstellung(prev => {
      const n = new Map(prev);
      const raus = n.get(w.rausId);
      const rein = n.get(w.reinId);
      if (raus) n.set(w.rausId, { ...raus, minuten: String(dauerMinuten) });
      if (rein) n.set(w.reinId, { ...rein, minuten: "" });
      return n;
    });
    setGespeichert(false);
  }

  // --- Hilfswerte ---

  const imBereich = (b: Bereich) => alleSpieler.filter(s => aufstellung.get(s.id)?.bereich === b);
  const feldSpieler = imBereich("feld");
  const bankSpieler = imBereich("bank");
  const poolSpieler = imBereich("pool");

  // Sortierte Versionen für Listenansicht (Torwart zuerst, dann nach Rückennummer)
  const feldSpielerSortiert = sortiereKader(feldSpieler);
  const bankSpielerSortiert = sortiereKader(bankSpieler);

  // Gastkandidaten die noch nicht hinzugefügt wurden und zum Suchbegriff passen
  const bereitsHinzugefuegt = new Set(gastHinzugefuegt.map(s => s.id));
  const gastSuchergebnisse = gastSuche.trim().length >= 2
    ? gastKandidaten
        .filter(s => !bereitsHinzugefuegt.has(s.id))
        .filter(s =>
          `${s.vorname} ${s.nachname}`.toLowerCase().includes(gastSuche.toLowerCase()) ||
          `${s.nachname} ${s.vorname}`.toLowerCase().includes(gastSuche.toLowerCase())
        )
        .slice(0, 6)
    : [];

  // --- Drag & Drop ---

  function onDragStart(e: React.DragEvent, spielerId: number) {
    e.dataTransfer.setData("id", String(spielerId));
    e.dataTransfer.effectAllowed = "move";
    setDraggedId(spielerId);
  }

  function onDragEnd() {
    setDraggedId(null);
    setDragOverBereich(null);
  }

  // Drop auf das Spielfeld: Position anhand der Mauskoordinaten berechnen
  function onPitchDrop(e: React.DragEvent) {
    e.preventDefault();
    const id = parseInt(e.dataTransfer.getData("id"), 10);
    const istSchonAufFeld = aufstellung.get(id)?.bereich === "feld";

    // Maximal 11 Spieler auf dem Feld
    if (!istSchonAufFeld && feldSpieler.length >= 11) {
      setDragOverBereich(null);
      setDraggedId(null);
      return;
    }

    if (pitchRef.current) {
      const rect = pitchRef.current.getBoundingClientRect();
      // Position in Prozent (4-96% damit Chips nicht abgeschnitten werden)
      const x = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100));
      setBereich(id, "feld", x, y);
    }
    setDraggedId(null);
    setDragOverBereich(null);
  }

  // Drop auf die Ersatzbank
  function onBankDrop(e: React.DragEvent) {
    e.preventDefault();
    const id = parseInt(e.dataTransfer.getData("id"), 10);
    if (aufstellung.get(id)?.bereich !== "bank" && bankSpieler.length >= 11) {
      setDragOverBereich(null);
      setDraggedId(null);
      return;
    }
    setBereich(id, "bank");
    setDraggedId(null);
    setDragOverBereich(null);
  }

  // Drop auf die "Entfernen"-Zone → Spieler zurück in den Pool
  function onPoolDrop(e: React.DragEvent) {
    e.preventDefault();
    const id = parseInt(e.dataTransfer.getData("id"), 10);
    setBereich(id, "pool");
    setDraggedId(null);
    setDragOverBereich(null);
  }

  // DragLeave nur auslösen wenn Maus das Element wirklich verlässt (nicht Kind-Elemente)
  function onDragLeave(e: React.DragEvent, bereich: Bereich) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      if (dragOverBereich === bereich) setDragOverBereich(null);
    }
  }

  // --- Speichern ---

  function speichern() {
    // Alle Spieler (Team + Gäste) die nicht im Pool sind einteilen
    const eintraege = alleSpieler
      .filter(s => aufstellung.get(s.id)?.bereich !== "pool")
      .map(s => {
        const z = aufstellung.get(s.id)!;
        return {
          spielerId:      s.id,
          einsatzStatus:  (z.bereich === "feld" ? "STARTELF" : "BANK") as "STARTELF" | "BANK",
          einsatzMinuten: z.minuten ? parseInt(z.minuten, 10) : null,
          positionX:      z.bereich === "feld" ? z.posX : null,
          positionY:      z.bereich === "feld" ? z.posY : null,
        };
      });
    const wechselEintraege = wechsel.map(w => ({
      rausSpielerId: w.rausId,
      reinSpielerId: w.reinId,
      minute:        w.minute,
    }));
    startTransition(async () => {
      await kaderSpeichern(spielId, teamId, eintraege, wechselEintraege);
      setGespeichert(true);
    });
  }

  // Auto-Save: 700ms nach der letzten Änderung automatisch speichern
  useEffect(() => {
    if (!kannSchreiben) return;
    // Initialen Ladezustand beim Mount nicht speichern
    if (istErstesRender.current) { istErstesRender.current = false; return; }

    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(speichern, 700);

    return () => { if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aufstellung, wechsel, gastHinzugefuegt]);

  // =============================================================
  // Render
  // =============================================================

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase">Aufstellung</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {feldSpieler.length}/11 Startelf · {bankSpieler.length}/11 Bank
          </p>
        </div>
        {kannSchreiben && (
          <div className="text-xs min-w-[7rem] text-right">
            {isPending
              ? <span className="text-gray-400">Speichert…</span>
              : gespeichert
                ? <span className="text-[#88BF72]">✓ Gespeichert</span>
                : null
            }
          </div>
        )}
      </div>

      {/* Hauptbereich: Spielfeld + Seitenleiste */}
      <div className="flex gap-4 items-start">

        {/* ===== Linke Seite: Spielfeld (kompakt, feste Breite) ===== */}
        <div className="w-96 shrink-0 space-y-2">

          {/* Spielfeld */}
          <div
            ref={pitchRef}
            className={`relative w-full rounded-lg overflow-hidden select-none transition-all ${
              dragOverBereich === "feld" && kannSchreiben
                ? "shadow-[inset_0_0_0_3px_rgba(255,255,255,0.7)]"
                : ""
            }`}
            style={{ aspectRatio: "100 / 155" }}
            onDragOver={kannSchreiben ? (e) => { e.preventDefault(); setDragOverBereich("feld"); } : undefined}
            onDragLeave={kannSchreiben ? (e) => onDragLeave(e, "feld") : undefined}
            onDrop={kannSchreiben ? onPitchDrop : undefined}
          >
            {/* SVG-Spielfeldzeichnung */}
            <SpielfeldSvg />

            {/* Spieler-Chips auf dem Feld */}
            {feldSpieler.map(s => {
              const z = aufstellung.get(s.id)!;
              return (
                <div
                  key={s.id}
                  title={`${s.vorname} ${s.nachname}`}
                  draggable={kannSchreiben}
                  onDragStart={e => onDragStart(e, s.id)}
                  onDragEnd={onDragEnd}
                  className={`absolute flex flex-col items-center z-10 pointer-events-auto ${
                    kannSchreiben ? "cursor-grab active:cursor-grabbing" : "cursor-default"
                  } ${draggedId === s.id ? "opacity-25" : ""}`}
                  style={{
                    left: `${z.posX}%`,
                    top:  `${z.posY}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  {/* Kreis: Rückennummer wenn vorhanden, sonst Initialen */}
                  <div className="w-9 h-9 rounded-full bg-[#2D3A3B] border-2 border-white shadow-lg flex items-center justify-center text-white text-xs font-bold">
                    {s.rueckennummer ?? initialen(s)}
                  </div>
                  {/* Nachname */}
                  <span
                    className="text-[0.6rem] font-semibold text-white leading-none mt-0.5 whitespace-nowrap"
                    style={{ textShadow: "0 1px 3px rgba(0,0,0,0.9)" }}
                  >
                    {kurzName(s)}
                  </span>
                </div>
              );
            })}

            {/* Hinweistext wenn Feld leer */}
            {feldSpieler.length === 0 && kannSchreiben && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <p className="text-white/40 text-xs text-center px-2">
                  Spieler<br />hierher ziehen
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ===== Rechte Seite: Spielerliste + Pool (füllt verbleibenden Platz) ===== */}
        <div className="flex-1 min-w-0 space-y-3">

          {/* Startelf-Liste */}
          {feldSpieler.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                Startelf
              </p>
              <div className="space-y-px">
                {feldSpielerSortiert.map(s => (
                  <SpielerZeile
                    key={s.id}
                    spieler={s}
                    minuten={aufstellung.get(s.id)!.minuten}
                    istGast={gastHinzugefuegt.some(g => g.id === s.id)}
                    kannSchreiben={kannSchreiben}
                    onMinutenChange={v => setMinuten(s.id, v)}
                    onEntfernen={() => setBereich(s.id, "pool")}
                    draggable={kannSchreiben}
                    isDragging={draggedId === s.id}
                    onDragStart={e => onDragStart(e, s.id)}
                    onDragEnd={onDragEnd}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Bank-Liste */}
          {bankSpieler.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                Bank
              </p>
              <div className="space-y-px">
                {bankSpielerSortiert.map(s => (
                  <SpielerZeile
                    key={s.id}
                    spieler={s}
                    minuten={aufstellung.get(s.id)!.minuten}
                    istGast={gastHinzugefuegt.some(g => g.id === s.id)}
                    kannSchreiben={kannSchreiben}
                    onMinutenChange={v => setMinuten(s.id, v)}
                    onEntfernen={() => setBereich(s.id, "pool")}
                    draggable={kannSchreiben}
                    isDragging={draggedId === s.id}
                    onDragStart={e => onDragStart(e, s.id)}
                    onDragEnd={onDragEnd}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Verfügbare Spieler (nur im Bearbeitungsmodus) */}
          {kannSchreiben && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                Verfügbar ({poolSpieler.length})
              </p>
              <div className="space-y-px max-h-60 overflow-y-auto">
                {poolSpieler.map(s => {
                  const istGast = gastHinzugefuegt.some(g => g.id === s.id);
                  return (
                    <div
                      key={s.id}
                      title={`${s.vorname} ${s.nachname} – auf Feld oder Bank ziehen`}
                      draggable
                      onDragStart={e => onDragStart(e, s.id)}
                      onDragEnd={onDragEnd}
                      className={`flex items-center gap-2 px-2 py-1 rounded cursor-grab hover:bg-[#88BF72]/10 transition-colors group ${
                        draggedId === s.id ? "opacity-25" : ""
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[0.5rem] font-bold shrink-0 ${
                        istGast ? "bg-amber-100 text-amber-600 ring-1 ring-amber-300" : "bg-gray-200 text-gray-500"
                      }`}>
                        {s.rueckennummer ?? initialen(s)}
                      </div>
                      <span className="text-sm font-medium text-[#2D3A3B] truncate flex-1">{s.nachname}</span>
                      {/* Gast-Badge + Entfernen-Button */}
                      {istGast && (
                        <>
                          <span className="text-[0.6rem] text-amber-500 font-semibold shrink-0">Gast</span>
                          <button
                            onClick={e => { e.stopPropagation(); gastEntfernen(s.id); }}
                            title="Gastspieler entfernen"
                            className="text-gray-300 hover:text-red-400 transition-colors text-sm leading-none opacity-0 group-hover:opacity-100 shrink-0"
                          >
                            ✕
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
                {poolSpieler.length === 0 && (
                  <p className="text-xs text-gray-300 py-1">Alle im Kader</p>
                )}
              </div>

              {/* Gastspieler hinzufügen */}
              {gastKandidaten.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    Gastspieler hinzufügen
                  </p>
                  <input
                    type="text"
                    value={gastSuche}
                    onChange={e => setGastSuche(e.target.value)}
                    placeholder="Name eingeben (mind. 2 Zeichen)…"
                    className="w-full border border-gray-200 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#88BF72]"
                  />
                  {/* Suchergebnisse */}
                  {gastSuchergebnisse.length > 0 && (
                    <div className="mt-1 border border-gray-200 rounded overflow-hidden">
                      {gastSuchergebnisse.map(s => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => gastSpielerHinzufuegen(s)}
                          className="w-full flex items-center gap-2 px-2 py-1.5 hover:bg-amber-50 transition-colors text-left border-b border-gray-100 last:border-b-0"
                        >
                          <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-[0.5rem] font-bold shrink-0">
                            {s.rueckennummer ?? initialen(s)}
                          </div>
                          <span className="text-sm font-medium text-[#2D3A3B] flex-1">{s.nachname}, {s.vorname}</span>
                          <span className="text-xs text-amber-500 font-semibold shrink-0">+ hinzufügen</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {gastSuche.trim().length >= 2 && gastSuchergebnisse.length === 0 && (
                    <p className="text-xs text-gray-300 mt-1">Keine Ergebnisse für &ldquo;{gastSuche}&rdquo;</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Leerzustand (read-only, kein Kader) */}
          {!kannSchreiben && feldSpieler.length === 0 && bankSpieler.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-4">Kein Kader erfasst.</p>
          )}
        </div>
      </div>

      {/* Drop-Zone "Entfernen": volle Breite, erscheint nur beim Ziehen eines Kader-Spielers */}
      {kannSchreiben && draggedId !== null && aufstellung.get(draggedId)?.bereich !== "pool" && (
        <div
          className={`mt-3 rounded border-2 border-dashed py-2 text-center text-xs transition-all ${
            dragOverBereich === "pool"
              ? "border-red-400 bg-red-50 text-red-500"
              : "border-gray-300 text-gray-400"
          }`}
          onDragOver={e => { e.preventDefault(); setDragOverBereich("pool"); }}
          onDragLeave={e => onDragLeave(e, "pool")}
          onDrop={onPoolDrop}
        >
          Aus Kader entfernen
        </div>
      )}

      {/* ===== Ersatzbank (volle Breite, unterhalb beider Spalten) ===== */}
      <div
        className={`mt-3 rounded-lg border-2 transition-all p-3 min-h-[3.5rem] ${
          dragOverBereich === "bank" && kannSchreiben
            ? "border-[#88BF72] bg-[#88BF72]/10"
            : "border-dashed border-gray-200 bg-gray-50"
        }`}
        onDragOver={kannSchreiben ? (e) => { e.preventDefault(); setDragOverBereich("bank"); } : undefined}
        onDragLeave={kannSchreiben ? (e) => onDragLeave(e, "bank") : undefined}
        onDrop={kannSchreiben ? onBankDrop : undefined}
      >
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
          Ersatzbank ({bankSpieler.length}/11)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {bankSpielerSortiert.map(s => {
            const istGast = gastHinzugefuegt.some(g => g.id === s.id);
            return (
              <div
                key={s.id}
                title={`${s.vorname} ${s.nachname}${istGast ? " (Gastspieler)" : ""}`}
                draggable={kannSchreiben}
                onDragStart={e => onDragStart(e, s.id)}
                onDragEnd={onDragEnd}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-full border ${
                  istGast
                    ? "bg-amber-50 border-amber-200"
                    : "bg-[#2D3A3B]/10 border-[#2D3A3B]/20"
                } ${kannSchreiben ? "cursor-grab active:cursor-grabbing" : ""} ${draggedId === s.id ? "opacity-25" : ""}`}
              >
                <div className={`w-6 h-6 rounded-full text-white flex items-center justify-center text-[0.5rem] font-bold shrink-0 ${
                  istGast ? "bg-amber-400" : "bg-[#2D3A3B]"
                }`}>
                  {s.rueckennummer ?? initialen(s)}
                </div>
                <span className="text-xs font-medium text-[#2D3A3B]">
                  {s.nachname}
                </span>
              </div>
            );
          })}
          {bankSpieler.length === 0 && (
            <p className="text-xs text-gray-300">
              {kannSchreiben ? "Ersatzspieler hierher ziehen" : "Keine Ersatzspieler"}
            </p>
          )}
        </div>
      </div>

      {/* ===== Auswechslungen ===== */}
      <div className="mt-3 border border-gray-200 rounded-lg p-3">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Auswechslungen ({wechsel.length})
          </p>
          {/* Formular-Öffner: nur wenn Feld und Bank besetzt */}
          {kannSchreiben && feldSpieler.length > 0 && bankSpieler.length > 0 && !zeigeWechselFormular && (
            <button
              onClick={() => setZeigeWechselFormular(true)}
              className="text-xs text-[#88BF72] hover:text-[#76aa61] font-medium"
            >
              + Auswechslung
            </button>
          )}
        </div>

        {/* Liste der Auswechslungen */}
        {wechsel.length > 0 && (
          <div className="space-y-1 mb-2">
            {[...wechsel].sort((a, b) => (a.minute ?? Infinity) - (b.minute ?? Infinity)).map(w => {
              // Namen aus alleSpieler suchen (inkl. Gastspieler)
              const raus = alleSpieler.find(s => s.id === w.rausId);
              const rein = alleSpieler.find(s => s.id === w.reinId);
              return (
                <div key={w.id} className="flex items-center gap-2 px-2 py-1.5 bg-gray-50 rounded-lg text-xs">
                  <span className="font-bold text-[#88BF72] w-8 shrink-0 text-right">
                    {w.minute ? `${w.minute}'` : "–'"}
                  </span>
                  <span className="text-red-400 font-medium shrink-0">↓</span>
                  <span className="text-[#2D3A3B] flex-1 truncate">{raus?.nachname ?? "?"}</span>
                  <span className="text-[#88BF72] font-medium shrink-0">↑</span>
                  <span className="text-[#2D3A3B] flex-1 truncate">{rein?.nachname ?? "?"}</span>
                  {kannSchreiben && (
                    <button
                      onClick={() => wechselEntfernen(w.id)}
                      title="Auswechslung entfernen"
                      className="text-gray-300 hover:text-red-400 transition-colors text-sm leading-none shrink-0"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {wechsel.length === 0 && !zeigeWechselFormular && (
          <p className="text-xs text-gray-300">
            {kannSchreiben ? "Noch keine Auswechslungen" : "Keine Auswechslungen"}
          </p>
        )}

        {/* Formular neue Auswechslung */}
        {zeigeWechselFormular && (
          <WechselFormular
            feldSpieler={feldSpieler}
            bankSpieler={bankSpieler}
            vorhandeneWechsel={wechsel}
            dauerMinuten={dauerMinuten}
            onHinzufuegen={wechselHinzufuegen}
            onAbbrechen={() => setZeigeWechselFormular(false)}
          />
        )}
      </div>
    </div>
  );
}

// =============================================================
// Formular: Auswechslung eintragen
// =============================================================

function WechselFormular({
  feldSpieler, bankSpieler, vorhandeneWechsel, dauerMinuten, onHinzufuegen, onAbbrechen,
}: {
  feldSpieler: MiniSpieler[];
  bankSpieler: MiniSpieler[];
  vorhandeneWechsel: Wechsel[];
  dauerMinuten: number;
  onHinzufuegen: (rausId: number, reinId: number, minute: number | null) => void;
  onAbbrechen: () => void;
}) {
  const [rausId, setRausId] = useState("");
  const [reinId, setReinId] = useState("");
  const [minute, setMinute] = useState("");

  // Bereits ausgewechselte/eingewechselte Spieler aus den Dropdowns ausschließen
  const bereitsRaus = new Set(vorhandeneWechsel.map(w => w.rausId));
  const bereitsRein = new Set(vorhandeneWechsel.map(w => w.reinId));
  const verfuegbarRaus = feldSpieler.filter(s => !bereitsRaus.has(s.id));
  const verfuegbarRein = bankSpieler.filter(s => !bereitsRein.has(s.id));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rausId || !reinId) return;
    const min = minute ? parseInt(minute, 10) : null;
    onHinzufuegen(parseInt(rausId, 10), parseInt(reinId, 10), min);
  }

  return (
    <form onSubmit={submit} className="mt-2 border border-gray-200 rounded-lg p-3 bg-gray-50 space-y-2">
      <div className="flex gap-2 flex-wrap">
        {/* Ausgewechselter Spieler */}
        <div className="flex-1 min-w-[8rem]">
          <label className="text-[0.6rem] font-semibold text-gray-500 uppercase tracking-wider">
            Raus (Feld)
          </label>
          <select
            value={rausId}
            onChange={e => setRausId(e.target.value)}
            required
            className="mt-0.5 w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#88BF72]"
          >
            <option value="">– Spieler –</option>
            {verfuegbarRaus.map(s => (
              <option key={s.id} value={s.id}>
                {s.rueckennummer ? `${s.rueckennummer} – ` : ""}{s.nachname}
              </option>
            ))}
          </select>
        </div>

        {/* Eingewechselter Spieler */}
        <div className="flex-1 min-w-[8rem]">
          <label className="text-[0.6rem] font-semibold text-gray-500 uppercase tracking-wider">
            Rein (Bank)
          </label>
          <select
            value={reinId}
            onChange={e => setReinId(e.target.value)}
            required
            className="mt-0.5 w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#88BF72]"
          >
            <option value="">– Spieler –</option>
            {verfuegbarRein.map(s => (
              <option key={s.id} value={s.id}>
                {s.rueckennummer ? `${s.rueckennummer} – ` : ""}{s.nachname}
              </option>
            ))}
          </select>
        </div>

        {/* Spielminute */}
        <div className="w-20 shrink-0">
          <label className="text-[0.6rem] font-semibold text-gray-500 uppercase tracking-wider">
            Minute
          </label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={minute}
            onChange={e => setMinute(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
            placeholder={`1–${dauerMinuten}`}
            className="mt-0.5 w-full border border-gray-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#88BF72]"
          />
        </div>
      </div>

      <div className="flex gap-2">
        <Button type="submit" className="bg-[#88BF72] hover:bg-[#76aa61] text-white text-xs h-7 px-3">
          Eintragen
        </Button>
        <Button type="button" variant="outline" onClick={onAbbrechen} className="text-xs h-7 px-3">
          Abbrechen
        </Button>
      </div>
    </form>
  );
}

// =============================================================
// SVG Spielfeld-Zeichnung
// =============================================================
// ViewBox 100×155 entspricht annähernd echten Maßen 68m × 105m.
// Der Angriff geht nach oben (y=0 = Tor des Gegners).

function SpielfeldSvg() {
  return (
    <svg
      className="absolute inset-0 w-full h-full"
      viewBox="0 0 100 155"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* Rasenfläche */}
      <rect width="100" height="155" fill="#2e7d32" />
      {/* Rasenmuster (alternierende dunklere Streifen) */}
      {[0, 2, 4, 6, 8, 10, 12, 14].map(i => (
        <rect key={i} x="0" y={i * 10 + 1} width="100" height="9" fill="#277128" />
      ))}

      {/* Spielfeldrahmen */}
      <rect x="2" y="3" width="96" height="149" fill="none" stroke="white" strokeWidth="0.7" opacity="0.7" />

      {/* Mittellinie */}
      <line x1="2" y1="77.5" x2="98" y2="77.5" stroke="white" strokeWidth="0.6" opacity="0.7" />

      {/* Mittelkreis */}
      <circle cx="50" cy="77.5" r="13" fill="none" stroke="white" strokeWidth="0.6" opacity="0.7" />
      <circle cx="50" cy="77.5" r="0.8" fill="white" opacity="0.7" />

      {/* Strafraum oben (Gegner) */}
      <rect x="21" y="3" width="58" height="22" fill="none" stroke="white" strokeWidth="0.6" opacity="0.7" />
      {/* Torraum oben */}
      <rect x="35" y="3" width="30" height="8" fill="none" stroke="white" strokeWidth="0.6" opacity="0.7" />
      {/* Strafstoßpunkt oben */}
      <circle cx="50" cy="18" r="0.8" fill="white" opacity="0.7" />
      {/* Torumriss oben */}
      <rect x="40" y="0.5" width="20" height="3" fill="none" stroke="white" strokeWidth="0.5" opacity="0.45" />

      {/* Strafraum unten (eigenes Team) */}
      <rect x="21" y="130" width="58" height="22" fill="none" stroke="white" strokeWidth="0.6" opacity="0.7" />
      {/* Torraum unten */}
      <rect x="35" y="144" width="30" height="8" fill="none" stroke="white" strokeWidth="0.6" opacity="0.7" />
      {/* Strafstoßpunkt unten */}
      <circle cx="50" cy="137" r="0.8" fill="white" opacity="0.7" />
      {/* Torumriss unten */}
      <rect x="40" y="151.5" width="20" height="3" fill="none" stroke="white" strokeWidth="0.5" opacity="0.45" />

      {/* Eckfahnen (Viertelkreise) */}
      <path d="M 2 11 A 8 8 0 0 0 10 3"   fill="none" stroke="white" strokeWidth="0.5" opacity="0.45" />
      <path d="M 90 3 A 8 8 0 0 0 98 11"  fill="none" stroke="white" strokeWidth="0.5" opacity="0.45" />
      <path d="M 2 144 A 8 8 0 0 1 10 152" fill="none" stroke="white" strokeWidth="0.5" opacity="0.45" />
      <path d="M 90 152 A 8 8 0 0 1 98 144" fill="none" stroke="white" strokeWidth="0.5" opacity="0.45" />
    </svg>
  );
}

// =============================================================
// Spieler-Zeile (für die rechte Liste: Startelf + Bank)
// =============================================================

function SpielerZeile({
  spieler, minuten, istGast, kannSchreiben, onMinutenChange, onEntfernen,
  draggable, isDragging, onDragStart, onDragEnd,
}: {
  spieler: MiniSpieler;
  minuten: string;
  istGast?: boolean;
  kannSchreiben: boolean;
  onMinutenChange: (v: string) => void;
  onEntfernen: () => void;
  draggable?: boolean;
  isDragging?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
}) {
  // Spielzeiten sind standardmäßig read-only; Klick auf Wert oder ✎ aktiviert das Eingabefeld
  const [minutenEditAktiv, setMinutenEditAktiv] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function editAktivieren(e: React.MouseEvent) {
    e.stopPropagation();
    setMinutenEditAktiv(true);
    // Focus im nächsten Tick setzen, damit das Input gerendert ist
    setTimeout(() => inputRef.current?.select(), 0);
  }

  function editBeenden() {
    setMinutenEditAktiv(false);
  }

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`flex items-center gap-2 px-2 py-1 rounded group ${
        kannSchreiben
          ? "hover:bg-gray-100 cursor-grab active:cursor-grabbing"
          : ""
      } ${isDragging ? "opacity-25" : ""}`}
    >
      {/* Rückennummer */}
      {spieler.rueckennummer !== null && (
        <span className="text-xs font-bold text-gray-400 shrink-0 w-5 text-right leading-none">
          {spieler.rueckennummer}
        </span>
      )}

      {/* Nachname */}
      <span className="text-sm font-medium text-[#2D3A3B] flex-1 truncate min-w-0">
        {spieler.nachname}
      </span>

      {/* Gast-Kennzeichnung */}
      {istGast && (
        <span className="text-[0.6rem] text-amber-500 font-semibold shrink-0">G</span>
      )}

      {/* Spielzeiten: read-only Anzeige mit Klick-zum-Bearbeiten */}
      {kannSchreiben && (
        minutenEditAktiv ? (
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={minuten}
            autoFocus
            onChange={e => onMinutenChange(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
            onBlur={editBeenden}
            placeholder="—"
            title="Einsatzminuten"
            className="w-9 border border-[#88BF72] rounded px-1 py-0.5 text-xs text-center focus:outline-none focus:ring-1 focus:ring-[#88BF72]"
            onClick={e => e.stopPropagation()}
          />
        ) : (
          <button
            type="button"
            onClick={editAktivieren}
            title="Spielzeit bearbeiten"
            className="w-9 text-xs text-gray-500 font-medium text-center rounded hover:bg-gray-200 transition-colors py-0.5 shrink-0"
          >
            {minuten ? `${minuten}'` : <span className="opacity-30 group-hover:opacity-70 text-[0.6rem]">✎</span>}
          </button>
        )
      )}

      {/* Read-only Ansicht (kein Schreibrecht) */}
      {!kannSchreiben && (
        minuten
          ? <span className="text-xs text-gray-500 shrink-0">{minuten}&apos;</span>
          : null
      )}

      {/* Entfernen-Schaltfläche */}
      {kannSchreiben && (
        <button
          onClick={onEntfernen}
          title="Aus Kader entfernen"
          className="text-gray-300 hover:text-red-400 transition-colors leading-none opacity-0 group-hover:opacity-100 text-sm px-0.5"
        >
          ×
        </button>
      )}
    </div>
  );
}
