// =============================================================
// components/teams/auswertung/SpielAuswertung.tsx
// =============================================================
// Client Component: Spiel-bezogene Auswertungs-Widgets
//   - Saisonbilanz-KPI-Streifen
//   - Letzte 5 Spiele / Nächste Spiele
//   - Performance nach Spieltyp
//   - Torminuten-Verteilung

"use client";

import { useState } from "react";
import Link from "next/link";

// =============================================================
// Typen
// =============================================================

type MiniSpieler = { id: number; vorname: string; nachname: string };

type Tor = {
  id: number;
  spielerId: number | null;
  vorlagenSpielerId: number | null;
  minute: number | null;
  standHeim: number | null;
  standGast: number | null;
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
  datum: Date;
  uhrzeit: Date;
  dauerMinuten: number;
  ort: string;
  gegner: string;
  istHeimspiel: boolean;
  spielTyp: "MEISTERSCHAFT" | "POKAL" | "FREUNDSCHAFT" | "SONSTIGES";
  toreHeim: number | null;
  toreGast: number | null;
  tore: Tor[];
  teilnahmen: Teilnahme[];
  platzverweise: Platzverweis[];
};

type Props = {
  spiele: Spiel[];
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

const SPIEL_TYP_FARBE: Record<string, string> = {
  MEISTERSCHAFT: "bg-amber-100 text-amber-700",
  POKAL:         "bg-purple-100 text-purple-700",
  FREUNDSCHAFT:  "bg-blue-100 text-blue-600",
  SONSTIGES:     "bg-gray-100 text-gray-500",
};

function localDateKey(d: Date): string {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const t = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${t}`;
}

function formatDatum(d: Date): string {
  return new Date(d).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatUhrzeit(d: Date): string {
  return new Date(d).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

// Eigene Tore und Gegentore aus Sicht des Teams berechnen
function eigenGegner(spiel: Spiel): { eigen: number; gegner: number } | null {
  if (spiel.toreHeim === null || spiel.toreGast === null) return null;
  const eigen  = spiel.istHeimspiel ? spiel.toreHeim : spiel.toreGast;
  const gegner = spiel.istHeimspiel ? spiel.toreGast : spiel.toreHeim;
  return { eigen, gegner };
}

function tendenz(spiel: Spiel): "sieg" | "unentschieden" | "niederlage" | null {
  const eg = eigenGegner(spiel);
  if (!eg) return null;
  if (eg.eigen > eg.gegner) return "sieg";
  if (eg.eigen < eg.gegner) return "niederlage";
  return "unentschieden";
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function SpielAuswertung({ spiele, teamId }: Props) {
  const heute = localDateKey(new Date());
  const gespielte  = spiele.filter(s => s.toreHeim !== null);
  const anstehende = spiele.filter(s => s.toreHeim === null && localDateKey(s.datum) >= heute);

  return (
    <div className="space-y-4">
      <SaisonbilanzKPI spiele={gespielte} />

      {/* Letzte 5 und nächste Spiele nebeneinander */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <LetzteSpiele spiele={gespielte} teamId={teamId} />
        <NaechsteSpiele spiele={anstehende} teamId={teamId} />
      </div>

      <PerformanceNachSpieltyp spiele={gespielte} />
      <TorminutenVerteilung spiele={spiele} />
    </div>
  );
}

// =============================================================
// Widget: Saisonbilanz-KPI-Streifen
// =============================================================

function SaisonbilanzKPI({ spiele }: { spiele: Spiel[] }) {
  // Standard: nur Meisterschaft ausgewählt
  const [aktivTypen, setAktivTypen] = useState<Set<string>>(new Set(["MEISTERSCHAFT"]));

  // Gefilterte Spiele je nach ausgewählten Typen
  const gefilterteSpiele = spiele.filter(s => aktivTypen.has(s.spielTyp));

  // Summierung aus Sicht des Teams
  let siege = 0, unentschieden = 0, niederlagen = 0;
  let eigenTore = 0, gegnerTore = 0;
  let meisterschaftPunkte = 0;

  for (const s of gefilterteSpiele) {
    const eg = eigenGegner(s);
    if (!eg) continue;
    eigenTore  += eg.eigen;
    gegnerTore += eg.gegner;
    if (eg.eigen > eg.gegner) {
      siege++;
      if (s.spielTyp === "MEISTERSCHAFT") meisterschaftPunkte += 3;
    } else if (eg.eigen < eg.gegner) {
      niederlagen++;
    } else {
      unentschieden++;
      if (s.spielTyp === "MEISTERSCHAFT") meisterschaftPunkte += 1;
    }
  }

  const diff = eigenTore - gegnerTore;
  const diffFarbe = diff > 0 ? "text-[#88BF72]" : diff < 0 ? "text-red-500" : "text-gray-500";
  const hatMeisterschaft = gefilterteSpiele.some(s => s.spielTyp === "MEISTERSCHAFT");

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-center gap-2 justify-between mb-3">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Saisonbilanz</h2>
        <SpielTypFilter aktiv={aktivTypen} onChange={setAktivTypen} />
      </div>
      <div className="flex flex-wrap gap-4">

        {/* Spiele */}
        <KpiBlock label="Spiele" wert={String(gefilterteSpiele.length)} />

        {/* Trennlinie */}
        <div className="w-px bg-gray-100 self-stretch" />

        {/* S / U / N */}
        <KpiBlock label="Siege"         wert={String(siege)}         farbe="text-[#88BF72]" />
        <KpiBlock label="Unentschieden" wert={String(unentschieden)} farbe="text-gray-500" />
        <KpiBlock label="Niederlagen"   wert={String(niederlagen)}   farbe="text-red-500" />

        <div className="w-px bg-gray-100 self-stretch" />

        {/* Tore */}
        <KpiBlock label="Tore" wert={`${eigenTore} : ${gegnerTore}`} />
        <KpiBlock label="Differenz" wert={diff > 0 ? `+${diff}` : String(diff)} farbe={diffFarbe} />

        {/* Punkte nur bei Meisterschaft-Spielen */}
        {hatMeisterschaft && (
          <>
            <div className="w-px bg-gray-100 self-stretch" />
            <KpiBlock label="Punkte (Meisterschaft)" wert={String(meisterschaftPunkte)} farbe="text-[#2D3A3B]" />
          </>
        )}
      </div>
    </div>
  );
}

function KpiBlock({ label, wert, farbe = "text-[#2D3A3B]" }: { label: string; wert: string; farbe?: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 min-w-[3rem]">
      <span className={`text-2xl font-bold leading-none ${farbe}`} style={{ fontFamily: "var(--font-oswald)" }}>
        {wert}
      </span>
      <span className="text-[10px] text-gray-400 uppercase tracking-wider text-center">{label}</span>
    </div>
  );
}

// =============================================================
// Widget: Letzte 5 Spiele
// =============================================================

function LetzteSpiele({ spiele, teamId }: { spiele: Spiel[]; teamId: number }) {
  const letzte = [...spiele].slice(-5).reverse();

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
        Letzte {letzte.length} Spiele
      </h2>

      {letzte.length === 0 && (
        <p className="text-sm text-gray-400 py-4 text-center">Noch keine gespielten Spiele.</p>
      )}

      <div className="space-y-1.5">
        {letzte.map(s => {
          const eg        = eigenGegner(s)!;
          const t         = tendenz(s);
          const chipFarbe = t === "sieg" ? "bg-[#88BF72] text-white" : t === "niederlage" ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-500";
          const chipLabel = t === "sieg" ? "S" : t === "niederlage" ? "N" : "U";

          return (
            <Link
              key={s.id}
              href={`/teams/${teamId}/spiele/${s.id}`}
              className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors group"
            >
              {/* Ergebnis-Chip */}
              <span className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${chipFarbe}`}>
                {chipLabel}
              </span>

              {/* Datum + Spieltyp-Chip + Gegner */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs text-gray-400">{formatDatum(s.datum)}</p>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${SPIEL_TYP_FARBE[s.spielTyp]}`}>
                    {SPIEL_TYP_LABEL[s.spielTyp]}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#2D3A3B] truncate">
                  {s.istHeimspiel ? "vs." : "@"} {s.gegner}
                </p>
              </div>

              {/* Score + Spieltyp-Chip */}
              <div className="flex flex-col items-end gap-0.5 shrink-0">
                <span className="text-sm font-bold"
                  style={t === "sieg" ? { color: "#88BF72" } : t === "niederlage" ? { color: "rgb(220 38 38)" } : { color: "rgb(107 114 128)" }}>
                  {eg.eigen} : {eg.gegner}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// =============================================================
// Widget: Nächste Spiele
// =============================================================

function NaechsteSpiele({ spiele, teamId }: { spiele: Spiel[]; teamId: number }) {
  const naechste = spiele.slice(0, 5); // maximal 5 anzeigen

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
        Nächste Spiele
      </h2>

      {naechste.length === 0 && (
        <p className="text-sm text-gray-400 py-4 text-center">Keine anstehenden Spiele.</p>
      )}

      <div className="space-y-1.5">
        {naechste.map((s, i) => {
          // Tage bis zum Spiel berechnen
          const heute     = new Date(); heute.setHours(0, 0, 0, 0);
          const spielTag  = new Date(s.datum); spielTag.setHours(0, 0, 0, 0);
          const diffTage  = Math.round((spielTag.getTime() - heute.getTime()) / 86_400_000);
          const countdown = diffTage === 0 ? "Heute" : diffTage === 1 ? "Morgen" : `in ${diffTage} Tagen`;

          return (
            <Link
              key={s.id}
              href={`/teams/${teamId}/spiele/${s.id}`}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors ${
                i === 0 ? "border border-[#88BF72]/30 bg-[#88BF72]/5" : ""
              }`}
            >
              {/* Countdown-Badge */}
              <span className={`text-[10px] font-semibold shrink-0 px-2 py-0.5 rounded-full ${
                i === 0 ? "bg-[#88BF72] text-white" : "bg-gray-100 text-gray-500"
              }`}>
                {countdown}
              </span>

              {/* Datum + Gegner */}
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-400">{formatDatum(s.datum)} · {formatUhrzeit(s.uhrzeit)} Uhr</p>
                <p className="text-sm font-medium text-[#2D3A3B] truncate">
                  {s.istHeimspiel ? "vs." : "@"} {s.gegner}
                </p>
              </div>

              {/* Heim/Auswärts + Spieltyp */}
              <div className="flex flex-col items-end gap-0.5 shrink-0">
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                  s.istHeimspiel ? "bg-[#88BF72]/15 text-[#88BF72]" : "bg-gray-100 text-gray-500"
                }`}>
                  {s.istHeimspiel ? "Heim" : "Ausw."}
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${SPIEL_TYP_FARBE[s.spielTyp]}`}>
                  {SPIEL_TYP_LABEL[s.spielTyp]}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

// =============================================================
// Widget: Performance nach Spieltyp
// =============================================================

function PerformanceNachSpieltyp({ spiele }: { spiele: Spiel[] }) {
  const typen = ["MEISTERSCHAFT", "POKAL", "FREUNDSCHAFT", "SONSTIGES"] as const;

  // Typ für eine aggregierte Spieltyp-Zeile
  type SpielstatRow = { typ: string; anzahl: number; s: number; u: number; n: number; eigen: number; gegner: number; punkte: number | null };

  // Pro Spieltyp aggregieren (null wenn keine Spiele vorhanden)
  const stats: SpielstatRow[] = typen
    .map((typ): SpielstatRow | null => {
      const gruppe = spiele.filter(s => s.spielTyp === typ);
      if (gruppe.length === 0) return null;

      let s = 0, u = 0, n = 0, eigen = 0, gegner = 0;
      for (const spiel of gruppe) {
        const eg = eigenGegner(spiel);
        if (!eg) continue;
        eigen  += eg.eigen;
        gegner += eg.gegner;
        if (eg.eigen > eg.gegner) s++;
        else if (eg.eigen < eg.gegner) n++;
        else u++;
      }
      const punkte = typ === "MEISTERSCHAFT" ? s * 3 + u : null;

      return { typ, anzahl: gruppe.length, s, u, n, eigen, gegner, punkte };
    })
    .filter((x): x is SpielstatRow => x !== null);

  if (stats.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
        Performance nach Spieltyp
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] text-gray-400 uppercase tracking-wider border-b border-gray-100">
              <th className="text-left py-2 pr-4 font-semibold">Spieltyp</th>
              <th className="text-center py-2 px-3 font-semibold">Spiele</th>
              <th className="text-center py-2 px-3 font-semibold text-[#88BF72]">S</th>
              <th className="text-center py-2 px-3 font-semibold text-gray-400">U</th>
              <th className="text-center py-2 px-3 font-semibold text-red-400">N</th>
              <th className="text-center py-2 px-3 font-semibold">Tore</th>
              <th className="text-center py-2 px-3 font-semibold">Diff.</th>
              <th className="text-center py-2 px-3 font-semibold">Pkt.</th>
            </tr>
          </thead>
          <tbody>
            {stats.map(row => {
              const diff      = row.eigen - row.gegner;
              const diffFarbe = diff > 0 ? "text-[#88BF72]" : diff < 0 ? "text-red-500" : "text-gray-400";
              return (
                <tr key={row.typ} className="border-b border-gray-50 hover:bg-gray-50/50">
                  <td className="py-2.5 pr-4">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SPIEL_TYP_FARBE[row.typ]}`}>
                      {SPIEL_TYP_LABEL[row.typ]}
                    </span>
                  </td>
                  <td className="text-center py-2.5 px-3 text-gray-600">{row.anzahl}</td>
                  <td className="text-center py-2.5 px-3 font-semibold text-[#88BF72]">{row.s}</td>
                  <td className="text-center py-2.5 px-3 text-gray-500">{row.u}</td>
                  <td className="text-center py-2.5 px-3 font-semibold text-red-500">{row.n}</td>
                  <td className="text-center py-2.5 px-3 text-gray-600">{row.eigen} : {row.gegner}</td>
                  <td className={`text-center py-2.5 px-3 font-semibold ${diffFarbe}`}>
                    {diff > 0 ? `+${diff}` : diff}
                  </td>
                  <td className="text-center py-2.5 px-3 text-gray-600">
                    {row.punkte !== null ? row.punkte : "–"}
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

// =============================================================
// Hilfsfunktion: Zeitfenster dynamisch aus Spiellänge ableiten
// =============================================================

type TorFenster = { label: string; min: number; max: number };

function berechneFenster(maxDauerMinuten: number): TorFenster[] {
  // Fallback auf Standard-Spieldauer wenn kein Wert vorliegt
  const dauer = maxDauerMinuten > 0 ? maxDauerMinuten : 90;
  // Intervallbreite: Dauer / 6 Fenster, auf nächste 5er-Stufe runden
  const roh     = dauer / 6;
  const schritt = Math.max(5, Math.round(roh / 5) * 5);

  const fenster: TorFenster[] = [];
  let start = 1;
  while (start <= dauer) {
    const end       = start + schritt - 1;
    const istLetztes = end >= dauer;
    fenster.push({
      label: istLetztes ? `${start}+` : `${start}–${end}`,
      min: start,
      max: istLetztes ? 999 : end,
    });
    if (istLetztes) break;
    start = end + 1;
  }
  return fenster;
}

// =============================================================
// Widget: Torminuten-Verteilung
// =============================================================

function TorminutenVerteilung({ spiele }: { spiele: Spiel[] }) {
  // Standard: nur Meisterschaft ausgewählt
  const [aktivTypen, setAktivTypen] = useState<Set<string>>(new Set(["MEISTERSCHAFT"]));

  // Gefilterte Spiele je nach ausgewählten Typen
  const gefilterteSpiele = spiele.filter(s => aktivTypen.has(s.spielTyp));

  // Maximale Spieldauer der gefilterten, bereits gespielten Spiele
  const gespielte = gefilterteSpiele.filter(s => s.toreHeim !== null);
  const maxDauer  = gespielte.length > 0
    ? Math.max(...gespielte.map(s => s.dauerMinuten || 90))
    : 90;

  const torFenster = berechneFenster(maxDauer);

  // Tore aller gefilterten Spiele sammeln
  const alleTore  = gefilterteSpiele.flatMap(s => s.tore).filter(t => !t.istEigentor && t.spielerId !== null);
  const eigentore = gefilterteSpiele.flatMap(s => s.tore).filter(t => t.istEigentor);

  // Anzahl pro Zeitfenster
  const fensterZaehler = torFenster.map(f => ({
    ...f,
    anzahl:    alleTore.filter(t => t.minute !== null && t.minute >= f.min && t.minute <= f.max).length,
    eigentore: eigentore.filter(t => t.minute !== null && t.minute >= f.min && t.minute <= f.max).length,
  }));

  const maxAnzahl  = Math.max(...fensterZaehler.map(f => f.anzahl + f.eigentore), 1);
  const gesamtTore = alleTore.length;

  if (gesamtTore === 0 && gefilterteSpiele.flatMap(s => s.tore).length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Torminuten-Verteilung</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {gesamtTore} Tore{eigentore.length > 0 ? ` + ${eigentore.length} Eigentor${eigentore.length > 1 ? "e" : ""}` : ""}
          </p>
        </div>

        <SpielTypFilter aktiv={aktivTypen} onChange={setAktivTypen} />
      </div>

      {/* Balkendiagramm */}
      <div className="flex items-end gap-2 h-32">
        {fensterZaehler.map(f => {
          const gesamtHoehe = ((f.anzahl + f.eigentore) / maxAnzahl) * 100;
          const eigenHoehe  = (f.eigentore / maxAnzahl) * 100;
          const hauptHoehe  = (f.anzahl / maxAnzahl) * 100;

          return (
            <div key={f.label} className="flex-1 flex flex-col items-center gap-1">
              {/* Balken */}
              <div className="w-full flex flex-col justify-end h-24 relative"
                title={`${f.label}': ${f.anzahl} Tor${f.anzahl !== 1 ? "e" : ""}${f.eigentore > 0 ? ` + ${f.eigentore} Eigentor${f.eigentore > 1 ? "e" : ""}` : ""}`}>
                <div className="w-full rounded-t-sm overflow-hidden"
                  style={{ height: `${gesamtHoehe}%`, minHeight: gesamtHoehe > 0 ? "4px" : "0" }}>
                  {/* Eigentore-Anteil (grau, oben) */}
                  {f.eigentore > 0 && (
                    <div className="w-full bg-gray-300" style={{ height: `${(eigenHoehe / gesamtHoehe) * 100}%` }} />
                  )}
                  {/* Normale Tore (grün, unten) */}
                  <div className="w-full bg-[#88BF72]" style={{ height: `${(hauptHoehe / gesamtHoehe) * 100}%` }} />
                </div>
              </div>
              {/* Beschriftung */}
              <span className="text-[10px] text-gray-400 text-center">{f.label}'</span>
              <span className="text-xs font-semibold text-[#2D3A3B]">{f.anzahl + f.eigentore}</span>
            </div>
          );
        })}
      </div>

      {/* Legende */}
      {eigentore.length > 0 && (
        <div className="flex items-center gap-4 mt-2 pt-2 border-t border-gray-100">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-[#88BF72]" />
            <span className="text-[10px] text-gray-400">Tore</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm bg-gray-300" />
            <span className="text-[10px] text-gray-400">Eigentore</span>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================
// Hilfskomponente: Spieltyp-Filter (unabhängige Toggle-Buttons)
// =============================================================

const SPIEL_TYP_BUTTONS = [
  { key: "MEISTERSCHAFT", label: "Meisterschaft"       },
  { key: "POKAL",         label: "Pokal"               },
  { key: "FREUNDSCHAFT",  label: "Freundschaftsspiele" },
  { key: "SONSTIGES",     label: "Sonstige"            },
] as const;

function SpielTypFilter({
  aktiv,
  onChange,
}: {
  aktiv: Set<string>;
  onChange: (neu: Set<string>) => void;
}) {
  function toggle(key: string) {
    const next = new Set(aktiv);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  }

  return (
    <div className="flex flex-wrap text-xs rounded-lg border border-gray-200 overflow-hidden">
      {SPIEL_TYP_BUTTONS.map((btn, i) => (
        <button
          key={btn.key}
          onClick={() => toggle(btn.key)}
          className={`px-3 py-1.5 transition-colors ${i > 0 ? "border-l border-gray-200" : ""} ${
            aktiv.has(btn.key)
              ? "bg-[#88BF72] text-white font-medium"
              : "text-gray-500 hover:bg-gray-50"
          }`}
        >
          {btn.label}
        </button>
      ))}
    </div>
  );
}
