// =============================================================
// components/teams/auswertung/SpielerAuswertung.tsx
// =============================================================
// Client Component: Spieler-bezogene Auswertungs-Widgets
//   - Topscorer (sortierbar, Spieltyp-Checkbox-Filter)
//   - Spieler-Einsatzstatistik (sortierbar, Spieltyp-Checkbox-Filter)
//   - Platzverweis-Übersicht

"use client";

import { useState } from "react";
import Link       from "next/link";
import { useRouter } from "next/navigation";

// =============================================================
// Typen
// =============================================================

type MiniSpieler = { id: number; vorname: string; nachname: string };

type Tor = {
  id: number;
  spielerId: number | null;
  vorlagenSpielerId: number | null;
  minute: number | null;
  istEigentor: boolean;
  spieler: MiniSpieler | null;
  vorlagenSpieler: MiniSpieler | null;
};

type Platzverweis = {
  id: number;
  spielerId: number;
  minute: number | null;
  typ: "ROT" | "ROTGELB" | "ZEITSTRAFE";
  spieler: MiniSpieler;
};

type Teilnahme = {
  id: number;
  spielerId: number;
  einsatzStatus: "STARTELF" | "BANK" | null;
  einsatzMinuten: number | null;
  spieler: MiniSpieler;
};

type Spiel = {
  id: number;
  spielTyp: "MEISTERSCHAFT" | "POKAL" | "FREUNDSCHAFT" | "SONSTIGES";
  toreHeim: number | null;
  toreGast: number | null;
  istHeimspiel: boolean;
  tore: Tor[];
  teilnahmen: Teilnahme[];
  platzverweise: Platzverweis[];
};

type TeamSpielerEintrag = {
  spieler: MiniSpieler;
};

type Props = {
  spiele: Spiel[];
  teamSpieler: TeamSpielerEintrag[];
  gastIds: number[];
  inaktivIds: number[]; // Spieler-IDs die als inaktiv markiert sind (inaktivAb <= heute)
  teamId: number;
};

// =============================================================
// Hilfsfunktionen
// =============================================================

const SPIEL_TYP_LABEL: Record<string, string> = {
  MEISTERSCHAFT: "Meisterschaft",
  POKAL:         "Pokal",
  FREUNDSCHAFT:  "Freundschaftsspiel",
  SONSTIGES:     "Sonstiges",
};

function spielerName(s: MiniSpieler): string {
  return `${s.nachname}, ${s.vorname}`;
}

function aktiveSpielerIds(teamSpieler: TeamSpielerEintrag[]): Set<number> {
  return new Set(teamSpieler.map(ts => ts.spieler.id));
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function SpielerAuswertung({ spiele, teamSpieler, gastIds, inaktivIds, teamId }: Props) {
  const aktiveIds    = aktiveSpielerIds(teamSpieler);
  const gastIdsSet   = new Set(gastIds);
  const inaktivIdsSet = new Set(inaktivIds);

  return (
    <div className="space-y-4">
      <Topscorer spiele={spiele} aktiveIds={aktiveIds} gastIds={gastIdsSet} inaktivIds={inaktivIdsSet} teamId={teamId} />
      <SpielerEinsatz spiele={spiele} teamSpieler={teamSpieler} aktiveIds={aktiveIds} gastIds={gastIdsSet} inaktivIds={inaktivIdsSet} teamId={teamId} />
      <PlatzverweisUebersicht spiele={spiele} aktiveIds={aktiveIds} gastIds={gastIdsSet} inaktivIds={inaktivIdsSet} teamId={teamId} />
    </div>
  );
}

// =============================================================
// Widget: Topscorer
// =============================================================

type SortSpalteScorer = "scorer" | "tore" | "vorlagen" | "minProTor" | "minProScorer";

function Topscorer({ spiele, aktiveIds, gastIds, inaktivIds, teamId }: { spiele: Spiel[]; aktiveIds: Set<number>; gastIds: Set<number>; inaktivIds: Set<number>; teamId: number }) {
  const router = useRouter();
  const [sortSpalte, setSortSpalte] = useState<SortSpalteScorer>("scorer");
  const [sortAsc, setSortAsc]       = useState(false);
  // Standard: nur Meisterschaft ausgewählt
  const [aktivTypen, setAktivTypen] = useState<Set<string>>(new Set(["MEISTERSCHAFT"]));

  // Spiele nach ausgewählten Typen filtern
  const gefilterteSpiele = spiele.filter(s => aktivTypen.has(s.spielTyp));

  // Spieler aus allen Tordaten sammeln (auch ehemalige)
  const spielerMap = new Map<number, MiniSpieler>();
  for (const spiel of gefilterteSpiele) {
    for (const tor of spiel.tore) {
      if (tor.spieler)         spielerMap.set(tor.spieler.id, tor.spieler);
      if (tor.vorlagenSpieler) spielerMap.set(tor.vorlagenSpieler.id, tor.vorlagenSpieler);
    }
  }

  type SpielerStats = {
    spieler: MiniSpieler;
    tore: number;
    vorlagen: number;
    scorer: number;
    minuten: number;
    minProTor: number | null;
    minProScorer: number | null;
    istAktiv: boolean;
    istGast: boolean;
    istEhemaliger: boolean;
  };

  const stats: SpielerStats[] = [];

  for (const [id, spieler] of spielerMap) {
    let tore = 0, vorlagen = 0, minuten = 0;

    for (const spiel of gefilterteSpiele) {
      for (const tor of spiel.tore) {
        if (!tor.istEigentor && tor.spielerId === id) tore++;
        if (tor.vorlagenSpielerId === id) vorlagen++;
      }
      const teilnahme = spiel.teilnahmen.find(t => t.spielerId === id);
      if (teilnahme?.einsatzMinuten) minuten += teilnahme.einsatzMinuten;
    }

    const scorer = tore + vorlagen;
    if (scorer === 0) continue;

    stats.push({
      spieler,
      tore,
      vorlagen,
      scorer,
      minuten,
      minProTor:    tore > 0   ? Math.round(minuten / tore)   : null,
      minProScorer: scorer > 0 ? Math.round(minuten / scorer) : null,
      istAktiv:     aktiveIds.has(id) && !inaktivIds.has(id),
      istGast:      gastIds.has(id),
      istEhemaliger: inaktivIds.has(id),
    });
  }

  // Sortierung
  stats.sort((a, b) => {
    let diff = 0;
    switch (sortSpalte) {
      case "scorer":       diff = a.scorer - b.scorer; break;
      case "tore":         diff = a.tore - b.tore; break;
      case "vorlagen":     diff = a.vorlagen - b.vorlagen; break;
      case "minProTor":    diff = (a.minProTor ?? 9999) - (b.minProTor ?? 9999); break;
      case "minProScorer": diff = (a.minProScorer ?? 9999) - (b.minProScorer ?? 9999); break;
    }
    // Für Min-Spalten ist niedriger = besser → bei absteigende Sortierung aufsteigend sortieren
    const minSpalte = sortSpalte === "minProTor" || sortSpalte === "minProScorer";
    return sortAsc
      ? (minSpalte ? -diff : diff)
      : (minSpalte ? diff : -diff);
  });

  function handleSort(spalte: SortSpalteScorer) {
    if (sortSpalte === spalte) setSortAsc(v => !v);
    else { setSortSpalte(spalte); setSortAsc(false); }
  }

  function SortHeader({ spalte, label, title }: { spalte: SortSpalteScorer; label: string; title?: string }) {
    const aktiv = sortSpalte === spalte;
    return (
      <th
        className={`text-center py-2 px-3 font-semibold cursor-pointer select-none hover:text-[#2D3A3B] transition-colors ${aktiv ? "text-[#2D3A3B]" : ""}`}
        onClick={() => handleSort(spalte)}
        title={title}
      >
        {label} {aktiv ? (sortAsc ? "↑" : "↓") : ""}
      </th>
    );
  }

  const podestFarbe = ["bg-amber-100 text-amber-700", "bg-gray-100 text-gray-500", "bg-orange-100 text-orange-600"];

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-center gap-2 justify-between mb-3">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Topscorer</h2>
        <SpielTypFilter aktiv={aktivTypen} onChange={setAktivTypen} />
      </div>

      {stats.length === 0 ? (
        <p className="text-sm text-gray-400 py-4 text-center">Keine Scorer für die gewählten Filter.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-[10px] text-gray-400 uppercase tracking-wider border-b border-gray-100">
                <th className="text-left py-2 pr-4 font-semibold w-8">#</th>
                <th className="text-left py-2 pr-4 font-semibold">Spieler</th>
                <SortHeader spalte="tore"         label="Tore" />
                <SortHeader spalte="vorlagen"     label="Vorlagen" />
                <SortHeader spalte="scorer"       label="Scorer" />
                <SortHeader spalte="minProTor"    label="Min/Tor"    title="Gespielte Minuten pro Tor (niedriger = besser)" />
                <SortHeader spalte="minProScorer" label="Min/Scorer" title="Gespielte Minuten pro Scorer-Punkt (niedriger = besser)" />
              </tr>
            </thead>
            <tbody>
              {stats.map((row, i) => (
                <tr key={row.spieler.id}
                className={`border-b border-gray-50 hover:bg-[rgba(136,191,114,0.15)] transition-colors cursor-pointer group ${row.istEhemaliger ? "opacity-50" : ""}`}
                onClick={() => router.push(`/teams/${teamId}/spieler/${row.spieler.id}`)}
              >
                  <td className="py-2.5 pr-4">
                    {i < 3 ? (
                      <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${podestFarbe[i]}`}>{i + 1}.</span>
                    ) : (
                      <span className="text-xs text-gray-400">{i + 1}.</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4">
                    <Link href={`/teams/${teamId}/spieler/${row.spieler.id}`} className="font-medium text-[#2D3A3B] group-hover:text-[#76aa61] transition-colors" onClick={e => e.stopPropagation()}>
                      {spielerName(row.spieler)}
                    </Link>
                    {row.istGast && <span className="ml-1.5 text-[10px] bg-amber-100 text-amber-700 px-1 py-0.5 rounded">Gast</span>}
                    {row.istEhemaliger && <span className="ml-1.5 text-[10px] text-gray-400 italic">ehem.</span>}
                  </td>
                  <td className="text-center py-2.5 px-3 font-semibold text-[#2D3A3B]">{row.tore}</td>
                  <td className="text-center py-2.5 px-3 text-gray-600">{row.vorlagen}</td>
                  <td className="text-center py-2.5 px-3 font-bold text-[#88BF72]">{row.scorer}</td>
                  <td className="text-center py-2.5 px-3 text-gray-500 text-xs">{row.minProTor ?? "–"}</td>
                  <td className="text-center py-2.5 px-3 text-gray-500 text-xs">{row.minProScorer ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// =============================================================
// Widget: Spieler-Einsatzstatistik
// =============================================================

type SortSpalteEinsatz = "name" | "imKader" | "starts" | "eingewechselt" | "stQuote" | "avgMinuten" | "minuten";

function SpielerEinsatz({ spiele, teamSpieler, aktiveIds, gastIds, inaktivIds, teamId }: {
  spiele: Spiel[];
  teamSpieler: TeamSpielerEintrag[];
  aktiveIds: Set<number>;
  gastIds: Set<number>;
  inaktivIds: Set<number>;
  teamId: number;
}) {
  const [sortSpalte, setSortSpalte] = useState<SortSpalteEinsatz>("minuten");
  const [sortAsc, setSortAsc]       = useState(false);
  // Standard: nur Meisterschaft ausgewählt
  const [aktivTypen, setAktivTypen] = useState<Set<string>>(new Set(["MEISTERSCHAFT"]));

  // Alle Spieler (aktiv + historisch) aus Teilnahmen ableiten
  const spielerMap = new Map<number, MiniSpieler>();
  for (const ts of teamSpieler) spielerMap.set(ts.spieler.id, ts.spieler);
  for (const spiel of spiele) {
    for (const t of spiel.teilnahmen) spielerMap.set(t.spieler.id, t.spieler);
  }

  // Spiele nach ausgewählten Typen filtern
  const gefilterteSpiele = spiele.filter(s => aktivTypen.has(s.spielTyp));
  const gespieltSpiele = gefilterteSpiele.filter(s => s.toreHeim !== null);

  type EinsatzRow = {
    spieler: MiniSpieler;
    imKader: number;
    starts: number;
    eingewechselt: number;
    minuten: number;
    avgMinuten: number | null;
    stQuote: number | null;
    istAktiv: boolean;
    istGast: boolean;
    istEhemaliger: boolean;
  };

  const rows: EinsatzRow[] = [];

  for (const [id, spieler] of spielerMap) {
    let imKader = 0, starts = 0, eingewechselt = 0, minuten = 0;

    for (const spiel of gespieltSpiele) {
      const t = spiel.teilnahmen.find(t => t.spielerId === id);
      if (!t || (t.einsatzStatus !== "STARTELF" && t.einsatzStatus !== "BANK")) continue;

      imKader++;
      if (t.einsatzStatus === "STARTELF") starts++;
      if (t.einsatzStatus === "BANK" && t.einsatzMinuten !== null && t.einsatzMinuten > 0) eingewechselt++;
      minuten += t.einsatzMinuten ?? 0;
    }

    rows.push({
      spieler,
      imKader,
      starts,
      eingewechselt,
      minuten,
      avgMinuten: imKader > 0 ? Math.round(minuten / imKader) : null,
      stQuote: imKader > 0 ? Math.round((starts / imKader) * 100) : null,
      istAktiv:      aktiveIds.has(id) && !inaktivIds.has(id),
      istGast:       gastIds.has(id),
      istEhemaliger: inaktivIds.has(id),
    });
  }

  // Sortierung
  rows.sort((a, b) => {
    let diff = 0;
    switch (sortSpalte) {
      case "name":          diff = spielerName(a.spieler).localeCompare(spielerName(b.spieler), "de"); break;
      case "imKader":       diff = a.imKader - b.imKader; break;
      case "starts":        diff = a.starts - b.starts; break;
      case "eingewechselt": diff = a.eingewechselt - b.eingewechselt; break;
      case "stQuote":       diff = (a.stQuote ?? -1) - (b.stQuote ?? -1); break;
      case "avgMinuten":    diff = (a.avgMinuten ?? -1) - (b.avgMinuten ?? -1); break;
      case "minuten":       diff = a.minuten - b.minuten; break;
    }
    return sortAsc ? diff : -diff;
  });

  // Maximalwerte für relative Farbkodierung
  const maxMinuten    = Math.max(...rows.map(r => r.minuten), 1);
  const maxAvgMinuten = Math.max(...rows.map(r => r.avgMinuten ?? 0), 1);

  const mitKader  = rows.filter(r => r.imKader > 0);
  const ohneKader = rows.filter(r => r.imKader === 0);

  function handleSort(spalte: SortSpalteEinsatz) {
    if (sortSpalte === spalte) setSortAsc(v => !v);
    else { setSortSpalte(spalte); setSortAsc(false); }
  }

  function SortHeader({ spalte, label, title }: { spalte: SortSpalteEinsatz; label: string; title?: string }) {
    const aktiv = sortSpalte === spalte;
    // Spieler-Spalte linksbündig, Rest zentriert
    const ausrichtung = spalte === "name" ? "text-left" : "text-center";
    return (
      <th className={`${ausrichtung} py-2 px-3 font-semibold cursor-pointer select-none hover:text-[#2D3A3B] transition-colors ${aktiv ? "text-[#2D3A3B]" : ""}`}
        onClick={() => handleSort(spalte)} title={title}>
        {label} {aktiv ? (sortAsc ? "↑" : "↓") : ""}
      </th>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-center gap-2 justify-between mb-3">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Spieler-Einsätze</h2>
        <SpielTypFilter aktiv={aktivTypen} onChange={setAktivTypen} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-[10px] text-gray-400 uppercase tracking-wider border-b border-gray-100">
              <SortHeader spalte="name"          label="Spieler" />
              <SortHeader spalte="imKader"       label="Im Kader"  title="Spiele mit Status STARTELF oder BANK" />
              <SortHeader spalte="starts"        label="Starts"    title="Anzahl Spiele als STARTELF" />
              <SortHeader spalte="eingewechselt" label="Eingewechselt"   title="Eingewechselt (BANK + Minuten > 0)" />
              <SortHeader spalte="stQuote"       label="ST-Quote"  title="Startelfquote: Starts / Im Kader" />
              <SortHeader spalte="minuten"       label="Minuten" />
              <SortHeader spalte="avgMinuten"    label="Ø Minuten" title="Durchschnittliche Spielzeit pro Kader-Spiel (Minuten / Im Kader)" />
            </tr>
          </thead>
          <tbody>
            {mitKader.map(row => (
              <EinsatzZeile key={row.spieler.id} row={row} gesamtSpiele={gespieltSpiele.length} maxMinuten={maxMinuten} maxAvgMinuten={maxAvgMinuten} teamId={teamId} />
            ))}

            {ohneKader.length > 0 && (
              <tr>
                <td colSpan={7} className="py-2 px-3 text-[10px] text-gray-300 uppercase tracking-wider border-t border-dashed border-gray-200">
                  Nie im Kader (in den gefilterten Spielen)
                </td>
              </tr>
            )}

            {ohneKader.map(row => (
              <EinsatzZeile key={row.spieler.id} row={row} gesamtSpiele={gespieltSpiele.length} maxMinuten={maxMinuten} maxAvgMinuten={maxAvgMinuten} grau teamId={teamId} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EinsatzZeile({ row, gesamtSpiele, maxMinuten, maxAvgMinuten, grau = false, teamId }: {
  row: { spieler: MiniSpieler; imKader: number; starts: number; eingewechselt: number; minuten: number; avgMinuten: number | null; stQuote: number | null; istAktiv: boolean; istGast: boolean; istEhemaliger: boolean };
  gesamtSpiele: number;
  maxMinuten: number;
  maxAvgMinuten: number;
  grau?: boolean;
  teamId: number;
}) {
  const router = useRouter();
  const stQuoteFarbe  = row.stQuote === null ? "" : row.stQuote >= 70 ? "text-[#88BF72]" : row.stQuote >= 40 ? "text-amber-500" : "text-gray-400";
  const minutenRatio  = maxMinuten > 0 ? row.minuten / maxMinuten : 0;
  const minutenFarbe  = row.minuten === 0 ? "text-gray-300" : minutenRatio >= 0.7 ? "text-[#88BF72]" : minutenRatio >= 0.4 ? "text-amber-500" : "text-gray-400";
  const avgRatio      = maxAvgMinuten > 0 && row.avgMinuten !== null ? row.avgMinuten / maxAvgMinuten : 0;
  const avgFarbe      = row.avgMinuten === null ? "text-gray-300" : avgRatio >= 0.7 ? "text-[#88BF72]" : avgRatio >= 0.4 ? "text-amber-500" : "text-gray-400";

  return (
    <tr
      className={`border-b border-gray-50 hover:bg-[rgba(136,191,114,0.15)] transition-colors cursor-pointer group ${grau || row.istEhemaliger ? "opacity-50" : ""}`}
      onClick={() => router.push(`/teams/${teamId}/spieler/${row.spieler.id}`)}
    >
      <td className="py-2.5 px-3 text-left">
        <Link href={`/teams/${teamId}/spieler/${row.spieler.id}`} className={`font-medium group-hover:text-[#76aa61] transition-colors ${grau ? "text-gray-400" : "text-[#2D3A3B]"}`} onClick={e => e.stopPropagation()}>
          {spielerName(row.spieler)}
        </Link>
        {row.istGast && <span className="ml-1.5 text-[10px] bg-amber-100 text-amber-700 px-1 py-0.5 rounded">Gast</span>}
        {row.istEhemaliger && <span className="ml-1.5 text-[10px] text-gray-400 italic">ehem.</span>}
      </td>
      <td className="text-center py-2.5 px-3 text-gray-600">
        {row.imKader > 0 ? `${row.imKader} / ${gesamtSpiele}` : "–"}
      </td>
      <td className="text-center py-2.5 px-3 font-semibold text-[#2D3A3B]">{row.starts > 0 ? row.starts : "–"}</td>
      <td className="text-center py-2.5 px-3 text-gray-600">{row.eingewechselt > 0 ? row.eingewechselt : "–"}</td>
      <td className={`text-center py-2.5 px-3 font-semibold ${stQuoteFarbe}`}>
        {row.stQuote !== null ? `${row.stQuote} %` : "–"}
      </td>
      {/* Gesamtminuten: farbkodiert relativ zum Maximum */}
      <td className={`text-center py-2.5 px-3 font-semibold ${minutenFarbe}`}>
        {row.minuten > 0 ? row.minuten : "–"}
      </td>
      {/* Ø Minuten pro Kader-Spiel: farbkodiert relativ zum Maximum */}
      <td className={`text-center py-2.5 px-3 font-semibold ${avgFarbe}`}>
        {row.avgMinuten !== null ? row.avgMinuten : "–"}
      </td>
    </tr>
  );
}

// =============================================================
// Widget: Platzverweis-Übersicht
// =============================================================

function PlatzverweisUebersicht({ spiele, aktiveIds, gastIds, inaktivIds, teamId }: { spiele: Spiel[]; aktiveIds: Set<number>; gastIds: Set<number>; inaktivIds: Set<number>; teamId: number }) {
  const router = useRouter();
  // Standard: nur Meisterschaft ausgewählt
  const [aktivTypen, setAktivTypen] = useState<Set<string>>(new Set(["MEISTERSCHAFT"]));

  // Widget komplett ausblenden wenn gar keine Platzverweise vorhanden
  if (spiele.flatMap(s => s.platzverweise).length === 0) return null;

  // Spiele nach ausgewählten Typen filtern
  const gefilterteSpiele = spiele.filter(s => aktivTypen.has(s.spielTyp));

  const allePV = gefilterteSpiele.flatMap(s => s.platzverweise);

  const pvMap = new Map<number, { spieler: MiniSpieler; rot: number; rotgelb: number; zeitstrafe: number }>();

  for (const pv of allePV) {
    const id = pv.spielerId;
    if (!pvMap.has(id)) pvMap.set(id, { spieler: pv.spieler, rot: 0, rotgelb: 0, zeitstrafe: 0 });
    const row = pvMap.get(id)!;
    if (pv.typ === "ROT")        row.rot++;
    if (pv.typ === "ROTGELB")    row.rotgelb++;
    if (pv.typ === "ZEITSTRAFE") row.zeitstrafe++;
  }

  const rows = Array.from(pvMap.values())
    .map(r => ({
      ...r,
      gesamt: r.rot + r.rotgelb + r.zeitstrafe,
      istAktiv:      aktiveIds.has(r.spieler.id) && !inaktivIds.has(r.spieler.id),
      istGast:       gastIds.has(r.spieler.id),
      istEhemaliger: inaktivIds.has(r.spieler.id),
    }))
    .sort((a, b) => b.gesamt - a.gesamt);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-center gap-2 justify-between mb-3">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Platzverweise</h2>
        <SpielTypFilter aktiv={aktivTypen} onChange={setAktivTypen} />
      </div>

      {allePV.length === 0 ? (
        <p className="text-sm text-gray-400 py-4 text-center">Keine Platzverweise für die gewählten Filter.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-[10px] text-gray-400 uppercase tracking-wider border-b border-gray-100">
                <th className="text-left py-2 pr-4 font-semibold">Spieler</th>
                <th className="text-center py-2 px-3 font-semibold text-red-400">Rot</th>
                <th className="text-center py-2 px-3 font-semibold text-amber-500">Gelb-Rot</th>
                <th className="text-center py-2 px-3 font-semibold text-blue-400">Zeitstrafe</th>
                <th className="text-center py-2 px-3 font-semibold">Gesamt</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.spieler.id}
                  className={`border-b border-gray-50 hover:bg-[rgba(136,191,114,0.15)] transition-colors cursor-pointer group ${row.istEhemaliger ? "opacity-50" : ""}`}
                  onClick={() => router.push(`/teams/${teamId}/spieler/${row.spieler.id}`)}
                >
                  <td className="py-2.5 pr-4">
                    <Link href={`/teams/${teamId}/spieler/${row.spieler.id}`} className="font-medium text-[#2D3A3B] group-hover:text-[#76aa61] transition-colors" onClick={e => e.stopPropagation()}>
                      {spielerName(row.spieler)}
                    </Link>
                    {row.istGast && <span className="ml-1.5 text-[10px] bg-amber-100 text-amber-700 px-1 py-0.5 rounded">Gast</span>}
                    {row.istEhemaliger && <span className="ml-1.5 text-[10px] text-gray-400 italic">ehem.</span>}
                  </td>
                  <td className="text-center py-2.5 px-3">
                    {row.rot > 0 ? <span className="font-bold text-red-500">{row.rot}</span> : <span className="text-gray-300">–</span>}
                  </td>
                  <td className="text-center py-2.5 px-3">
                    {row.rotgelb > 0 ? <span className="font-bold text-amber-500">{row.rotgelb}</span> : <span className="text-gray-300">–</span>}
                  </td>
                  <td className="text-center py-2.5 px-3">
                    {row.zeitstrafe > 0 ? <span className="font-semibold text-blue-500">{row.zeitstrafe}</span> : <span className="text-gray-300">–</span>}
                  </td>
                  <td className="text-center py-2.5 px-3 font-bold text-[#2D3A3B]">{row.gesamt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// =============================================================
// =============================================================
// Hilfskomponente: Spieltyp-Filter (Multi-Select Buttons)
// =============================================================

const SPIEL_TYP_BUTTONS = [
  { key: "MEISTERSCHAFT", label: "Meisterschaft"       },
  { key: "POKAL",         label: "Pokal"               },
  { key: "FREUNDSCHAFT",  label: "Freundschaftsspiele" },
  { key: "SONSTIGES",     label: "Sonstige"            },
] as const;

function SpielTypFilter({ aktiv, onChange }: { aktiv: Set<string>; onChange: (neu: Set<string>) => void }) {
  function toggle(key: string) {
    const next = new Set(aktiv);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  }
  return (
    <div className="flex flex-wrap text-xs rounded-lg border border-gray-200 overflow-hidden">
      {SPIEL_TYP_BUTTONS.map((btn, i) => (
        <button key={btn.key} onClick={() => toggle(btn.key)}
          className={`px-3 py-1.5 transition-colors ${i > 0 ? "border-l border-gray-200" : ""} ${
            aktiv.has(btn.key) ? "bg-[#88BF72] text-white font-medium" : "text-gray-500 hover:bg-gray-50"
          }`}>
          {btn.label}
        </button>
      ))}
    </div>
  );
}
