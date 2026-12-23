// =============================================================
// components/teams/SpielerListe.tsx – Spielerverwaltung eines Teams
// =============================================================
// Client Component: Spielertabelle mit Bearbeitungs- und Anlegeformularen.

"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import Link from "next/link";
import { Pencil, X, UserMinus, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BestaetigenDialog } from "@/components/ui/bestaetigen-dialog";
import {
  spielerAnlegen,
  spielerBearbeiten,
  positionenSetzen,
  spielerAusTeamEntfernen,
  spielerZuordnen,
  verfuegbareSpielerLaden,
  spielerInaktivSetzen,
  spielerReaktivieren,
} from "@/app/(protected)/teams/[teamId]/actions";

// Typen
type Position = { id: number; bezeichnung: string; reihenfolge: number };

type SpielerMitPositionen = {
  id: number;
  vorname: string;
  nachname: string;
  geburtsdatum: Date;
  rueckennummer: number | null;
  starkerFuss: "RECHTS" | "LINKS" | "BEIDFUESSIG" | null;
  inaktivAb: Date | null; // null = aktiv; gesetzt = inaktiv ab diesem Datum
  positionen: {
    prioritaet: number;
    position: { id: number; bezeichnung: string; reihenfolge: number };
  }[];
};

type Props = {
  teamId: number;
  spieler: SpielerMitPositionen[];
  allePositionen: Position[];
  kannSchreiben: boolean;
};

// Spaltenbreiten: auf Mobile 3 Spalten (Nr | Name | Aktionen),
// ab sm (640px) alle 6 Spalten mit Positionen, Fuß und Geburtsdatum
const SPALTEN = "grid-cols-[2.5rem_1fr_7rem] sm:grid-cols-[2.5rem_1fr_10rem_7rem_7rem_9rem]";

const fussBeschriftung: Record<string, string> = {
  RECHTS: "Rechts",
  LINKS: "Links",
  BEIDFUESSIG: "Beidfüßig",
};

// Farbklassen je Position – satte Farben mit weißem Text für klare Unterscheidbarkeit
// Torwart (1): Amber | Verteidigung (2-3): Blau | Mittelfeld (4-5): Grün | Angriff (6-7): Orange/Rot
function positionFarbe(reihenfolge: number): string {
  switch (reihenfolge) {
    case 1: return "bg-amber-500 text-white";      // Torwart
    case 2: return "bg-sky-700 text-white";         // Innenverteidiger (dunkel)
    case 3: return "bg-sky-400 text-white";         // Außenverteidiger (hell)
    case 4: return "bg-emerald-700 text-white";     // MF Defensiv (dunkel)
    case 5: return "bg-emerald-500 text-white";     // MF Offensiv (hell)
    case 6: return "bg-orange-500 text-white";      // Flügelspieler
    case 7: return "bg-red-500 text-white";         // Stürmer
    default: return "bg-gray-400 text-white";
  }
}

// Kurz-Abkürzungen je Position (als Tooltip wird der Vollname angezeigt)
function positionKuerzel(reihenfolge: number): string {
  switch (reihenfolge) {
    case 1: return "TW";
    case 2: return "IV";
    case 3: return "AV";
    case 4: return "ZDM";
    case 5: return "ZOM";
    case 6: return "FL";
    case 7: return "ST";
    default: return "?";
  }
}

// Sortierbare Spalten
type Sortierung = "nummer" | "name" | "position" | "fuss" | "geburtsdatum";

// =============================================================
// Hauptkomponente
// =============================================================
export default function SpielerListe({ teamId, spieler, allePositionen, kannSchreiben }: Props) {
  const [ansicht, setAnsicht] = useState<"liste" | "neu" | "zuordnen">("liste");
  const [bearbeitenId, setBearbeitenId] = useState<number | null>(null);

  // Sortierung
  const [sortierung, setSortierung] = useState<Sortierung>("nummer");
  const [sortAsc, setSortAsc] = useState(true);

  // Filter – jeweils mehrere Werte wählbar, leeres Array = kein Filter aktiv
  const [filterFuesse, setFilterFuesse] = useState<string[]>([]);
  const [filterPositionIds, setFilterPositionIds] = useState<number[]>([]);

  // Steuert ob inaktive Spieler am Ende der Liste eingeblendet werden
  const [inaktiveZeigen, setInaktiveZeigen] = useState(false);

  // Sortierung umschalten: gleiche Spalte → Richtung wechseln, andere Spalte → neu asc
  function sortiereNach(spalte: Sortierung) {
    if (spalte === sortierung) setSortAsc((v) => !v);
    else { setSortierung(spalte); setSortAsc(true); }
  }

  // Filter + Sortierung anwenden
  const angezeigterSpieler = [...spieler]
    .filter((s) => filterFuesse.length === 0 || filterFuesse.includes(s.starkerFuss ?? ""))
    .filter((s) => filterPositionIds.length === 0 || s.positionen.some((p) => filterPositionIds.includes(p.position.id)))
    .sort((a, b) => {
      let cmp = 0;
      switch (sortierung) {
        case "nummer":   cmp = (a.rueckennummer ?? 999) - (b.rueckennummer ?? 999); break;
        case "name":     cmp = a.nachname.localeCompare(b.nachname) || a.vorname.localeCompare(b.vorname); break;
        case "position": {
          const posA = [...a.positionen].sort((x, y) => x.prioritaet - y.prioritaet)[0]?.position.reihenfolge ?? 99;
          const posB = [...b.positionen].sort((x, y) => x.prioritaet - y.prioritaet)[0]?.position.reihenfolge ?? 99;
          cmp = posA - posB;
          break;
        }
        case "fuss":         cmp = (a.starkerFuss ?? "").localeCompare(b.starkerFuss ?? ""); break;
        case "geburtsdatum": cmp = new Date(a.geburtsdatum).getTime() - new Date(b.geburtsdatum).getTime(); break;
      }
      return sortAsc ? cmp : -cmp;
    });

  const hatAktiveFilter = filterFuesse.length > 0 || filterPositionIds.length > 0;

  // Spieler nach Aktiv-Status trennen (Datumsvergleich auf Tagesbasis)
  const heuteNormiert = new Date();
  heuteNormiert.setHours(0, 0, 0, 0);
  const aktiveSpieler = angezeigterSpieler.filter(
    s => !s.inaktivAb || new Date(s.inaktivAb) > heuteNormiert,
  );
  const inaktiveSpieler = angezeigterSpieler.filter(
    s => s.inaktivAb && new Date(s.inaktivAb) <= heuteNormiert,
  );

  return (
    <div className="space-y-4">

      {/* Aktionsleiste */}
      {kannSchreiben && ansicht === "liste" && (
        <div className="flex gap-3">
          <Button onClick={() => setAnsicht("neu")} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
            + Neuer Spieler
          </Button>
          <Button variant="outline" onClick={() => setAnsicht("zuordnen")}>
            Bestehenden Spieler zuordnen
          </Button>
        </div>
      )}

      {/* Formular: Neuer Spieler */}
      {ansicht === "neu" && (
        <NeuerSpielerFormular
          teamId={teamId}
          allePositionen={allePositionen}
          vergebeneNummern={spieler.map((s) => s.rueckennummer).filter((n): n is number => n !== null)}
          onAbbrechen={() => setAnsicht("liste")}
        />
      )}

      {/* Formular: Bestehenden Spieler zuordnen */}
      {ansicht === "zuordnen" && (
        <SpielerZuordnenFormular teamId={teamId} onAbbrechen={() => setAnsicht("liste")} />
      )}

      {/* Spielerliste */}
      {spieler.length === 0 && ansicht === "liste" ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Noch keine Spieler in diesem Team.
        </div>
      ) : (
        <>
          {/* Filterzeile – eigener Container OHNE overflow-hidden, damit Dropdown nicht abgeschnitten wird */}
          <div className="bg-white rounded-xl border border-gray-200 flex flex-wrap items-center gap-3 px-4 py-3">

            {/* Filter: Fuß – Mehrfachauswahl via Toggle-Pills */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400 font-medium">Fuß:</span>
              {/* "Alle"-Pill: aktiv wenn kein Filter gesetzt */}
              <button
                onClick={() => setFilterFuesse([])}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  filterFuesse.length === 0
                    ? "bg-[#2D3A3B] text-white border-[#2D3A3B]"
                    : "bg-white text-gray-500 border-gray-200 hover:border-gray-400"
                }`}
              >
                Alle
              </button>
              {/* Einzelne Werte – unabhängig togglebar */}
              {["RECHTS", "LINKS", "BEIDFUESSIG"].map((wert) => {
                const aktiv = filterFuesse.includes(wert);
                return (
                  <button
                    key={wert}
                    onClick={() => setFilterFuesse(
                      aktiv ? filterFuesse.filter((f) => f !== wert) : [...filterFuesse, wert]
                    )}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      aktiv
                        ? "bg-[#2D3A3B] text-white border-[#2D3A3B]"
                        : "bg-white text-gray-500 border-gray-200 hover:border-gray-400"
                    }`}
                  >
                    {fussBeschriftung[wert]}
                  </button>
                );
              })}
            </div>

            {/* Trennlinie */}
            <div className="h-5 w-px bg-gray-200" />

            {/* Filter: Position – Checkbox-Dropdown */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400 font-medium">Position:</span>
              <PositionsFilter
                allePositionen={allePositionen}
                ausgewaehlt={filterPositionIds}
                onChange={setFilterPositionIds}
              />
            </div>

            {/* Aktive Filter zurücksetzen */}
            {hatAktiveFilter && (
              <button
                onClick={() => { setFilterFuesse([]); setFilterPositionIds([]); }}
                className="text-xs text-gray-400 hover:text-gray-600 underline ml-auto"
              >
                Filter zurücksetzen
              </button>
            )}
          </div>

          {/* Tabelle MIT overflow-hidden für saubere abgerundete Ecken */}
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">

            {/* Tabellenkopf mit klickbaren Spalten */}
            <div className={`grid ${SPALTEN} gap-4 px-4 py-2 border-b border-gray-100 bg-gray-50`}>
              <SpaltenKopf label="#"            spalte="nummer"       aktiv={sortierung} asc={sortAsc} onClick={sortiereNach} />
              <SpaltenKopf label="Spieler"      spalte="name"         aktiv={sortierung} asc={sortAsc} onClick={sortiereNach} />
              <SpaltenKopf label="Positionen"   spalte="position"     aktiv={sortierung} asc={sortAsc} onClick={sortiereNach} className="hidden sm:flex" />
              <SpaltenKopf label="Fuß"          spalte="fuss"         aktiv={sortierung} asc={sortAsc} onClick={sortiereNach} className="hidden sm:flex" />
              <SpaltenKopf label="Geburtsdatum" spalte="geburtsdatum" aktiv={sortierung} asc={sortAsc} onClick={sortiereNach} className="hidden sm:flex" />
              <span />
            </div>

            {/* Keine Treffer nach Filter */}
            {aktiveSpieler.length === 0 && inaktiveSpieler.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-gray-400">
                Kein Spieler entspricht den aktiven Filtern.
              </div>
            ) : (
              <>
                {/* Aktive Spieler */}
                {aktiveSpieler.map((s) =>
                  bearbeitenId === s.id ? (
                    <SpielerBearbeitenFormular
                      key={s.id}
                      teamId={teamId}
                      spieler={s}
                      allePositionen={allePositionen}
                      vergebeneNummern={spieler
                        .filter((other) => other.id !== s.id)
                        .map((other) => other.rueckennummer)
                        .filter((n): n is number => n !== null)}
                      onAbbrechen={() => setBearbeitenId(null)}
                    />
                  ) : (
                    <SpielerZeile
                      key={s.id}
                      spieler={s}
                      kannSchreiben={kannSchreiben}
                      teamId={teamId}
                      onBearbeiten={() => setBearbeitenId(s.id)}
                    />
                  )
                )}

                {/* Inaktive Spieler: Trennzeile + Toggle */}
                {inaktiveSpieler.length > 0 && (
                  <>
                    <div className="px-4 py-2 bg-gray-50 border-t border-b border-gray-100 flex items-center justify-between">
                      <span className="text-xs text-gray-400 font-medium">
                        {inaktiveSpieler.length} inaktive{inaktiveSpieler.length === 1 ? "r" : ""} Spieler
                      </span>
                      <button
                        onClick={() => setInaktiveZeigen(v => !v)}
                        className="text-xs text-[#88BF72] hover:text-[#76aa61] font-medium"
                      >
                        {inaktiveZeigen ? "Ausblenden" : "Anzeigen"}
                      </button>
                    </div>
                    {inaktiveZeigen && inaktiveSpieler.map((s) =>
                      bearbeitenId === s.id ? (
                        <SpielerBearbeitenFormular
                          key={s.id}
                          teamId={teamId}
                          spieler={s}
                          allePositionen={allePositionen}
                          vergebeneNummern={spieler
                            .filter((other) => other.id !== s.id)
                            .map((other) => other.rueckennummer)
                            .filter((n): n is number => n !== null)}
                          onAbbrechen={() => setBearbeitenId(null)}
                        />
                      ) : (
                        <SpielerZeile
                          key={s.id}
                          spieler={s}
                          kannSchreiben={kannSchreiben}
                          teamId={teamId}
                          onBearbeiten={() => setBearbeitenId(s.id)}
                        />
                      )
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// =============================================================
// Checkbox-Dropdown für Positions-Mehrfachauswahl
// =============================================================
function PositionsFilter({
  allePositionen,
  ausgewaehlt,
  onChange,
}: {
  allePositionen: Position[];
  ausgewaehlt: number[];
  onChange: (ids: number[]) => void;
}) {
  const [offen, setOffen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Klick außerhalb des Dropdowns schließt es
  useEffect(() => {
    function handleAusserhalb(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOffen(false);
      }
    }
    document.addEventListener("mousedown", handleAusserhalb);
    return () => document.removeEventListener("mousedown", handleAusserhalb);
  }, []);

  function togglePosition(id: number) {
    if (ausgewaehlt.includes(id)) onChange(ausgewaehlt.filter((x) => x !== id));
    else onChange([...ausgewaehlt, id]);
  }

  // Beschriftung des Trigger-Buttons
  const triggerLabel =
    ausgewaehlt.length === 0 ? "Alle"
    : ausgewaehlt.length === 1 ? allePositionen.find((p) => p.id === ausgewaehlt[0])?.bezeichnung ?? "1 Position"
    : `${ausgewaehlt.length} Positionen`;

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger-Button */}
      <button
        onClick={() => setOffen((v) => !v)}
        className={`text-xs px-2.5 py-1 rounded-full border transition-colors flex items-center gap-1 ${
          ausgewaehlt.length > 0
            ? "bg-[#2D3A3B] text-white border-[#2D3A3B]"
            : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
        }`}
      >
        {triggerLabel}
        <span className="opacity-60">{offen ? "▴" : "▾"}</span>
      </button>

      {/* Dropdown-Panel */}
      {offen && (
        <div className="absolute top-full left-0 mt-1 bg-white rounded-lg border border-gray-200 shadow-lg z-20 min-w-56 py-1">
          {/* Auswahl zurücksetzen (nur wenn etwas ausgewählt) */}
          {ausgewaehlt.length > 0 && (
            <button
              onClick={() => { onChange([]); setOffen(false); }}
              className="w-full text-left px-3 py-1.5 text-xs text-gray-400 hover:text-gray-600 border-b border-gray-100 mb-1"
            >
              Auswahl zurücksetzen
            </button>
          )}

          {/* Eine Checkbox-Zeile pro Position */}
          {allePositionen.map((pos) => (
            <label
              key={pos.id}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={ausgewaehlt.includes(pos.id)}
                onChange={() => togglePosition(pos.id)}
                className="accent-[#88BF72] w-3.5 h-3.5"
              />
              {/* Farbiger Kürzel-Chip */}
              <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${positionFarbe(pos.reihenfolge)}`}>
                {positionKuerzel(pos.reihenfolge)}
              </span>
              <span className="text-xs text-gray-700">{pos.bezeichnung}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Klickbarer Spaltenkopf mit Sortierindikator
// =============================================================
function SpaltenKopf({ label, spalte, aktiv, asc, onClick, className = "" }: {
  label: string;
  spalte: Sortierung;
  aktiv: Sortierung;
  asc: boolean;
  onClick: (s: Sortierung) => void;
  className?: string;
}) {
  const istAktiv = spalte === aktiv;
  return (
    <button
      onClick={() => onClick(spalte)}
      className={`flex items-center gap-1 text-xs font-semibold uppercase tracking-wider transition-colors ${
        istAktiv ? "text-[#2D3A3B]" : "text-gray-400 hover:text-gray-600"
      } ${className}`}
    >
      {label}
      <span className="text-[10px]">
        {istAktiv ? (asc ? "▲" : "▼") : "⇅"}
      </span>
    </button>
  );
}

// =============================================================
// Einzelne Spielerzeile – gleiche Spaltenbreiten wie Header
// =============================================================
function SpielerZeile({
  spieler, kannSchreiben, teamId, onBearbeiten,
}: {
  spieler: SpielerMitPositionen;
  kannSchreiben: boolean;
  teamId: number;
  onBearbeiten: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  // Steuert das eingebettete "Inaktiv ab"-Formular
  const [zeigeInaktivForm, setZeigeInaktivForm] = useState(false);
  const [datumWert, setDatumWert] = useState(() => new Date().toISOString().slice(0, 10));

  // Spieler gilt als inaktiv wenn inaktivAb gesetzt und heute oder früher liegt
  const heuteNormiert = new Date();
  heuteNormiert.setHours(0, 0, 0, 0);
  const inaktiv = !!spieler.inaktivAb && new Date(spieler.inaktivAb) <= heuteNormiert;

  // Positionen nach Priorität sortiert
  const positionen = [...spieler.positionen].sort((a, b) => a.prioritaet - b.prioritaet);

  function entfernen() {
    startTransition(async () => { await spielerAusTeamEntfernen(teamId, spieler.id); });
  }

  function inaktivSetzen() {
    startTransition(async () => {
      await spielerInaktivSetzen(teamId, spieler.id, datumWert);
      setZeigeInaktivForm(false);
    });
  }

  function reaktivieren() {
    startTransition(async () => { await spielerReaktivieren(teamId, spieler.id); });
  }

  // Inline-Formular wenn "Inaktiv setzen" geklickt wurde
  if (zeigeInaktivForm) {
    return (
      <div className="border-b border-gray-50 px-4 py-3 bg-orange-50/60 flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold text-[#2D3A3B]">
          {spieler.nachname}, {spieler.vorname}
        </span>
        <span className="text-xs text-gray-500">inaktiv ab:</span>
        <input
          type="date"
          value={datumWert}
          onChange={e => setDatumWert(e.target.value)}
          className="text-sm border border-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#88BF72]"
        />
        <Button
          size="sm"
          onClick={inaktivSetzen}
          disabled={isPending || !datumWert}
          className="bg-orange-500 hover:bg-orange-600 text-white h-7 text-xs px-3"
        >
          {isPending ? "Speichern…" : "Bestätigen"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setZeigeInaktivForm(false)}
          className="h-7 text-xs text-gray-500"
        >
          Abbrechen
        </Button>
      </div>
    );
  }

  return (
    <div className={`relative group grid ${SPALTEN} gap-4 px-4 py-3 border-b border-gray-50 hover:bg-[rgba(136,191,114,0.15)] transition-colors items-center${inaktiv ? " opacity-50" : ""}`}>
      {/* Unsichtbarer Link der die gesamte Zeile klickbar macht */}
      <Link href={`/teams/${teamId}/spieler/${spieler.id}`} className="absolute inset-0" aria-label={`${spieler.vorname} ${spieler.nachname} – Statistik`} />

      <span className="text-sm font-bold text-[#88BF72]">{spieler.rueckennummer ?? "–"}</span>

      {/* Name + ggf. "Inaktiv seit"-Badge */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-sm font-semibold text-[#2D3A3B] truncate transition-colors group-hover:text-[#76aa61]">
          {spieler.nachname}, {spieler.vorname}
        </span>
        {inaktiv && spieler.inaktivAb && (
          <span className="flex-shrink-0 text-xs text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded-full whitespace-nowrap">
            Inaktiv seit {new Date(spieler.inaktivAb).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })}
          </span>
        )}
      </div>

      {/* Positions-Chips – auf Mobile ausgeblendet */}
      <div className="hidden sm:flex gap-1 flex-wrap">
        {positionen.length > 0 ? positionen.map((p, i) => (
          <span
            key={i}
            title={p.position.bezeichnung}
            className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${positionFarbe(p.position.reihenfolge)}`}
          >
            {positionKuerzel(p.position.reihenfolge)}
          </span>
        )) : <span className="text-xs text-gray-300">–</span>}
      </div>

      <span className="hidden sm:block text-xs text-gray-500">
        {spieler.starkerFuss ? fussBeschriftung[spieler.starkerFuss] : "–"}
      </span>

      <span className="hidden sm:block text-xs text-gray-500">
        {new Date(spieler.geburtsdatum).toLocaleDateString("de-DE", {
          day: "2-digit", month: "2-digit", year: "numeric",
        })}
      </span>

      {/* Aktionen – relative z-10 damit sie über dem Cover-Link liegen */}
      {kannSchreiben ? (
        <div className="relative z-10 flex gap-1 justify-end">
          {/* Stammdaten bearbeiten */}
          <Button
            variant="ghost"
            size="sm"
            onClick={onBearbeiten}
            title="Bearbeiten"
            className="h-7 w-7 p-0 text-gray-400 hover:text-[#2D3A3B] hover:bg-gray-100"
          >
            <Pencil size={14} />
          </Button>

          {/* Inaktiv setzen bzw. Reaktivieren */}
          {inaktiv ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={reaktivieren}
              disabled={isPending}
              title="Wieder aktivieren"
              className="h-7 w-7 p-0 text-gray-400 hover:text-[#88BF72] hover:bg-green-50"
            >
              <UserCheck size={14} />
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setZeigeInaktivForm(true)}
              title="Inaktiv setzen"
              className="h-7 w-7 p-0 text-gray-400 hover:text-orange-500 hover:bg-orange-50"
            >
              <UserMinus size={14} />
            </Button>
          )}

          {/* Löschen mit Bestätigungs-Dialog */}
          <BestaetigenDialog
            titel="Spieler entfernen?"
            beschreibung={`${spieler.vorname} ${spieler.nachname} wird aus diesem Team entfernt. Der Spieler selbst bleibt erhalten.`}
            onBestaetigen={entfernen}
            isPending={isPending}
          >
            <Button
              variant="ghost"
              size="sm"
              disabled={isPending}
              title="Aus Team entfernen"
              className="h-7 w-7 p-0 text-gray-400 hover:text-red-600 hover:bg-red-50"
            >
              <X size={14} />
            </Button>
          </BestaetigenDialog>
        </div>
      ) : <span />}
    </div>
  );
}

// =============================================================
// Positions-Auswahl (wiederverwendbar für Anlegen + Bearbeiten)
// Verhindert doppelte Auswahl; sperrt Folge-Slots bis Vorgänger gefüllt ist.
// =============================================================
function PositionenAuswahl({
  allePositionen,
  value,
  onChange,
}: {
  allePositionen: Position[];
  value: (number | null)[];
  onChange: (neu: (number | null)[]) => void;
}) {
  const labels = ["Hauptposition", "2. Position", "3. Position"];

  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Positionen</p>
      <div className="flex flex-wrap gap-3">
        {[0, 1, 2].map((index) => {
          // Positionen die bereits in anderen Slots gewählt wurden ausschließen
          const andereGewaehlte = value
            .filter((_, i) => i !== index)
            .filter((id): id is number => id !== null);

          const verfuegbar = allePositionen
            .sort((a, b) => a.reihenfolge - b.reihenfolge)
            .filter((pos) => !andereGewaehlte.includes(pos.id));

          // Gesperrt wenn Vorgänger-Slot noch leer
          const gesperrt = index > 0 && value[index - 1] === null;

          return (
            <div key={index} className="flex flex-col gap-1">
              <label className={`text-xs ${gesperrt ? "text-gray-300" : "text-gray-400"}`}>
                {labels[index]}
              </label>
              <select
                value={value[index] ?? ""}
                disabled={gesperrt}
                onChange={(e) => {
                  const neu = [...value];
                  neu[index] = e.target.value ? parseInt(e.target.value) : null;
                  // Wenn Slot geleert: auch alle nachfolgenden Slots leeren
                  if (!e.target.value) {
                    for (let i = index + 1; i < 3; i++) neu[i] = null;
                  }
                  onChange(neu);
                }}
                className={`border rounded-lg px-3 py-2 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#88BF72] bg-white transition-colors ${
                  gesperrt ? "border-gray-100 text-gray-300 cursor-not-allowed" : "border-gray-300"
                }`}
              >
                <option value="">–</option>
                {verfuegbar.map((pos) => (
                  <option key={pos.id} value={pos.id}>{pos.bezeichnung}</option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =============================================================
// Formular: Neuer Spieler (inkl. Positionen + starker Fuß)
// =============================================================
function NeuerSpielerFormular({
  teamId, allePositionen, vergebeneNummern, onAbbrechen,
}: {
  teamId: number;
  allePositionen: Position[];
  vergebeneNummern: number[];
  onAbbrechen: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);
  const [positionen, setPositionen] = useState<(number | null)[]>([null, null, null]);
  const [rueckennummer, setRueckennummer] = useState("");

  // Prüfen ob die eingetragene Nummer bereits vergeben ist
  const nummerBereitsVergeben =
    rueckennummer !== "" && vergebeneNummern.includes(parseInt(rueckennummer, 10));

  function absenden(formData: FormData) {
    positionen.forEach((id, i) => { if (id) formData.set(`pos${i + 1}`, String(id)); });
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await spielerAnlegen(teamId, formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else onAbbrechen();
    });
  }

  return (
    <div className="bg-white rounded-xl border-2 border-[#88BF72] p-5">
      <h3 className="font-semibold text-[#2D3A3B] mb-4 text-lg tracking-wide uppercase">Neuer Spieler</h3>
      <form action={absenden} className="space-y-4">

        {/* Stammdaten */}
        <div className="flex flex-wrap gap-3">
          <Eingabefeld label="Vorname" name="vorname" placeholder="z.B. Max" required breite="w-44" />
          <Eingabefeld label="Nachname" name="nachname" placeholder="z.B. Mustermann" required breite="w-44" />
          <Eingabefeld label="Geburtsdatum" name="geburtsdatum" type="date" required breite="w-44" />
          {/* Rückennummer – controlled für inline Warnung */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Rückennummer</label>
            <input
              name="rueckennummer"
              type="number"
              placeholder="optional"
              value={rueckennummer}
              onChange={(e) => setRueckennummer(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-36 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
            />
            {/* Inline-Warnung wenn Nummer bereits vergeben */}
            {nummerBereitsVergeben && (
              <p className="text-xs text-amber-600 mt-0.5">
                ⚠ Nr. {rueckennummer} bereits vergeben
              </p>
            )}
          </div>

          {/* Starker Fuß */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Starker Fuß</label>
            <select
              name="starkerFuss"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-40 focus:outline-none focus:ring-2 focus:ring-[#88BF72] bg-white"
            >
              <option value="">–</option>
              <option value="RECHTS">Rechts</option>
              <option value="LINKS">Links</option>
              <option value="BEIDFUESSIG">Beidfüßig</option>
            </select>
          </div>
        </div>

        {/* Positionen */}
        <PositionenAuswahl
          allePositionen={allePositionen}
          value={positionen}
          onChange={setPositionen}
        />

        <div className="flex gap-2 pt-1">
          <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
            {isPending ? "Speichern..." : "Spieler anlegen"}
          </Button>
          <Button type="button" variant="outline" onClick={onAbbrechen} disabled={isPending}>Abbrechen</Button>
        </div>
      </form>
      {fehler && <p className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>}
    </div>
  );
}

// =============================================================
// Formular: Spieler bearbeiten (inline)
// =============================================================
function SpielerBearbeitenFormular({
  teamId, spieler, allePositionen, vergebeneNummern, onAbbrechen,
}: {
  teamId: number;
  spieler: SpielerMitPositionen;
  allePositionen: Position[];
  vergebeneNummern: number[]; // Nummern anderer Spieler im Team
  onAbbrechen: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);
  const [rueckennummer, setRueckennummer] = useState(spieler.rueckennummer?.toString() ?? "");

  const initialPositionen: (number | null)[] = [null, null, null];
  for (const sp of spieler.positionen) {
    if (sp.prioritaet >= 1 && sp.prioritaet <= 3) {
      initialPositionen[sp.prioritaet - 1] = sp.position.id;
    }
  }
  const [positionen, setPositionen] = useState<(number | null)[]>(initialPositionen);

  // Prüfen ob die eingetragene Nummer bereits von einem anderen Spieler vergeben ist
  const nummerBereitsVergeben =
    rueckennummer !== "" && vergebeneNummern.includes(parseInt(rueckennummer, 10));

  function absenden(formData: FormData) {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await spielerBearbeiten(teamId, spieler.id, formData);
      if (ergebnis?.fehler) { setFehler(ergebnis.fehler); return; }
      await positionenSetzen(teamId, spieler.id, positionen);
      onAbbrechen();
    });
  }

  const geburtsdatumFormatiert = new Date(spieler.geburtsdatum).toISOString().split("T")[0];

  return (
    // col-span-full damit das Formular über alle Spalten geht
    <div className="col-span-full px-4 py-4 bg-[#88BF72]/5 border-b border-[#88BF72]/20">
      <form action={absenden} className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <Eingabefeld label="Vorname" name="vorname" defaultValue={spieler.vorname} required breite="w-44" />
          <Eingabefeld label="Nachname" name="nachname" defaultValue={spieler.nachname} required breite="w-44" />
          <Eingabefeld label="Geburtsdatum" name="geburtsdatum" type="date" defaultValue={geburtsdatumFormatiert} required breite="w-44" />

          {/* Rückennummer – controlled für inline Warnung */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Rückennummer</label>
            <input
              name="rueckennummer"
              type="number"
              placeholder="optional"
              value={rueckennummer}
              onChange={(e) => setRueckennummer(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-36 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
            />
            {/* Inline-Warnung wenn Nummer eines anderen Spielers */}
            {nummerBereitsVergeben && (
              <p className="text-xs text-amber-600 mt-0.5">
                ⚠ Nr. {rueckennummer} bereits vergeben
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Starker Fuß</label>
            <select
              name="starkerFuss"
              defaultValue={spieler.starkerFuss ?? ""}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-40 focus:outline-none focus:ring-2 focus:ring-[#88BF72] bg-white"
            >
              <option value="">–</option>
              <option value="RECHTS">Rechts</option>
              <option value="LINKS">Links</option>
              <option value="BEIDFUESSIG">Beidfüßig</option>
            </select>
          </div>
        </div>

        <PositionenAuswahl
          allePositionen={allePositionen}
          value={positionen}
          onChange={setPositionen}
        />

        <div className="flex gap-2">
          <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
            {isPending ? "Speichern..." : "Speichern"}
          </Button>
          <Button type="button" variant="outline" onClick={onAbbrechen} disabled={isPending}>Abbrechen</Button>
        </div>
      </form>
      {fehler && <p className="mt-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>}
    </div>
  );
}

// Spieler der vollständigen Liste (inkl. Team-Zugehörigkeiten)
type VerfuegbarerSpieler = {
  id: number;
  vorname: string;
  nachname: string;
  geburtsdatum: Date;
  teams: {
    team: {
      bezeichnung: string;
      saison: { bezeichnung: string };
    };
  }[];
};

// =============================================================
// Formular: Bestehenden Spieler suchen und zuordnen
// =============================================================
function SpielerZuordnenFormular({ teamId, onAbbrechen }: { teamId: number; onAbbrechen: () => void }) {
  const [suchbegriff, setSuchbegriff] = useState("");
  const [alleSpieler, setAlleSpieler] = useState<VerfuegbarerSpieler[]>([]);
  const [ladeZustand, setLadeZustand] = useState<"laden" | "bereit" | "fehler">("laden");
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  // Alle verfügbaren Spieler einmalig beim Öffnen laden
  useEffect(() => {
    startTransition(async () => {
      try {
        const spieler = await verfuegbareSpielerLaden(teamId);
        setAlleSpieler(spieler as VerfuegbarerSpieler[]);
        setLadeZustand("bereit");
      } catch {
        setLadeZustand("fehler");
      }
    });
  }, [teamId]);

  // Client-seitiger Filter nach Name (Vor- oder Nachname)
  const gefilterteSpieler = alleSpieler.filter((s) => {
    if (!suchbegriff.trim()) return true;
    const term = suchbegriff.toLowerCase();
    return (
      s.vorname.toLowerCase().includes(term) ||
      s.nachname.toLowerCase().includes(term)
    );
  });

  function zuordnen(spielerId: number) {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await spielerZuordnen(teamId, spielerId);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else onAbbrechen();
    });
  }

  return (
    <div className="bg-white rounded-xl border-2 border-gray-300 p-5">
      {/* Titel + Anzahl */}
      <div className="flex items-baseline gap-3 mb-4">
        <h3 className="font-semibold text-[#2D3A3B] text-lg tracking-wide uppercase">
          Bestehenden Spieler zuordnen
        </h3>
        {ladeZustand === "bereit" && (
          <span className="text-xs text-gray-400">
            {alleSpieler.length} {alleSpieler.length === 1 ? "Spieler" : "Spieler"} verfügbar
          </span>
        )}
      </div>

      {/* Suchfeld */}
      <div className="relative mb-4">
        <input
          type="text"
          placeholder="Nach Vor- oder Nachname filtern..."
          value={suchbegriff}
          onChange={(e) => setSuchbegriff(e.target.value)}
          disabled={ladeZustand !== "bereit"}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#88BF72] disabled:bg-gray-50 disabled:text-gray-400"
          autoFocus
        />
        {/* Trefferzahl wenn gefiltert */}
        {suchbegriff && ladeZustand === "bereit" && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
            {gefilterteSpieler.length} Treffer
          </span>
        )}
      </div>

      {/* Ladezustand */}
      {ladeZustand === "laden" && (
        <p className="text-sm text-gray-400 py-4 text-center">Spieler werden geladen...</p>
      )}

      {/* Fehler beim Laden */}
      {ladeZustand === "fehler" && (
        <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
          Spieler konnten nicht geladen werden.
        </p>
      )}

      {/* Spielerliste – scrollbar wenn lang */}
      {ladeZustand === "bereit" && (
        <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
          {gefilterteSpieler.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">
              {suchbegriff ? "Kein Spieler gefunden." : "Alle Spieler sind bereits in diesem Team."}
            </p>
          ) : (
            gefilterteSpieler.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-gray-50 border border-gray-100"
              >
                <div>
                  {/* Name */}
                  <span className="text-sm font-medium text-[#2D3A3B]">
                    {s.nachname}, {s.vorname}
                  </span>
                  {/* Geburtsdatum */}
                  <span className="ml-2 text-xs text-gray-400">
                    *{new Date(s.geburtsdatum).toLocaleDateString("de-DE")}
                  </span>
                  {/* Aktuelle Teams als Badges */}
                  {s.teams.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {s.teams.map((ts, i) => (
                        <span key={i} className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                          {ts.team.bezeichnung} · {ts.team.saison.bezeichnung}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <Button
                  size="sm"
                  onClick={() => zuordnen(s.id)}
                  disabled={isPending}
                  className="bg-[#88BF72] hover:bg-[#76aa61] text-white h-7 text-xs ml-3 shrink-0"
                >
                  Zuordnen
                </Button>
              </div>
            ))
          )}
        </div>
      )}

      {fehler && (
        <p className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>
      )}

      <div className="mt-4">
        <Button variant="outline" onClick={onAbbrechen}>Abbrechen</Button>
      </div>
    </div>
  );
}

// =============================================================
// Hilfkomponente: Einheitliches Eingabefeld
// =============================================================
function Eingabefeld({ label, name, type = "text", placeholder, defaultValue, required, breite }: {
  label: string; name: string; type?: string; placeholder?: string;
  defaultValue?: string; required?: boolean; breite: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</label>
      <input
        name={name} type={type} placeholder={placeholder} defaultValue={defaultValue} required={required}
        className={`border border-gray-300 rounded-lg px-3 py-2 text-sm ${breite} focus:outline-none focus:ring-2 focus:ring-[#88BF72]`}
      />
    </div>
  );
}
