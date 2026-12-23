// =============================================================
// components/teams/spieler/SpielerDetailSeite.tsx
// =============================================================
// Client Component: Statistik-Übersicht eines einzelnen Spielers
//   - Header (Name, Rückennummer, Position, Alter)
//   - KPI-Streifen (Saison-Kennzahlen)
//   - Minuten-Verlauf (Balkendiagramm pro Spiel)
//   - Spiel-für-Spiel-Tabelle
//   - Trainings-Beteiligung

"use client";

import { useState } from "react";
import Link         from "next/link";

// =============================================================
// Typen
// =============================================================

type Position = {
  id:          number;
  bezeichnung: string;
  reihenfolge: number;
};

type Spieler = {
  id:           number;
  vorname:      string;
  nachname:     string;
  geburtsdatum: Date;
  rueckennummer: number | null;
  starkerFuss:  "RECHTS" | "LINKS" | "BEIDFUESSIG" | null;
  positionen:   { prioritaet: number; position: Position }[];
};

type Teilnahme = {
  einsatzStatus:  "STARTELF" | "BANK" | null;
  einsatzMinuten: number | null;
};

type Tor = {
  id:                  number;
  spielerId:           number | null;
  vorlagenSpielerId:   number | null;
  istEigentor:         boolean;
};

type Platzverweis = {
  id:     number;
  typ:    "ROT" | "ROTGELB" | "ZEITSTRAFE";
  minute: number | null;
};

type Spiel = {
  id:           number;
  datum:        Date;
  gegner:       string;
  istHeimspiel: boolean;
  spielTyp:     "MEISTERSCHAFT" | "POKAL" | "FREUNDSCHAFT" | "SONSTIGES";
  toreHeim:     number | null;
  toreGast:     number | null;
  dauerMinuten: number;
  teilnahmen:   Teilnahme[];
  tore:         Tor[];
  platzverweise: Platzverweis[];
};

type Training = {
  id:            number;
  datum:         Date;
  anwesenheiten: { spielerId: number }[];
};

type AnderesTeilnahme = {
  einsatzStatus:  "STARTELF" | "BANK" | null;
  einsatzMinuten: number | null;
  spiel: {
    id:          number;
    datum:       Date;
    gegner:      string;
    istHeimspiel: boolean;
    spielTyp:    "MEISTERSCHAFT" | "POKAL" | "FREUNDSCHAFT" | "SONSTIGES";
    toreHeim:    number | null;
    toreGast:    number | null;
    teamId:      number;
    team:        { id: number; bezeichnung: string };
    tore:        { id: number; spielerId: number | null; vorlagenSpielerId: number | null; istEigentor: boolean }[];
  };
};

type AndereTrainingseinheit = {
  id:          number;
  datum:       Date;
  uhrzeit:     Date;
  ort:         string;
  dauerMinuten: number;
  teamId:      number;
  team:        { id: number; bezeichnung: string };
};

type Props = {
  spieler:             Spieler;
  spiele:              Spiel[];
  trainings:           Training[];
  teamId:              number;
  istAktiv:            boolean;
  andereTeamSpiele:    AnderesTeilnahme[];
  andereTeamTrainings: AndereTrainingseinheit[];
};

// =============================================================
// Hilfsfunktionen
// =============================================================

const FUSS_LABEL: Record<string, string> = {
  RECHTS:      "Rechts",
  LINKS:       "Links",
  BEIDFUESSIG: "Beidfüßig",
};

const SPIEL_TYP_FARBE: Record<string, string> = {
  MEISTERSCHAFT: "bg-amber-100 text-amber-700",
  POKAL:         "bg-purple-100 text-purple-700",
  FREUNDSCHAFT:  "bg-blue-100 text-blue-600",
  SONSTIGES:     "bg-gray-100 text-gray-500",
};

const SPIEL_TYP_LABEL: Record<string, string> = {
  MEISTERSCHAFT: "Meisterschaft",
  POKAL:         "Pokal",
  FREUNDSCHAFT:  "Freundschaftsspiel",
  SONSTIGES:     "Sonstiges",
};

// Positionsfarbe und -kürzel analog zu SpielerListe.tsx
function positionFarbe(reihenfolge: number): string {
  switch (reihenfolge) {
    case 1: return "bg-amber-500 text-white";
    case 2: return "bg-sky-700 text-white";
    case 3: return "bg-sky-400 text-white";
    case 4: return "bg-emerald-700 text-white";
    case 5: return "bg-emerald-500 text-white";
    case 6: return "bg-orange-500 text-white";
    case 7: return "bg-red-500 text-white";
    default: return "bg-gray-400 text-white";
  }
}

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

function formatDatum(d: Date): string {
  return new Date(d).toLocaleDateString("de-DE", {
    weekday: "short", day: "2-digit", month: "2-digit",
  });
}

function berechneAlter(geburtsdatum: Date): number {
  const heute = new Date();
  const geb   = new Date(geburtsdatum);
  let a = heute.getFullYear() - geb.getFullYear();
  if (
    heute.getMonth() < geb.getMonth() ||
    (heute.getMonth() === geb.getMonth() && heute.getDate() < geb.getDate())
  ) a--;
  return a;
}

// Einsatz-Status und Minuten für diesen Spieler aus der Teilnahmeliste ableiten
type EinsatzStatus = "startelf" | "eingewechselt" | "bank" | null;

function getEinsatz(teilnahmen: Teilnahme[]): { status: EinsatzStatus; minuten: number } {
  if (teilnahmen.length === 0) return { status: null, minuten: 0 };
  const t       = teilnahmen[0];
  const minuten = t.einsatzMinuten ?? 0;
  if (t.einsatzStatus === "STARTELF")                              return { status: "startelf",      minuten };
  if (t.einsatzStatus === "BANK" && minuten > 0)                  return { status: "eingewechselt", minuten };
  if (t.einsatzStatus === "BANK")                                  return { status: "bank",          minuten: 0 };
  return { status: null, minuten: 0 };
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function SpielerDetailSeite({ spieler, spiele, trainings, teamId, istAktiv, andereTeamSpiele, andereTeamTrainings }: Props) {
  return (
    <div className="space-y-4">
      <SpielerHeader  spieler={spieler}  istAktiv={istAktiv} />
      <SpielerKPIs    spieler={spieler}  spiele={spiele} trainings={trainings} />
      <MinutenVerlauf spiele={spiele}    teamId={teamId} />
      <SpielTabelle   spiele={spiele}    spielerId={spieler.id} teamId={teamId} />
      <TrainingsBeteiligung trainings={trainings} />
      <AndereTeams
        spielerId={spieler.id}
        spiele={andereTeamSpiele}
        trainings={andereTeamTrainings}
      />
    </div>
  );
}

// =============================================================
// Header: Name, Rückennummer, Position, Alter
// =============================================================

function SpielerHeader({ spieler, istAktiv }: { spieler: Spieler; istAktiv: boolean }) {
  const positionen = [...spieler.positionen].sort((a, b) => a.prioritaet - b.prioritaet);
  const alter      = berechneAlter(spieler.geburtsdatum);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-start gap-4">

        {/* Rückennummer-Badge */}
        <div className="w-14 h-14 rounded-xl bg-[#2D3A3B] flex items-center justify-center shrink-0">
          <span className="text-2xl font-bold text-[#88BF72]">
            {spieler.rueckennummer ?? "–"}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-[#2D3A3B]">
              {spieler.vorname} {spieler.nachname}
            </h1>
            {!istAktiv && (
              <span className="text-xs text-gray-400 italic px-2 py-0.5 bg-gray-100 rounded-full">
                ehem.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {/* Positions-Chips */}
            {positionen.map((p, i) => (
              <span
                key={i}
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${positionFarbe(p.position.reihenfolge)}`}
                title={p.position.bezeichnung}
              >
                {positionKuerzel(p.position.reihenfolge)}
              </span>
            ))}

            {/* Alter + Geburtsdatum */}
            <span className="text-xs text-gray-400">
              {alter} Jahre ·{" "}
              {new Date(spieler.geburtsdatum).toLocaleDateString("de-DE", {
                day: "2-digit", month: "2-digit", year: "numeric",
              })}
            </span>

            {/* Starker Fuß */}
            {spieler.starkerFuss && (
              <span className="text-xs text-gray-400">
                · {FUSS_LABEL[spieler.starkerFuss]}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================
// KPI-Streifen: Saison-Kennzahlen auf einen Blick
// =============================================================

function SpielerKPIs({ spieler, spiele, trainings }: {
  spieler:   Spieler;
  spiele:    Spiel[];
  trainings: Training[];
}) {
  const [nurPflichtspiele, setNurPflichtspiele] = useState(true);

  // Toggle nur anzeigen wenn auch Nicht-Pflichtspiele vorhanden sind
  const hatFremdspiele = spiele.some(s => s.spielTyp === "FREUNDSCHAFT" || s.spielTyp === "SONSTIGES");

  // Relevante Spiele nach Toggle filtern — Standard: nur Meisterschaft & Pokal
  const relevanteSpiele = spiele.filter(
    s => s.toreHeim !== null &&
    (nurPflichtspiele
      ? (s.spielTyp === "MEISTERSCHAFT" || s.spielTyp === "POKAL")
      : true)
  );

  let imKader = 0, starts = 0, eingewechselt = 0, minuten = 0;
  let tore = 0, vorlagen = 0;
  let rot = 0, rotgelb = 0, zeitstrafe = 0;

  for (const spiel of relevanteSpiele) {
    const { status, minuten: min } = getEinsatz(spiel.teilnahmen);
    if (!status) continue;

    imKader++;
    if (status === "startelf")      starts++;
    if (status === "eingewechselt") eingewechselt++;
    minuten += min;

    for (const t of spiel.tore) {
      if (t.spielerId === spieler.id && !t.istEigentor) tore++;
      if (t.vorlagenSpielerId === spieler.id)           vorlagen++;
    }
    for (const pv of spiel.platzverweise) {
      if (pv.typ === "ROT")        rot++;
      if (pv.typ === "ROTGELB")    rotgelb++;
      if (pv.typ === "ZEITSTRAFE") zeitstrafe++;
    }
  }

  // Ø Minuten nur über Kader-Spiele
  const avgMinuten = imKader > 0 ? Math.round(minuten / imKader) : null;

  const trainingAnwesend = trainings.filter(t => t.anwesenheiten.length > 0).length;
  const trainingQuote    = trainings.length > 0
    ? Math.round((trainingAnwesend / trainings.length) * 100)
    : 0;
  const quoteFarbe = trainingQuote >= 80 ? "text-[#88BF72]" : trainingQuote >= 60 ? "text-amber-500" : "text-red-500";

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Saison-Übersicht</h2>
        {hatFremdspiele ? (
          <PflichtspieleToggle nurPflichtspiele={nurPflichtspiele} onChange={setNurPflichtspiele} />
        ) : (
          <span className="text-[10px] text-gray-400 italic">* Meisterschaft &amp; Pokal</span>
        )}
      </div>
      <div className="flex flex-wrap gap-4">

        <KpiBlock label="Im Kader"      wert={String(imKader)} />
        <div className="w-px bg-gray-100 self-stretch" />
        <KpiBlock label="Starts"        wert={String(starts)} />
        <KpiBlock label="Eingewechselt" wert={String(eingewechselt)} />
        <KpiBlock label="Minuten"       wert={String(minuten)} />
        <KpiBlock label="Ø Minuten"     wert={avgMinuten !== null ? String(avgMinuten) : "–"} />
        <div className="w-px bg-gray-100 self-stretch" />
        <KpiBlock label="Tore"          wert={String(tore)}    farbe="text-[#88BF72]" />
        <KpiBlock label="Vorlagen"      wert={String(vorlagen)} />

        {(rot + rotgelb + zeitstrafe) > 0 && (
          <>
            <div className="w-px bg-gray-100 self-stretch" />
            {rot       > 0 && <KpiBlock label="Rot"        wert={String(rot)}       farbe="text-red-500" />}
            {rotgelb   > 0 && <KpiBlock label="Gelb-Rot"   wert={String(rotgelb)}   farbe="text-amber-500" />}
            {zeitstrafe > 0 && <KpiBlock label="Zeitstrafe" wert={String(zeitstrafe)} farbe="text-blue-500" />}
          </>
        )}

        <div className="w-px bg-gray-100 self-stretch" />
        <KpiBlock label="Trainingseinheiten" wert={`${trainingAnwesend} / ${trainings.length}`} />
        <KpiBlock label="Trainingsquote"     wert={`${trainingQuote} %`} farbe={quoteFarbe} />
      </div>
    </div>
  );
}

function KpiBlock({ label, wert, farbe = "text-[#2D3A3B]" }: {
  label: string;
  wert:  string;
  farbe?: string;
}) {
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
// Minuten-Verlauf: Balkendiagramm pro Spiel im Kader
// =============================================================

function MinutenVerlauf({ spiele, teamId }: { spiele: Spiel[]; teamId: number }) {
  const [nurPflichtspiele, setNurPflichtspiele] = useState(true);

  // Alle gespielten Spiele (Ergebnis eingetragen)
  const gespielte = spiele.filter(s => s.toreHeim !== null);
  if (gespielte.length === 0) return null;

  // Toggle nur anzeigen wenn auch Nicht-Pflichtspiele vorhanden sind
  const hatFremdspiele = gespielte.some(s => s.spielTyp === "FREUNDSCHAFT" || s.spielTyp === "SONSTIGES");

  // Gefilterte Spiele — Standard: nur Pflichtspiele (Meisterschaft & Pokal)
  const gefilterteSpiele = nurPflichtspiele
    ? gespielte.filter(s => s.spielTyp === "MEISTERSCHAFT" || s.spielTyp === "POKAL")
    : gespielte;

  // Höchste Spieldauer der gefilterten Spiele als 100%-Referenz
  const maxDauer = Math.max(...gefilterteSpiele.map(s => s.dauerMinuten || 90), 90);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Minuten-Verlauf</h2>
        {hatFremdspiele && (
          <PflichtspieleToggle nurPflichtspiele={nurPflichtspiele} onChange={setNurPflichtspiele} />
        )}
      </div>

      {gefilterteSpiele.length === 0 ? (
        <p className="text-sm text-gray-400 py-4 text-center">Keine Spiele für die gewählten Filter.</p>
      ) : (
      /* Scroll-Container mit min-w-0 gegen Layout-Overflow */
      <div className="overflow-x-auto pb-2 min-w-0">
        <div style={{ minWidth: `${gefilterteSpiele.length * 3.5}rem` }}>

          {/* Balken-Container mit fester Höhe – items-stretch damit jede Spalte voll hoch ist */}
          <div className="flex items-stretch gap-0.5" style={{ height: "6rem" }}>
            {gefilterteSpiele.map(spiel => {
              const { status, minuten } = getEinsatz(spiel.teilnahmen);
              const eigen   = spiel.istHeimspiel ? spiel.toreHeim : spiel.toreGast;
              const gegnerT = spiel.istHeimspiel ? spiel.toreGast : spiel.toreHeim;
              const tooltip = `${spiel.gegner} (${spiel.istHeimspiel ? "Heim" : "Auswärts"}): ${eigen}:${gegnerT}` +
                (status && minuten > 0 ? ` – ${minuten} Min.` : status === "bank" ? " – Bank" : " – nicht im Kader");

              // Nicht im Kader: Spalte voll hoch, Icon am unteren Rand
              if (!status) {
                return (
                  <Link
                    key={spiel.id}
                    href={`/teams/${teamId}/spiele/${spiel.id}`}
                    className="flex-1 min-w-[3rem] flex flex-col justify-end items-center pb-0.5 hover:opacity-60 transition-opacity"
                    title={tooltip}
                  >
                    <div className="w-3.5 h-3.5 rounded-full border-2 border-red-300 relative overflow-hidden flex items-center justify-center">
                      <div className="absolute w-full h-[1.5px] bg-red-300 rotate-45" />
                    </div>
                  </Link>
                );
              }

              const hoehe = status === "bank" ? 4 : Math.max((minuten / maxDauer) * 100, 2);
              const farbe = status === "startelf"      ? "bg-[#88BF72]"
                          : status === "eingewechselt" ? "bg-amber-400"
                          : "bg-gray-300";
              const zeigeMinuten = (status === "startelf" || status === "eingewechselt") && minuten > 0;

              return (
                <Link
                  key={spiel.id}
                  href={`/teams/${teamId}/spiele/${spiel.id}`}
                  className="flex-1 min-w-[3rem] flex flex-col justify-end hover:opacity-75 transition-opacity"
                  title={tooltip}
                >
                  {/* Minuten-Label direkt über dem Balken */}
                  {zeigeMinuten && (
                    <span className="text-[10px] text-gray-700 font-medium text-center leading-none select-none mb-0.5">
                      {minuten}'
                    </span>
                  )}
                  {/* Farbiger Balken */}
                  <div className={`w-full rounded-t-sm ${farbe}`} style={{ height: `${hoehe}%` }} />
                </Link>
              );
            })}
          </div>

          {/* Beschriftungen: Gegner + (H)/(A) – mit Wrapping */}
          <div className="flex gap-0.5 mt-1.5">
            {gefilterteSpiele.map(spiel => (
              <div key={spiel.id} className="flex-1 min-w-[3rem] flex flex-col items-center gap-0.5">
                <span className="text-[9px] text-gray-600 leading-tight text-center break-words hyphens-auto w-full">
                  {spiel.gegner}
                </span>
                <span className="text-[9px] text-gray-400 leading-tight">
                  ({spiel.istHeimspiel ? "H" : "A"})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* Legende */}
      <div className="flex items-center flex-wrap gap-4 mt-1 pt-2 border-t border-gray-100">
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-[#88BF72]" /><span className="text-[10px] text-gray-400">Startelf</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-amber-400" /><span className="text-[10px] text-gray-400">Eingewechselt</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-sm bg-gray-300" /><span className="text-[10px] text-gray-400">Bank (kein Einsatz)</span></div>
        <div className="flex items-center gap-1.5">
          <div className="w-3.5 h-3.5 rounded-full border-2 border-red-300 relative overflow-hidden flex items-center justify-center shrink-0">
            <div className="absolute w-full h-[1.5px] bg-red-300 rotate-45" />
          </div>
          <span className="text-[10px] text-gray-400">Nicht im Kader</span>
        </div>
      </div>
    </div>
  );
}

// =============================================================
// Spiel-für-Spiel-Tabelle
// =============================================================

function SpielTabelle({ spiele, spielerId, teamId }: {
  spiele:    Spiel[];
  spielerId: number;
  teamId:    number;
}) {
  // Nur Spiele mit eingetragenem Ergebnis (vergangene Spiele)
  const vergangene = spiele.filter(s => s.toreHeim !== null);
  if (vergangene.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Alle Spiele</h2>

      <div className="overflow-x-auto min-w-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] text-gray-400 uppercase tracking-wider border-b border-gray-100">
              <th className="text-left  py-2 px-3 font-semibold">Datum</th>
              <th className="text-left  py-2 px-3 font-semibold">Gegner</th>
              <th className="text-center py-2 px-3 font-semibold">Ergebnis</th>
              <th className="text-center py-2 px-3 font-semibold">Status</th>
              <th className="text-center py-2 px-3 font-semibold">Min.</th>
              <th className="text-center py-2 px-3 font-semibold">Tore</th>
              <th className="text-center py-2 px-3 font-semibold">Vorl.</th>
              <th className="text-center py-2 px-3 font-semibold">Karten</th>
            </tr>
          </thead>
          <tbody>
            {vergangene.map(spiel => {
              const { status, minuten } = getEinsatz(spiel.teilnahmen);
              const eigen      = spiel.istHeimspiel ? spiel.toreHeim : spiel.toreGast;
              const gegnerTore = spiel.istHeimspiel ? spiel.toreGast : spiel.toreHeim;

              const tendenz = eigen! > gegnerTore! ? "sieg" : eigen! < gegnerTore! ? "niederlage" : "unentschieden";

              const torAnzahl      = spiel.tore.filter(t => t.spielerId === spielerId && !t.istEigentor).length;
              const vorlagenAnzahl = spiel.tore.filter(t => t.vorlagenSpielerId === spielerId).length;

              const ergebnisChip  = tendenz === "sieg"          ? "bg-[#88BF72] text-white"
                                  : tendenz === "niederlage"    ? "bg-red-100 text-red-600"
                                  :                               "bg-gray-100 text-gray-500";
              const ergebnisLabel = tendenz === "sieg" ? "S" : tendenz === "niederlage" ? "N" : "U";

              const statusLabel = status === "startelf"      ? "Startelf"
                                : status === "eingewechselt" ? "Eingewechselt"
                                : status === "bank"          ? "Bank"
                                : "–";
              const statusFarbe = status === "startelf"      ? "text-[#88BF72] font-semibold"
                                : status === "eingewechselt" ? "text-amber-500"
                                : status === "bank"          ? "text-gray-400"
                                : "text-gray-300";

              return (
                <tr
                  key={spiel.id}
                  className={`border-b border-gray-50 hover:bg-gray-50/50 ${!status ? "opacity-40" : ""}`}
                >
                  <td className="py-2.5 px-3 text-xs text-gray-500 whitespace-nowrap">
                    {formatDatum(spiel.datum)}
                  </td>

                  <td className="py-2.5 px-3">
                    <Link href={`/teams/${teamId}/spiele/${spiel.id}`} className="hover:text-[#88BF72] transition-colors flex items-center gap-1.5">
                      <span className="font-medium text-[#2D3A3B]">{spiel.gegner}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${spiel.istHeimspiel ? "bg-[#88BF72]/15 text-[#88BF72]" : "bg-gray-100 text-gray-500"}`}>
                        {spiel.istHeimspiel ? "H" : "A"}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${SPIEL_TYP_FARBE[spiel.spielTyp]}`}>
                        {spiel.spielTyp === "MEISTERSCHAFT" ? "MS" : spiel.spielTyp === "POKAL" ? "PK" : spiel.spielTyp === "FREUNDSCHAFT" ? "FR" : "SO"}
                      </span>
                    </Link>
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    <span className="flex items-center justify-center gap-1.5">
                      <span className={`text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center ${ergebnisChip}`}>
                        {ergebnisLabel}
                      </span>
                      <span className="text-xs font-semibold text-gray-600">{eigen}:{gegnerTore}</span>
                    </span>
                  </td>

                  <td className={`py-2.5 px-3 text-center text-xs ${statusFarbe}`}>
                    {status ? statusLabel : (
                      <div className="flex justify-center" title="Nicht im Kader">
                        <div className="w-3.5 h-3.5 rounded-full border-2 border-red-300 relative overflow-hidden flex items-center justify-center">
                          <div className="absolute w-full h-[1.5px] bg-red-300 rotate-45" />
                        </div>
                      </div>
                    )}
                  </td>

                  <td className="py-2.5 px-3 text-center text-xs text-gray-600">
                    {status && minuten > 0 ? minuten : "–"}
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    {torAnzahl > 0
                      ? <span className="text-xs font-bold text-[#88BF72]">{torAnzahl}</span>
                      : <span className="text-xs text-gray-300">–</span>}
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    {vorlagenAnzahl > 0
                      ? <span className="text-xs font-semibold text-gray-600">{vorlagenAnzahl}</span>
                      : <span className="text-xs text-gray-300">–</span>}
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    {spiel.platzverweise.length > 0 ? (
                      <div className="flex items-center justify-center gap-0.5">
                        {spiel.platzverweise.map(pv => (
                          <span key={pv.id} className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            pv.typ === "ROT"       ? "bg-red-100 text-red-600"
                            : pv.typ === "ROTGELB" ? "bg-amber-100 text-amber-600"
                            :                        "bg-blue-100 text-blue-600"
                          }`}>
                            {pv.typ === "ROT" ? "R" : pv.typ === "ROTGELB" ? "GR" : "Z"}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-300">–</span>
                    )}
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
// Trainings-Beteiligung: Quote + Liste aller Einheiten
// =============================================================

function TrainingsBeteiligung({ trainings }: { trainings: Training[] }) {
  const [alleAnzeigen, setAlleAnzeigen] = useState(false);

  if (trainings.length === 0) return null;

  const anwesend     = trainings.filter(t => t.anwesenheiten.length > 0).length;
  const quote        = Math.round((anwesend / trainings.length) * 100);
  const quoteFarbe   = quote >= 80 ? "text-[#88BF72]" : quote >= 60 ? "text-amber-500" : "text-red-500";

  // Neueste Einheiten zuerst anzeigen
  const sortiert      = [...trainings].reverse();
  const anzeigeLimit  = 10;
  const angezeigte    = alleAnzeigen ? sortiert : sortiert.slice(0, anzeigeLimit);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Trainingseinheiten</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">{anwesend} / {trainings.length} Einheiten</span>
          <span className={`text-xl font-bold ${quoteFarbe}`}>{quote} %</span>
        </div>
      </div>

      <div className="space-y-0.5">
        {angezeigte.map(t => {
          const warAnwesend = t.anwesenheiten.length > 0;
          const nummer      = trainings.indexOf(t) + 1;  // #1 = älteste Einheit

          return (
            <div key={t.id} className="flex items-center gap-3 py-1.5 border-b border-gray-50">
              <span className="text-[10px] text-gray-400 w-7 text-right shrink-0">{nummer}.</span>
              <span className="text-xs text-gray-500 shrink-0 w-28">
                {new Date(t.datum).toLocaleDateString("de-DE", {
                  weekday: "short", day: "2-digit", month: "2-digit", year: "2-digit",
                })}
              </span>
              {warAnwesend ? (
                <span className="text-xs font-semibold text-[#88BF72]">✓ Anwesend</span>
              ) : (
                <span className="text-xs text-red-400">✗ Fehlend</span>
              )}
            </div>
          );
        })}
      </div>

      {trainings.length > anzeigeLimit && (
        <button
          onClick={() => setAlleAnzeigen(v => !v)}
          className="mt-3 text-xs text-gray-400 hover:text-[#88BF72] transition-colors"
        >
          {alleAnzeigen
            ? "Weniger anzeigen"
            : `Alle ${trainings.length} Einheiten anzeigen ↓`}
        </button>
      )}
    </div>
  );
}

// =============================================================
// Andere Teams: Spiele und Trainingseinheiten in anderen Mannschaften
// =============================================================

function AndereTeams({ spielerId, spiele, trainings }: {
  spielerId: number;
  spiele:    AnderesTeilnahme[];
  trainings: AndereTrainingseinheit[];
}) {
  // Frühzeitig ausblenden wenn keine Daten vorhanden
  if (spiele.length === 0 && trainings.length === 0) return null;

  // Alle betroffenen Teams sammeln und sortieren
  const teamMap = new Map<number, { id: number; bezeichnung: string }>();
  for (const t of spiele)    teamMap.set(t.spiel.team.id, t.spiel.team);
  for (const t of trainings) teamMap.set(t.team.id, t.team);
  const teams = Array.from(teamMap.values()).sort((a, b) =>
    a.bezeichnung.localeCompare(b.bezeichnung, "de")
  );

  // Aufklapp-Zustand pro Team (standardmäßig alle aufgeklappt)
  const [offen, setOffen] = useState<Set<number>>(() => new Set(teams.map(t => t.id)));

  function toggleTeam(teamId: number) {
    setOffen(prev => {
      const n = new Set(prev);
      n.has(teamId) ? n.delete(teamId) : n.add(teamId);
      return n;
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
        In anderen Mannschaften
      </h2>

      <div className="space-y-3">
        {teams.map(team => {
          const teamSpiele    = spiele.filter(t => t.spiel.teamId === team.id);
          const teamTrainings = trainings.filter(t => t.teamId === team.id);
          const istOffen      = offen.has(team.id);

          return (
            <div key={team.id} className="border border-gray-100 rounded-lg overflow-hidden">

              {/* Team-Kopfzeile – Klick klappt auf/zu */}
              <button
                onClick={() => toggleTeam(team.id)}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-[#2D3A3B]">{team.bezeichnung}</span>
                  <span className="text-xs text-gray-400">
                    {teamSpiele.length > 0 && `${teamSpiele.length} Spiel${teamSpiele.length !== 1 ? "e" : ""}`}
                    {teamSpiele.length > 0 && teamTrainings.length > 0 && " · "}
                    {teamTrainings.length > 0 && `${teamTrainings.length} Trainingseinheit${teamTrainings.length !== 1 ? "en" : ""}`}
                  </span>
                </div>
                <span className="text-gray-400 text-xs">{istOffen ? "▲" : "▼"}</span>
              </button>

              {/* Aufgeklappter Inhalt */}
              {istOffen && (
                <div className="p-3 space-y-4">

                  {/* Spiele-Tabelle */}
                  {teamSpiele.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Spiele</p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-[10px] text-gray-400 uppercase tracking-wider border-b border-gray-100">
                              <th className="text-left py-1.5 px-2 font-semibold">Datum</th>
                              <th className="text-left py-1.5 px-2 font-semibold">Gegner</th>
                              <th className="text-center py-1.5 px-2 font-semibold">Ergebnis</th>
                              <th className="text-center py-1.5 px-2 font-semibold">Status</th>
                              <th className="text-center py-1.5 px-2 font-semibold">Min.</th>
                              <th className="text-center py-1.5 px-2 font-semibold">Tore</th>
                              <th className="text-center py-1.5 px-2 font-semibold">Vorl.</th>
                            </tr>
                          </thead>
                          <tbody>
                            {teamSpiele.map(({ spiel, einsatzStatus, einsatzMinuten }) => {
                              const eigen      = spiel.istHeimspiel ? spiel.toreHeim : spiel.toreGast;
                              const gegnerTore = spiel.istHeimspiel ? spiel.toreGast : spiel.toreHeim;
                              const gespielt   = spiel.toreHeim !== null;

                              // Einsatzstatus aufbereiten
                              const minuten  = einsatzMinuten ?? 0;
                              const status   = einsatzStatus === "STARTELF"          ? "startelf"
                                             : einsatzStatus === "BANK" && minuten > 0 ? "eingewechselt"
                                             : einsatzStatus === "BANK"               ? "bank"
                                             : null;
                              const statusLabel = status === "startelf"      ? "Startelf"
                                               : status === "eingewechselt" ? "Eingewechselt"
                                               : status === "bank"          ? "Bank"
                                               : "–";
                              const statusFarbe = status === "startelf"      ? "text-[#88BF72] font-semibold"
                                               : status === "eingewechselt" ? "text-amber-500"
                                               : "text-gray-400";

                              // Tendenz (nur wenn gespielt)
                              const tendenz = !gespielt ? null
                                           : eigen! > gegnerTore! ? "sieg"
                                           : eigen! < gegnerTore! ? "niederlage"
                                           : "unentschieden";
                              const ergebnisChip = tendenz === "sieg"       ? "bg-[#88BF72] text-white"
                                                 : tendenz === "niederlage" ? "bg-red-100 text-red-600"
                                                 : tendenz                  ? "bg-gray-100 text-gray-500"
                                                 : "";

                              const toreAnzahl    = spiel.tore.filter(t => t.spielerId === spielerId && !t.istEigentor).length;
                              const vorlagenAnzahl = spiel.tore.filter(t => t.vorlagenSpielerId === spielerId).length;

                              return (
                                <tr key={spiel.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                                  <td className="py-2 px-2 text-xs text-gray-500 whitespace-nowrap">
                                    {formatDatum(spiel.datum)}
                                  </td>
                                  <td className="py-2 px-2">
                                    <Link
                                      href={`/teams/${team.id}/spiele/${spiel.id}`}
                                      className="flex items-center gap-1.5 hover:text-[#88BF72] transition-colors"
                                    >
                                      <span className="font-medium text-[#2D3A3B] text-sm">{spiel.gegner}</span>
                                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${spiel.istHeimspiel ? "bg-[#88BF72]/15 text-[#88BF72]" : "bg-gray-100 text-gray-500"}`}>
                                        {spiel.istHeimspiel ? "H" : "A"}
                                      </span>
                                    </Link>
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    {gespielt ? (
                                      <span className="flex items-center justify-center gap-1.5">
                                        <span className={`text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center ${ergebnisChip}`}>
                                          {tendenz === "sieg" ? "S" : tendenz === "niederlage" ? "N" : "U"}
                                        </span>
                                        <span className="text-xs font-semibold text-gray-600">{eigen}:{gegnerTore}</span>
                                      </span>
                                    ) : (
                                      <span className="text-xs text-gray-300">–</span>
                                    )}
                                  </td>
                                  <td className={`py-2 px-2 text-center text-xs ${statusFarbe}`}>
                                    {statusLabel}
                                  </td>
                                  <td className="py-2 px-2 text-center text-xs text-gray-600">
                                    {status && minuten > 0 ? minuten : "–"}
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    {toreAnzahl > 0
                                      ? <span className="text-xs font-bold text-[#88BF72]">{toreAnzahl}</span>
                                      : <span className="text-xs text-gray-300">–</span>}
                                  </td>
                                  <td className="py-2 px-2 text-center">
                                    {vorlagenAnzahl > 0
                                      ? <span className="text-xs font-semibold text-gray-600">{vorlagenAnzahl}</span>
                                      : <span className="text-xs text-gray-300">–</span>}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Trainingseinheiten-Liste */}
                  {teamTrainings.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Trainingseinheiten</p>
                      <div className="space-y-0.5">
                        {teamTrainings.map(t => (
                          <Link
                            key={t.id}
                            href={`/teams/${t.teamId}/training/${t.id}`}
                            className="flex items-center gap-3 py-1.5 border-b border-gray-50 text-xs hover:bg-gray-50 transition-colors"
                          >
                            {/* Datum */}
                            <span className="text-gray-500 w-28 shrink-0">
                              {new Date(t.datum).toLocaleDateString("de-DE", {
                                weekday: "short", day: "2-digit", month: "2-digit", year: "2-digit",
                              })}
                            </span>
                            {/* Uhrzeit */}
                            <span className="text-gray-400 w-12 shrink-0">
                              {new Date(t.uhrzeit).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })} Uhr
                            </span>
                            {/* Dauer */}
                            <span className="text-gray-400 w-14 shrink-0">{t.dauerMinuten} Min.</span>
                            {/* Ort */}
                            <span className="text-gray-500 truncate">{t.ort}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}



function PflichtspieleToggle({ nurPflichtspiele, onChange }: {
  nurPflichtspiele: boolean;
  onChange: (wert: boolean) => void;
}) {
  return (
    <div className="flex text-xs rounded-lg border border-gray-200 overflow-hidden">
      <button
        onClick={() => onChange(true)}
        className={`px-3 py-1.5 transition-colors ${nurPflichtspiele ? "bg-[#88BF72] text-white font-medium" : "text-gray-500 hover:bg-gray-50"}`}
      >
        Pflichtspiele
      </button>
      <button
        onClick={() => onChange(false)}
        className={`px-3 py-1.5 border-l border-gray-200 transition-colors ${!nurPflichtspiele ? "bg-[#88BF72] text-white font-medium" : "text-gray-500 hover:bg-gray-50"}`}
      >
        Alle
      </button>
    </div>
  );
}
