// =============================================================
// components/teams/TrainingsListe.tsx – Übersicht aller Trainingseinheiten
// =============================================================
// Client Component: Sidebar (Trainingswochen) + Filter + Einheitenkarten.

"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { BestaetigenDialog } from "@/components/ui/bestaetigen-dialog";
import { trainingseinheitAnlegen, trainingseinheitLoeschen } from "@/app/(protected)/teams/[teamId]/training/actions";

// =============================================================
// Typen
// =============================================================

type Schwerpunkt = {
  id: number;
  bezeichnung: string;
  farbe: string | null;
  teamId: number | null;
};

type Technik = {
  id: number;
  bezeichnung: string;
  farbe: string | null;
  teamId: number | null;
};

type Einheit = {
  id: number;
  datum: Date;
  uhrzeit: Date;
  dauerMinuten: number;
  ort: string;
  notizen: string | null;
  istKleinspielformen: boolean;
  _count: { anwesenheiten: number; gaeste: number };
  schwerpunkte: { schwerpunkt: Schwerpunkt }[];
  techniken: { technik: Technik }[];
};

type Trainingswoche = {
  wocheNr: number;
  montag: Date;
  sonntag: Date;
  kw: number;
  einheiten: Einheit[];
};

type Props = {
  teamId: number;
  einheiten: Einheit[];
  spielerAnzahl: number;
  // inaktivAb pro Spieler – damit der Nenner pro Einheit korrekt berechnet werden kann
  inaktivInfo: { spielerId: number; inaktivAb: Date }[];
  kannSchreiben: boolean;
};

// =============================================================
// Hilfsfunktionen: Datum & Wochen
// =============================================================

const PHASEN_REIHENFOLGE = ["Eigener Ballbesitz", "Ballbesitz Gegner", "Umschalten Offensiv", "Umschalten Defensiv", "Standardsituation"];

function formatUhrzeit(date: Date): string {
  return new Date(date).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

function formatDatum(date: Date): string {
  return new Date(date).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatWochentag(date: Date): string {
  return new Date(date).toLocaleDateString("de-DE", { weekday: "long" });
}

function formatKurzdatum(date: Date): string {
  return new Date(date).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
}

// Datum als YYYY-MM-DD für Vergleiche normalisieren (UTC, für Filter-Inputs)
function datumNorm(date: Date): string {
  return new Date(date).toISOString().split("T")[0];
}

// Lokales Datum als YYYY-MM-DD – timezone-sicher für Wochengruppierung
function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const t = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${t}`;
}

// Montag der Woche eines Datums ermitteln (Mon = Wochenbeginn)
function getMontag(datum: Date): Date {
  const d = new Date(datum);
  d.setHours(0, 0, 0, 0);
  const tag = d.getDay(); // 0=So, 1=Mo, ..., 6=Sa
  const diff = tag === 0 ? -6 : 1 - tag;
  d.setDate(d.getDate() + diff);
  return d;
}

// ISO-Kalenderwochennummer berechnen
function getKW(datum: Date): number {
  const d = new Date(Date.UTC(datum.getFullYear(), datum.getMonth(), datum.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

// Aus einer Einheitenliste Trainingswochen ableiten und nummerieren.
// Woche 1 = älteste Woche; Ausgabe absteigend (neueste zuerst).
function buildTrainingswochen(einheiten: Einheit[]): Trainingswoche[] {
  if (einheiten.length === 0) return [];

  // Chronologisch aufsteigend sortieren
  const sorted = [...einheiten].sort(
    (a, b) => new Date(a.datum).getTime() - new Date(b.datum).getTime()
  );

  // Nach Montag der Woche gruppieren – lokales Datum verwenden (kein UTC-Versatz)
  const gruppenMap = new Map<string, Einheit[]>();
  for (const e of sorted) {
    const key = localDateKey(getMontag(e.datum));
    if (!gruppenMap.has(key)) gruppenMap.set(key, []);
    gruppenMap.get(key)!.push(e);
  }

  // Aufsteigende Schlüsselliste für stabile Nummernvergabe (Woche 1 = älteste)
  const sortedKeysAsc = Array.from(gruppenMap.keys()).sort();
  const total = sortedKeysAsc.length;

  // Absteigend ausgeben: neueste Woche zuerst
  return [...sortedKeysAsc].reverse().map((key, index) => {
    const montag = new Date(key + "T00:00:00");
    const sonntag = new Date(montag);
    sonntag.setDate(montag.getDate() + 6);
    // Einheiten innerhalb der Woche ebenfalls neueste zuerst
    const einheitenDerWoche = [...gruppenMap.get(key)!].reverse();
    return {
      wocheNr: total - index, // Woche 1 = älteste, Woche N = neueste
      montag,
      sonntag,
      kw: getKW(montag),
      einheiten: einheitenDerWoche,
    };
  });
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function TrainingsListe({ teamId, einheiten, spielerAnzahl, inaktivInfo, kannSchreiben }: Props) {
  const [zeigeFormular, setZeigeFormular] = useState(false);

  // Filterzustand
  const [filterPhasen, setFilterPhasen]                     = useState<Set<number>>(new Set());
  const [filterKleinspielformen, setFilterKleinspielformen] = useState(false);
  const [filterTaktisch, setFilterTaktisch]                 = useState<Set<number>>(new Set());
  const [filterTechnisch, setFilterTechnisch]               = useState<Set<number>>(new Set());
  const [filterVon, setFilterVon]                           = useState("");
  const [filterBis, setFilterBis]                           = useState("");

  // Stabile Einheitennummern aus ALLEN Einheiten (aufsteigend nach Datum, älteste = #1)
  const einheitNrMap = new Map(
    [...einheiten]
      .sort((a, b) => new Date(a.datum).getTime() - new Date(b.datum).getTime())
      .map((e, i) => [e.id, i + 1])
  );

  // Alle eindeutigen Filteroptionen aus allen Einheiten ableiten
  const allePhasen = Array.from(
    new Map(einheiten.flatMap(e =>
      e.schwerpunkte
        .filter(({ schwerpunkt: s }) => s.teamId === null)
        .map(({ schwerpunkt: s }) => [s.id, s])
    )).values()
  ).sort((a, b) => {
    const ia = PHASEN_REIHENFOLGE.indexOf(a.bezeichnung);
    const ib = PHASEN_REIHENFOLGE.indexOf(b.bezeichnung);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const alleTaktisch = Array.from(
    new Map(einheiten.flatMap(e =>
      e.schwerpunkte
        .filter(({ schwerpunkt: s }) => s.teamId !== null)
        .map(({ schwerpunkt: s }) => [s.id, s])
    )).values()
  ).sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung, "de"));

  const alleTechnisch = Array.from(
    new Map(einheiten.flatMap(e =>
      e.techniken.map(({ technik: t }) => [t.id, t])
    )).values()
  ).sort((a, b) => a.bezeichnung.localeCompare(b.bezeichnung, "de"));

  // Gefilterte Einheiten
  const gefilterteEinheiten = einheiten.filter((e) => {
    if (filterVon && datumNorm(e.datum) < filterVon) return false;
    if (filterBis && datumNorm(e.datum) > filterBis) return false;
    // Spielphasen + Kleinspielformen: ODER-verknüpft
    if (filterKleinspielformen || filterPhasen.size > 0) {
      const phasenIds = new Set(e.schwerpunkte.filter(({ schwerpunkt: s }) => s.teamId === null).map(({ schwerpunkt: s }) => s.id));
      const passiert =
        (filterKleinspielformen && e.istKleinspielformen) ||
        (filterPhasen.size > 0 && [...filterPhasen].some((id) => phasenIds.has(id)));
      if (!passiert) return false;
    }
    if (filterTaktisch.size > 0) {
      const taktischIds = new Set(e.schwerpunkte.filter(({ schwerpunkt: s }) => s.teamId !== null).map(({ schwerpunkt: s }) => s.id));
      if (![...filterTaktisch].some((id) => taktischIds.has(id))) return false;
    }
    if (filterTechnisch.size > 0) {
      const technischIds = new Set(e.techniken.map(({ technik: t }) => t.id));
      if (![...filterTechnisch].some((id) => technischIds.has(id))) return false;
    }
    return true;
  });

  // Wochennummern aus ALLEN Einheiten ableiten (stabil auch bei aktiven Filtern)
  const alleWochen = buildTrainingswochen(einheiten);
  const montagZuNr = new Map(alleWochen.map(w => [localDateKey(w.montag), w.wocheNr]));

  // Gefilterte Einheiten nach Woche gruppieren (stabile Nummern)
  const gefilterteWochen = buildTrainingswochen(gefilterteEinheiten).map(w => ({
    ...w,
    wocheNr: montagZuNr.get(localDateKey(w.montag)) ?? w.wocheNr,
  }));

  const hatAktiveFilter =
    filterPhasen.size > 0 || filterKleinspielformen ||
    filterTaktisch.size > 0 || filterTechnisch.size > 0 ||
    filterVon !== "" || filterBis !== "";

  function alleFilterZuruecksetzen() {
    setFilterPhasen(new Set());
    setFilterKleinspielformen(false);
    setFilterTaktisch(new Set());
    setFilterTechnisch(new Set());
    setFilterVon("");
    setFilterBis("");
  }

  return (
    <div className="space-y-4">

      {/* Aktionsleiste */}
      {kannSchreiben && (
        <div className="flex gap-3">
          <Button onClick={() => setZeigeFormular(!zeigeFormular)} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
            {zeigeFormular ? "Abbrechen" : "+ Neue Einheit"}
          </Button>
        </div>
      )}

      {/* Formular: Neue Trainingseinheit */}
      {zeigeFormular && (
        <NeueEinheitFormular teamId={teamId} onErfolg={() => setZeigeFormular(false)} />
      )}

      {/* Filterleiste */}
      {einheiten.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">

          {/* Zeile 1: Spielphasen + Kleinspielformen */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider shrink-0 mr-1">Phase:</span>
            {allePhasen.map((p) => {
              const aktiv = filterPhasen.has(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => setFilterPhasen(prev => { const n = new Set(prev); aktiv ? n.delete(p.id) : n.add(p.id); return n; })}
                  style={aktiv && p.farbe
                    ? { backgroundColor: p.farbe, borderColor: p.farbe, color: "white" }
                    : p.farbe ? { borderColor: p.farbe, color: p.farbe } : undefined
                  }
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${aktiv ? "" : "bg-white hover:opacity-80"}`}
                >
                  {p.bezeichnung}
                </button>
              );
            })}
            <button
              onClick={() => setFilterKleinspielformen(v => !v)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                filterKleinspielformen
                  ? "bg-[#88BF72] border-[#88BF72] text-white"
                  : "border-gray-300 text-gray-500 hover:border-[#88BF72] hover:text-[#88BF72]"
              }`}
            >
              Kleinspielformen
            </button>
          </div>

          {/* Zeile 2: Datum + Schwerpunkt-Dropdowns */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Von:</span>
              <input type="date" value={filterVon} onChange={e => setFilterVon(e.target.value)}
                className="border border-gray-300 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Bis:</span>
              <input type="date" value={filterBis} onChange={e => setFilterBis(e.target.value)}
                className="border border-gray-300 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            {alleTaktisch.length > 0 && (
              <CheckboxDropdown
                label="Taktische Schwerpunkte"
                optionen={alleTaktisch}
                ausgewaehlt={filterTaktisch}
                onToggle={id => setFilterTaktisch(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; })}
              />
            )}
            {alleTechnisch.length > 0 && (
              <CheckboxDropdown
                label="Technische Schwerpunkte"
                optionen={alleTechnisch}
                ausgewaehlt={filterTechnisch}
                onToggle={id => setFilterTechnisch(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; })}
              />
            )}
            {hatAktiveFilter && (
              <button onClick={alleFilterZuruecksetzen} className="text-xs text-gray-400 hover:text-red-500 transition-colors">
                × Filter zurücksetzen
              </button>
            )}
          </div>
        </div>
      )}

      {/* Leerzustand */}
      {einheiten.length === 0 && !zeigeFormular && (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Noch keine Trainingseinheiten erfasst.
        </div>
      )}

      {/* Trefferanzahl bei aktiven Filtern */}
      {hatAktiveFilter && gefilterteEinheiten.length > 0 && (
        <p className="text-xs text-gray-400">
          {gefilterteEinheiten.length} von {einheiten.length} Einheiten
        </p>
      )}

      {/* Keine Treffer durch Filter */}
      {einheiten.length > 0 && gefilterteEinheiten.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Keine Trainingseinheiten für die gewählten Filter gefunden.
        </div>
      )}

      {/* Einheiten nach Trainingswochen gruppiert */}
      {gefilterteWochen.length > 0 && (
        <div className="space-y-6">
          {gefilterteWochen.map(w => (
            <div
              key={w.wocheNr}
              id={`woche-${w.wocheNr}`}
              data-woche={w.wocheNr}
              className="scroll-mt-4"
            >
              {/* Wochenheader */}
              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-baseline gap-2 shrink-0">
                  <span className="text-sm font-bold text-[#2D3A3B]">Trainingswoche {w.wocheNr}</span>
                  <span className="text-xs text-gray-400">KW {w.kw} ({formatKurzdatum(w.montag)} – {formatKurzdatum(w.sonntag)})</span>
                </div>
                <div className="flex-1 h-px bg-gray-200" />
              </div>

              {/* Einheitenkarten der Woche */}
              <div className="space-y-2">
                {w.einheiten.map(einheit => (
                  <EinheitKarte
                    key={einheit.id}
                    einheit={einheit}
                    einheitNr={einheitNrMap.get(einheit.id) ?? 0}
                    teamId={teamId}
                    spielerAnzahl={spielerAnzahl}
                    inaktivInfo={inaktivInfo}
                    kannSchreiben={kannSchreiben}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Dropdown mit Checkboxen für Schwerpunkt-Filter
// =============================================================
function CheckboxDropdown({ label, optionen, ausgewaehlt, onToggle }: {
  label: string;
  optionen: { id: number; bezeichnung: string }[];
  ausgewaehlt: Set<number>;
  onToggle: (id: number) => void;
}) {
  const [offen, setOffen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOffen(false);
    }
    if (offen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [offen]);

  const anzahlAktiv = ausgewaehlt.size;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOffen(v => !v)}
        className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
          anzahlAktiv > 0
            ? "border-[#88BF72] text-[#88BF72] bg-[#88BF72]/5"
            : "border-gray-300 text-gray-500 hover:border-[#88BF72] hover:text-[#88BF72]"
        }`}
      >
        {label}
        {anzahlAktiv > 0 && (
          <span className="bg-[#88BF72] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
            {anzahlAktiv}
          </span>
        )}
        <span className="text-gray-400">{offen ? "▲" : "▼"}</span>
      </button>
      {offen && (
        <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[14rem] py-1 max-h-56 overflow-y-auto">
          {optionen.map(o => (
            <label key={o.id} className="flex items-center gap-2.5 px-4 py-2 hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={ausgewaehlt.has(o.id)}
                onChange={() => onToggle(o.id)}
                className="accent-[#88BF72] w-3.5 h-3.5"
              />
              <span className="text-sm text-gray-700">{o.bezeichnung}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Formular: Neue Trainingseinheit anlegen
// =============================================================
function NeueEinheitFormular({ teamId, onErfolg }: { teamId: number; onErfolg: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  function absenden(formData: FormData) {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await trainingseinheitAnlegen(teamId, formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else onErfolg();
    });
  }

  return (
    <div className="bg-white rounded-xl border-2 border-[#88BF72] p-5">
      <h3 className="font-semibold text-[#2D3A3B] mb-4 text-lg tracking-wide uppercase">Neue Trainingseinheit</h3>
      <form action={absenden} className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Datum</label>
            <input name="datum" type="date" required
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-44 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Uhrzeit</label>
            <input name="uhrzeit" type="time" required defaultValue="17:00"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-36 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Dauer (Min.)</label>
            <input name="dauerMinuten" type="number" required defaultValue="90" min="1"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-32 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Ort</label>
            <input name="ort" type="text" required placeholder="Ort eingeben..."
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-56 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Notizen (optional)</label>
          <textarea name="notizen" rows={2} placeholder="Freier Text..."
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#88BF72] resize-none" />
        </div>
        <div className="flex gap-2 pt-1">
          <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
            {isPending ? "Speichern..." : "Einheit anlegen"}
          </Button>
          <Button type="button" variant="outline" onClick={onErfolg} disabled={isPending}>Abbrechen</Button>
        </div>
      </form>
      {fehler && <p className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>}
    </div>
  );
}

// =============================================================
// Karte für eine einzelne Trainingseinheit
// =============================================================
function EinheitKarte({ einheit, einheitNr, teamId, spielerAnzahl, inaktivInfo, kannSchreiben }: {
  einheit: Einheit;
  einheitNr: number;
  teamId: number;
  spielerAnzahl: number;
  inaktivInfo: { spielerId: number; inaktivAb: Date }[];
  kannSchreiben: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function loeschen() {
    startTransition(async () => { await trainingseinheitLoeschen(einheit.id, teamId); });
  }

  // Spieler die am Trainingstag bereits inaktiv waren, aus dem Nenner entfernen
  const inaktiveAmTag = inaktivInfo.filter(
    i => new Date(i.inaktivAb) <= new Date(einheit.datum)
  ).length;
  const aktiveSpielerAnzahl = Math.max(spielerAnzahl - inaktiveAmTag, 1);

  const quote = aktiveSpielerAnzahl > 0
    ? Math.round((einheit._count.anwesenheiten / aktiveSpielerAnzahl) * 100)
    : null;

  // Chips sortieren: Phasen nach fester Reihenfolge, Taktisch + Technisch alphabetisch
  const phasen = einheit.schwerpunkte
    .filter(({ schwerpunkt: s }) => s.teamId === null)
    .sort((a, b) => {
      const ia = PHASEN_REIHENFOLGE.indexOf(a.schwerpunkt.bezeichnung);
      const ib = PHASEN_REIHENFOLGE.indexOf(b.schwerpunkt.bezeichnung);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const eigene = einheit.schwerpunkte
    .filter(({ schwerpunkt: s }) => s.teamId !== null)
    .sort((a, b) => a.schwerpunkt.bezeichnung.localeCompare(b.schwerpunkt.bezeichnung, "de"));
  const technik = [...einheit.techniken]
    .sort((a, b) => a.technik.bezeichnung.localeCompare(b.technik.bezeichnung, "de"));

  return (
    <div
      className="bg-white rounded-xl border border-gray-200 hover:border-[#88BF72]/40 hover:bg-[#88BF72]/5 transition-colors cursor-pointer"
      onClick={() => router.push(`/teams/${teamId}/training/${einheit.id}`)}
    >
      <div className="flex items-center p-4 gap-4">

        {/* Datum-Block mit Einheitennummer */}
        <div className="text-center min-w-[3.5rem]">
          <p className="text-xs font-bold text-[#88BF72] uppercase tracking-wider leading-none mb-0.5">
            #{einheitNr}
          </p>
          <p className="text-2xl font-bold text-[#2D3A3B] leading-none" style={{ fontFamily: "var(--font-oswald)" }}>
            {new Date(einheit.datum).toLocaleDateString("de-DE", { day: "2-digit" })}
          </p>
          <p className="text-xs text-gray-400 uppercase tracking-wider">
            {new Date(einheit.datum).toLocaleDateString("de-DE", { month: "short" })}
          </p>
          <p className="text-xs text-gray-300">{new Date(einheit.datum).getFullYear()}</p>
        </div>

        <div className="w-px h-12 bg-gray-100" />

        {/* Details */}
        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-400 mb-0.5">{formatWochentag(einheit.datum)}</p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-[#2D3A3B]">{formatUhrzeit(einheit.uhrzeit)} Uhr</span>
            <span className="text-xs text-gray-400">·</span>
            <span className="text-sm text-gray-500">{einheit.dauerMinuten} Min.</span>
            <span className="text-xs text-gray-400">·</span>
            <span className="text-sm text-gray-500">{einheit.ort}</span>
          </div>
          {einheit.notizen && (
            <p className="text-xs text-gray-400 mt-1 truncate">{einheit.notizen}</p>
          )}

          {/* Kleinspielformen-Badge oder Chip-Zeilen */}
          {einheit.istKleinspielformen ? (
            <div className="mt-2">
              <span className="text-xs px-2.5 py-1 rounded-full bg-[#88BF72] text-white font-medium">
                Kleinspielformen
              </span>
            </div>
          ) : (phasen.length > 0 || eigene.length > 0 || technik.length > 0) && (
            <div className="mt-2 space-y-1">
              {phasen.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-gray-500 shrink-0">
                    {phasen.length === 1 ? "Spielphase:" : "Spielphasen:"}
                  </span>
                  {phasen.map(({ schwerpunkt: s }) => (
                    <span
                      key={s.id}
                      style={s.farbe ? { backgroundColor: s.farbe, borderColor: s.farbe, color: "white" } : undefined}
                      className="text-xs px-2 py-0.5 rounded-full border border-transparent"
                    >
                      {s.bezeichnung}
                    </span>
                  ))}
                </div>
              )}
              {eigene.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-gray-500 shrink-0">
                    {eigene.length === 1 ? "Taktischer Schwerpunkt:" : "Taktische Schwerpunkte:"}
                  </span>
                  {eigene.map(({ schwerpunkt: s }) => (
                    <span key={s.id} className="text-xs px-2 py-0.5 rounded-full border bg-gray-100 text-gray-500 border-gray-200">
                      {s.bezeichnung}
                    </span>
                  ))}
                </div>
              )}
              {technik.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-gray-500 shrink-0">
                    {technik.length === 1 ? "Technischer Schwerpunkt:" : "Technische Schwerpunkte:"}
                  </span>
                  {technik.map(({ technik: t }) => (
                    <span key={t.id} className="text-xs px-2 py-0.5 rounded-full border bg-gray-100 text-gray-500 border-gray-200">
                      {t.bezeichnung}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Anwesenheits-Badge + Gäste */}
        <div className="text-right shrink-0">
          <p className="text-lg font-bold text-[#88BF72]" style={{ fontFamily: "var(--font-oswald)" }}>
            {einheit._count.anwesenheiten}
            <span className="text-sm font-normal text-gray-300">/{aktiveSpielerAnzahl}</span>
          </p>
          {quote !== null && <p className="text-xs text-gray-400">{quote} %</p>}
          {einheit._count.gaeste > 0 && (
            <p className="text-xs text-amber-600 mt-0.5">
              {einheit._count.gaeste} {einheit._count.gaeste === 1 ? "Gast" : "Gäste"}
            </p>
          )}
        </div>

        {/* Aktionen */}
        {kannSchreiben && (
          <div className="flex gap-2 shrink-0" onClick={e => e.stopPropagation()}>
            <BestaetigenDialog
              titel="Trainingseinheit löschen?"
              beschreibung={`Training vom ${formatDatum(einheit.datum)} wird unwiderruflich gelöscht.`}
              onBestaetigen={loeschen}
              isPending={isPending}
            >
              <button
                disabled={isPending}
                className="text-xs px-3 py-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 border border-gray-200 transition-colors"
              >
                {isPending ? "..." : "Löschen"}
              </button>
            </BestaetigenDialog>
          </div>
        )}
      </div>
    </div>
  );
}
