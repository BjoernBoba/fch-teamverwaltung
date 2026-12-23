// =============================================================
// components/teams/auswertung/TrainingsAuswertung.tsx
// =============================================================
// Client Component: Trainings-bezogene Auswertungs-Widgets
//   - Trainingsbeteiligung-Verlauf (Balkendiagramm per Einheit)
//   - Trainingsbeteiligung pro Spieler (sortierbare Tabelle)

"use client";

import { useState } from "react";
import Link           from "next/link";
import { useRouter }  from "next/navigation";

// =============================================================
// Typen
// =============================================================

type MiniSpieler = { id: number; vorname: string; nachname: string };

type Anwesenheit = {
  trainingseinheitId: number;
  spielerId: number;
  spieler: MiniSpieler;
};

type Gast = { id: number };

type Trainingseinheit = {
  id: number;
  datum: Date;
  anwesenheiten: Anwesenheit[];
  gaeste: Gast[];
};

type Props = {
  einheiten: Trainingseinheit[];
  teamSpielerAnzahl: number;
  // inaktivAb pro Spieler – damit der Nenner auf aktive Periode beschränkt wird
  inaktivInfo: { spielerId: number; inaktivAb: Date }[];
  teamId: number;
};

// =============================================================
// Hilfsfunktionen
// =============================================================

function formatDatum(d: Date): string {
  return new Date(d).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
}

function spielerName(s: MiniSpieler): string {
  return `${s.nachname}, ${s.vorname}`;
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function TrainingsAuswertung({ einheiten, teamSpielerAnzahl, inaktivInfo, teamId }: Props) {
  if (einheiten.length === 0) return null;

  return (
    <div className="space-y-4">
      <TrainingsBeteiligungVerlauf einheiten={einheiten} teamSpielerAnzahl={teamSpielerAnzahl} inaktivInfo={inaktivInfo} teamId={teamId} />
      <TrainingsBeteiligungSpieler einheiten={einheiten} gesamtEinheiten={einheiten.length} inaktivInfo={inaktivInfo} teamId={teamId} />
    </div>
  );
}

// =============================================================
// Widget: Trainingsbeteiligung-Verlauf (Balkendiagramm)
// =============================================================

function TrainingsBeteiligungVerlauf({ einheiten, teamSpielerAnzahl, inaktivInfo }: {
  einheiten: Trainingseinheit[];
  teamSpielerAnzahl: number;
  inaktivInfo: { spielerId: number; inaktivAb: Date }[];
  teamId: number;
}) {
  const [mitGaesten, setMitGaesten] = useState(false);

  // Werte pro Einheit berechnen – Nenner variiert je nach Anzahl inaktiver Spieler am Einheitsdatum
  const werte = einheiten.map((e, i) => {
    const anwesend = e.anwesenheiten.length + (mitGaesten ? e.gaeste.length : 0);
    // Spieler die an diesem Tag schon inaktiv waren (inaktivAb <= Trainingstag) aus Nenner entfernen
    const inaktiveAmTag = inaktivInfo.filter(
      info => new Date(info.inaktivAb) <= new Date(e.datum)
    ).length;
    const basis = Math.max(teamSpielerAnzahl - inaktiveAmTag, 1);
    return {
      id:       e.id,
      datum:    e.datum,
      anwesend,
      gesamt:   teamSpielerAnzahl - inaktiveAmTag,
      quote:    anwesend / basis,
      nummer:   i + 1,
    };
  });

  const maxAnwesend = Math.max(...werte.map(w => w.anwesend), 1);  // für Tooltip (Absolutwert)
  // Durchschnitt, Max, Min über per-Session-Quote berechnen (nicht über fixen Nenner)
  const avgQuote = Math.round(werte.reduce((s, w) => s + w.quote, 0) / werte.length * 100);
  const maxQuote = Math.round(Math.max(...werte.map(w => w.quote)) * 100);
  const minQuote = Math.round(Math.min(...werte.map(w => w.quote)) * 100);

  // Durchschnittslinie: Höhe als Prozent relativ zur Container-Höhe
  const avgHoehe = werte.reduce((s, w) => s + w.quote, 0) / werte.length * 100;

  const hatGaeste = einheiten.some(e => e.gaeste.length > 0);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Trainingsbeteiligung</h2>
          <div className="flex gap-4 mt-1">
            <span className="text-xs text-gray-400">Ø <span className="font-semibold text-[#2D3A3B]">{avgQuote} %</span></span>
            <span className="text-xs text-gray-400">Max <span className="font-semibold text-[#88BF72]">{maxQuote} %</span></span>
            <span className="text-xs text-gray-400">Min <span className="font-semibold text-red-400">{minQuote} %</span></span>
          </div>
        </div>

        {/* Gäste-Toggle */}
        {hatGaeste && (
          <button
            onClick={() => setMitGaesten(v => !v)}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
              mitGaesten
                ? "border-[#88BF72] text-[#88BF72] bg-[#88BF72]/5"
                : "border-gray-300 text-gray-500 hover:border-[#88BF72] hover:text-[#88BF72]"
            }`}
          >
            <span className={`w-3 h-3 rounded-sm border ${mitGaesten ? "bg-[#88BF72] border-[#88BF72]" : "border-gray-400"}`} />
            Gäste einschließen
          </button>
        )}
      </div>

      {/*
        Scroll-Container: min-w-0 ist entscheidend — ohne es kann ein Flex-Child
        nicht schmaler werden als sein Inhalt, was die Karte über das Layout
        hinauswachsen lässt und den Menu-Overlap-Bug verursacht.
        overflow-x-auto öffnet eine eigene Scrollzone innerhalb der Karte.
      */}
      <div className="overflow-x-auto pb-2 min-w-0">
        {/*
          Mindestbreite: Anzahl Einheiten × 2rem — unterschreitet der Container
          diese Breite, erscheint die horizontale Scrollbar.
          Darüber hinaus füllen Balken mit flex-1 den verfügbaren Platz.
        */}
        <div style={{ minWidth: `${werte.length * 2}rem` }}>

          {/* Balken-Container mit fester Höhe — relative Position für Durchschnittslinie */}
          <div className="relative flex items-end gap-0.5" style={{ height: "6rem" }}>

            {/* Durchschnittslinie — bottom in % relativ zur Bar-Container-Höhe */}
            <div
              className="absolute left-0 right-0 border-t-2 border-dashed border-gray-300 pointer-events-none z-10"
              style={{ bottom: `${avgHoehe}%` }}
              title={`Ø ${avgQuote} %`}
            />

            {/* Balken: flex-1 = füllt Platz, min-w-[2rem] = Mindestbreite für Scrollbar */}
            {werte.map(w => {
              const quoteProz = Math.round(w.quote * 100);
              const farbe     = quoteProz >= 80 ? "bg-[#88BF72]" : quoteProz >= 60 ? "bg-amber-400" : "bg-red-400";

              return (
                <div
                  key={w.id}
                  className={`flex-1 min-w-[2rem] rounded-t-sm ${farbe} transition-all`}
                  style={{ height: `${Math.max(quoteProz, 2)}%` }}
                  title={`${w.nummer}. ${formatDatum(w.datum)}: ${w.anwesend} / ${w.gesamt} Spieler (${quoteProz} %)`}
                />
              );
            })}
          </div>

          {/* Beschriftungen: gleiche flex-1 min-w-[2rem] Struktur wie Balken */}
          <div className="flex gap-0.5 mt-1.5">
            {werte.map(w => {
              const d   = new Date(w.datum);
              const tag = d.toLocaleDateString("de-DE", { weekday: "short" });
              const dat = d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });

              return (
                <div key={w.id} className="flex-1 min-w-[2rem] flex flex-col items-center">
                  <span className="text-[9px] text-gray-600 font-semibold leading-tight">{w.nummer}.</span>
                  <span className="text-[9px] text-gray-500 leading-tight">{tag}</span>
                  <span className="text-[9px] text-gray-500 leading-tight">{dat}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legende */}
      <div className="flex items-center gap-4 mt-1 pt-2 border-t border-gray-100">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-[#88BF72]" />
          <span className="text-[10px] text-gray-400">≥ 80 %</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-amber-400" />
          <span className="text-[10px] text-gray-400">60–79 %</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-sm bg-red-400" />
          <span className="text-[10px] text-gray-400">&lt; 60 %</span>
        </div>
        <div className="flex items-center gap-1.5 ml-2">
          <div className="w-5 border-t-2 border-dashed border-gray-300" />
          <span className="text-[10px] text-gray-400">Ø</span>
        </div>
      </div>
    </div>
  );
}

// =============================================================
// Widget: Trainingsbeteiligung pro Spieler
// =============================================================

type SortSpalteTraining = "name" | "anwesend" | "quote";

function TrainingsBeteiligungSpieler({ einheiten, gesamtEinheiten, inaktivInfo, teamId }: {
  einheiten: Trainingseinheit[];
  gesamtEinheiten: number;
  // inaktivAb pro Spieler – Trainingseinheiten nach dem Austrittsdatum werden aus dem Nenner entfernt
  inaktivInfo: { spielerId: number; inaktivAb: Date }[];
  teamId: number;
}) {
  const [sortSpalte, setSortSpalte] = useState<SortSpalteTraining>("quote");
  const [sortAsc, setSortAsc]       = useState(false);
  const router                      = useRouter();

  // Map: spielerId → inaktivAb (für effizienten Zugriff)
  const inaktivAbMap = new Map(inaktivInfo.map(i => [i.spielerId, new Date(i.inaktivAb)]));

  const heute = new Date();
  heute.setHours(0, 0, 0, 0);

  // Alle Spieler aus Anwesenheitslisten sammeln
  const spielerMap = new Map<number, MiniSpieler>();
  for (const e of einheiten) {
    for (const a of e.anwesenheiten) spielerMap.set(a.spieler.id, a.spieler);
  }

  type BeteiligungRow = {
    spieler: MiniSpieler;
    anwesend: number;
    gesamt: number;
    quote: number;
    istEhemaliger: boolean; // war im Team, aber inaktiv gesetzt
  };

  const rows: BeteiligungRow[] = [];

  for (const [id, spieler] of spielerMap) {
    const inaktivAb = inaktivAbMap.get(id) ?? null;
    const istEhemaliger = !!inaktivAb && inaktivAb <= heute;

    // Einheiten auf aktive Periode beschränken (nur Einheiten vor inaktivAb zählen im Nenner)
    const relevanteEinheiten = inaktivAb
      ? einheiten.filter(e => new Date(e.datum) < inaktivAb)
      : einheiten;

    const anwesend = relevanteEinheiten.filter(e => e.anwesenheiten.some(a => a.spielerId === id)).length;
    const gesamt   = relevanteEinheiten.length;

    rows.push({
      spieler,
      anwesend,
      gesamt,
      quote: gesamt > 0 ? Math.round((anwesend / gesamt) * 100) : 0,
      istEhemaliger,
    });
  }

  // Sortierung
  rows.sort((a, b) => {
    let diff = 0;
    switch (sortSpalte) {
      case "name":     diff = spielerName(a.spieler).localeCompare(spielerName(b.spieler), "de"); break;
      case "anwesend": diff = a.anwesend - b.anwesend; break;
      case "quote":    diff = a.quote - b.quote; break;
    }
    return sortAsc ? diff : -diff;
  });

  function handleSort(spalte: SortSpalteTraining) {
    if (sortSpalte === spalte) setSortAsc(v => !v);
    else { setSortSpalte(spalte); setSortAsc(false); }
  }

  function SortHeader({ spalte, label }: { spalte: SortSpalteTraining; label: string }) {
    const aktiv = sortSpalte === spalte;
    // Spieler-Spalte linksbündig, Rest zentriert
    const ausrichtung = spalte === "name" ? "text-left" : "text-center";
    return (
      <th className={`${ausrichtung} py-2 px-3 font-semibold cursor-pointer select-none hover:text-[#2D3A3B] transition-colors ${aktiv ? "text-[#2D3A3B]" : ""}`}
        onClick={() => handleSort(spalte)}>
        {label} {aktiv ? (sortAsc ? "↑" : "↓") : ""}
      </th>
    );
  }

  if (rows.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
        Trainingsbeteiligung pro Spieler
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] text-gray-400 uppercase tracking-wider border-b border-gray-100">
              <SortHeader spalte="name"     label="Spieler" />
              <SortHeader spalte="anwesend" label="Anwesend" />
              <SortHeader spalte="quote"    label="Quote" />
              <th className="py-2 px-3 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const quoteFarbe = row.quote >= 80 ? "text-[#88BF72]" : row.quote >= 60 ? "text-amber-500" : "text-red-500";
              const balkenFarbe = row.quote >= 80 ? "bg-[#88BF72]" : row.quote >= 60 ? "bg-amber-400" : "bg-red-400";

              return (
                <tr
                  key={row.spieler.id}
                  className={`border-b border-gray-50 hover:bg-[rgba(136,191,114,0.15)] transition-colors cursor-pointer group${row.istEhemaliger ? " opacity-50" : ""}`}
                  onClick={() => router.push(`/teams/${teamId}/spieler/${row.spieler.id}`)}
                >
                  {/* Name als Link — stopPropagation verhindert doppelte Navigation */}
                  <td className="py-2.5 px-3 text-left font-medium text-[#2D3A3B]">
                    <Link
                      href={`/teams/${teamId}/spieler/${row.spieler.id}`}
                      className="group-hover:text-[#76aa61] transition-colors"
                      onClick={e => e.stopPropagation()}
                    >
                      {spielerName(row.spieler)}
                    </Link>
                    {row.istEhemaliger && <span className="ml-1.5 text-[10px] text-gray-400 italic">ehem.</span>}
                  </td>
                  <td className="text-center py-2.5 px-3 text-gray-600">
                    {row.anwesend} / {row.gesamt}
                  </td>
                  <td className={`text-center py-2.5 px-3 font-bold ${quoteFarbe}`}>
                    {row.quote} %
                  </td>
                  {/* Balken */}
                  <td className="py-2.5 px-3 w-24">
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${balkenFarbe}`}
                        style={{ width: `${row.quote}%` }}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
