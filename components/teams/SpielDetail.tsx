// =============================================================
// components/teams/SpielDetail.tsx – Detailansicht eines Spiels
// =============================================================
// Client Component: Stammdaten, Ergebnis, Kader, Tore, Platzverweise, Spielnotizen.

"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BestaetigenDialog } from "@/components/ui/bestaetigen-dialog";
import {
  spielBearbeiten,
  ergebnisSpeichern,
  torHinzufuegen,
  torBearbeiten,
  torEntfernen,
  platzverweisHinzufuegen,
  platzverweisBearbeiten,
  platzverweisEntfernen,
  spielNotizenSpeichern,
} from "@/app/(protected)/teams/[teamId]/spiele/actions";
import AufstellungsKarte from "@/components/teams/AufstellungsKarte";

// =============================================================
// Typen
// =============================================================

type MiniSpieler = { id: number; vorname: string; nachname: string; rueckennummer: number | null; hauptposition?: string | null };

type Auswechslung = {
  id: number;
  rausSpielerId: number;
  rausSpieler: MiniSpieler;
  reinSpielerId: number;
  reinSpieler: MiniSpieler;
  minute: number | null;
};

type Teilnahme = {
  spielerId: number;
  spieler: MiniSpieler;
  einsatzStatus: "STARTELF" | "BANK" | null;
  einsatzMinuten: number | null;
  positionX: number | null;
  positionY: number | null;
};

type Tor = {
  id: number;
  spielerId: number | null;
  spieler: MiniSpieler | null;
  vorlagenSpielerId: number | null;
  vorlagenSpieler: MiniSpieler | null;
  minute: number | null;
  standHeim: number | null;
  standGast: number | null;
  istEigentor: boolean;
};

type Platzverweis = {
  id: number;
  spielerId: number;
  spieler: MiniSpieler;
  minute: number | null;
  typ: "ROT" | "ROTGELB" | "ZEITSTRAFE";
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
  toreHeimHalbzeit: number | null;
  toreGastHalbzeit: number | null;
  notizen: string | null;
  spielNotizen: string | null;
  teilnahmen: Teilnahme[];
  tore: Tor[];
  platzverweise: Platzverweis[];
  auswechslungen: Auswechslung[];
};

type Props = {
  teamId: number;
  teamBezeichnung: string;
  spiel: Spiel;
  teamSpieler: MiniSpieler[];
  gastKandidaten: MiniSpieler[];
  kannSchreiben: boolean;
};

// =============================================================
// Hilfsfunktionen
// =============================================================

function uhrzeitFuerInput(date: Date): string {
  return new Date(date).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

function datumFuerInput(date: Date): string {
  return new Date(date).toISOString().split("T")[0];
}

function formatDatum(date: Date): string {
  return new Date(date).toLocaleDateString("de-DE", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric",
  });
}

function spielerName(s: MiniSpieler): string {
  return `${s.nachname}, ${s.vorname}`;
}

const PLATZVERWEIS_LABEL: Record<string, string> = {
  ROT:        "Rote Karte",
  ROTGELB:    "Gelb-Rote Karte",
  ZEITSTRAFE: "Zeitstrafe",
};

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

// URL-Erkennung und Rendering: findet URLs in gemischtem Text und macht sie klickbar
function renderMitLink(text: string): React.ReactNode {
  const urlMatch = text.match(/(https?:\/\/[^\s]+)/);
  if (!urlMatch) return text;
  const url = urlMatch[1];
  const idx = text.indexOf(url);
  const vor = text.slice(0, idx);
  const nach = text.slice(idx + url.length);
  return (
    <>
      {vor}
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-[#88BF72] hover:underline break-all">
        {url}
      </a>
      {nach}
    </>
  );
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function SpielDetail({ teamId, teamBezeichnung, spiel, teamSpieler, gastKandidaten, kannSchreiben }: Props) {
  // Nur Spieler die tatsächlich im Kader stehen (Startelf + Bank), inkl. Gastspieler
  const kaderSpieler = spiel.teilnahmen
    .filter(t => t.einsatzStatus === "STARTELF" || t.einsatzStatus === "BANK")
    .map(t => t.spieler)
    .sort((a, b) => a.nachname.localeCompare(b.nachname, "de") || a.vorname.localeCompare(b.vorname, "de"));

  return (
    <div className="space-y-6">

      {/* Breadcrumb */}
      <div className="text-sm text-gray-400">
        <Link href={`/teams/${teamId}/spiele`} className="hover:text-[#88BF72]">
          ← Spielübersicht
        </Link>
      </div>

      {/* Stammdaten */}
      <StammdatenKarte teamId={teamId} spiel={spiel} kannSchreiben={kannSchreiben} />

      {/* Ergebnis + Aufstellung nebeneinander (auf großen Bildschirmen) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ErgebnisKarte teamId={teamId} teamBezeichnung={teamBezeichnung} spiel={spiel} kannSchreiben={kannSchreiben} />

        {/* Aufstellung (Spielfeld + Ersatzbank + Pool per Drag & Drop) – nur Desktop */}
        <div className="hidden md:block">
          <AufstellungsKarte
            teamId={teamId}
            spielId={spiel.id}
            dauerMinuten={spiel.dauerMinuten}
            teamSpieler={teamSpieler}
            gastKandidaten={gastKandidaten}
            teilnahmen={spiel.teilnahmen}
            auswechslungen={spiel.auswechslungen}
            kannSchreiben={kannSchreiben}
          />
        </div>

        {/* Mobile: Hinweis statt Drag-&-Drop-Aufstellung */}
        <div className="md:hidden bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-sm text-gray-400">Die Aufstellung kann aktuell nur am Desktop bearbeitet werden.</p>
        </div>
      </div>

      {/* Tore */}
      <ToreKarte
        teamId={teamId}
        spiel={spiel}
        kaderSpieler={kaderSpieler}
        kannSchreiben={kannSchreiben}
      />

      {/* Platzverweise */}
      <PlatzverweiseKarte
        teamId={teamId}
        spiel={spiel}
        kaderSpieler={kaderSpieler}
        kannSchreiben={kannSchreiben}
      />

      {/* Spielnotizen */}
      <SpielNotizenKarte teamId={teamId} spiel={spiel} kannSchreiben={kannSchreiben} />
    </div>
  );
}

// =============================================================
// Stammdaten-Karte
// =============================================================

function StammdatenKarte({ teamId, spiel, kannSchreiben }: {
  teamId: number; spiel: Spiel; kannSchreiben: boolean;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [istHeimspiel, setIstHeimspiel] = useState(spiel.istHeimspiel);
  const [spielTyp, setSpielTyp] = useState(spiel.spielTyp);
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  function absenden(formData: FormData) {
    setFehler(null);
    formData.set("istHeimspiel", String(istHeimspiel));
    formData.set("spielTyp", spielTyp);
    startTransition(async () => {
      const ergebnis = await spielBearbeiten(spiel.id, teamId, formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else setBearbeiten(false);
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-[#2D3A3B] tracking-wide uppercase text-lg">
          {formatDatum(spiel.datum)}
        </h2>
        {kannSchreiben && !bearbeiten && (
          <Button variant="outline" size="sm" onClick={() => setBearbeiten(true)} className="text-xs">
            Bearbeiten
          </Button>
        )}
      </div>

      {bearbeiten ? (
        <form action={absenden} className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Datum</label>
              <input name="datum" type="date" required defaultValue={datumFuerInput(spiel.datum)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-44 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Anstoß</label>
              <input name="uhrzeit" type="time" required defaultValue={uhrzeitFuerInput(spiel.uhrzeit)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-36 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Dauer (Min.)</label>
              <input name="dauerMinuten" type="number" required defaultValue={spiel.dauerMinuten} min="1"
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-32 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
          </div>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1 flex-1 min-w-[12rem]">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Gegner</label>
              <input name="gegner" type="text" required defaultValue={spiel.gegner}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1 flex-1 min-w-[12rem]">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Ort / Platz</label>
              <input name="ort" type="text" required defaultValue={spiel.ort}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Spielort</label>
              <div className="flex rounded-lg border border-gray-300 overflow-hidden text-sm">
                <button type="button" onClick={() => setIstHeimspiel(true)}
                  className={`px-4 py-2 transition-colors ${istHeimspiel ? "bg-[#88BF72] text-white font-medium" : "text-gray-500 hover:bg-gray-50"}`}>
                  Heim
                </button>
                <button type="button" onClick={() => setIstHeimspiel(false)}
                  className={`px-4 py-2 transition-colors border-l border-gray-300 ${!istHeimspiel ? "bg-[#88BF72] text-white font-medium" : "text-gray-500 hover:bg-gray-50"}`}>
                  Auswärts
                </button>
              </div>
            </div>
          </div>
          {/* Spieltyp */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Spieltyp</label>
            <div className="flex flex-wrap gap-1.5">
              {(["MEISTERSCHAFT", "POKAL", "FREUNDSCHAFT", "SONSTIGES"] as const).map(t => (
                <button key={t} type="button" onClick={() => setSpielTyp(t)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border ${
                    spielTyp === t
                      ? "bg-[#88BF72] text-white border-[#88BF72]"
                      : "text-gray-500 border-gray-300 hover:border-[#88BF72]/50 hover:text-[#2D3A3B]"
                  }`}>
                  {SPIEL_TYP_LABEL[t]}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Notizen</label>
            <textarea name="notizen" rows={2} defaultValue={spiel.notizen ?? ""}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#88BF72] resize-none" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
              {isPending ? "Speichern..." : "Speichern"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setBearbeiten(false)} disabled={isPending}>Abbrechen</Button>
          </div>
          {fehler && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>}
        </form>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Anstoß</p>
            <p className="text-sm font-medium text-[#2D3A3B]">{uhrzeitFuerInput(spiel.uhrzeit)} Uhr</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Dauer</p>
            <p className="text-sm font-medium text-[#2D3A3B]">{spiel.dauerMinuten} Min.</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Gegner</p>
            <p className="text-sm font-medium text-[#2D3A3B]">{spiel.gegner}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Ort</p>
            <p className="text-sm font-medium text-[#2D3A3B]">{spiel.ort}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Spielort</p>
            <span className={`text-sm px-2 py-0.5 rounded-full font-medium ${
              spiel.istHeimspiel ? "bg-[#88BF72]/15 text-[#88BF72]" : "bg-gray-100 text-gray-500"
            }`}>
              {spiel.istHeimspiel ? "Heimspiel" : "Auswärtsspiel"}
            </span>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Spieltyp</p>
            <span className={`text-sm px-2 py-0.5 rounded-full font-medium ${SPIEL_TYP_FARBE[spiel.spielTyp]}`}>
              {SPIEL_TYP_LABEL[spiel.spielTyp]}
            </span>
          </div>
          {spiel.notizen && (
            <div className="col-span-full">
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Notizen</p>
              <p className="text-sm text-gray-600">{renderMitLink(spiel.notizen)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Ergebnis-Karte
// =============================================================

// Auf Modulebene definiert – verhindert Re-Mount bei jedem Render und damit Fokus-Verlust
function TorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      value={value}
      placeholder="–"
      onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-center font-semibold focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
    />
  );
}

function ErgebnisKarte({ teamId, teamBezeichnung, spiel, kannSchreiben }: {
  teamId: number; teamBezeichnung: string; spiel: Spiel; kannSchreiben: boolean;
}) {
  // Tore aus Sicht des eigenen Teams
  const initialEigen    = spiel.istHeimspiel ? spiel.toreHeim         : spiel.toreGast;
  const initialGegner   = spiel.istHeimspiel ? spiel.toreGast         : spiel.toreHeim;
  const initialEigenHz  = spiel.istHeimspiel ? spiel.toreHeimHalbzeit : spiel.toreGastHalbzeit;
  const initialGegnerHz = spiel.istHeimspiel ? spiel.toreGastHalbzeit : spiel.toreHeimHalbzeit;

  const [eigeneTore,  setEigeneTore]  = useState(initialEigen?.toString()    ?? "");
  const [gegnerTore,  setGegnerTore]  = useState(initialGegner?.toString()   ?? "");
  const [eigeneHz,    setEigeneHz]    = useState(initialEigenHz?.toString()  ?? "");
  const [gegnerHz,    setGegnerHz]    = useState(initialGegnerHz?.toString() ?? "");
  const [isPending, startTransition]  = useTransition();
  const [gespeichert, setGespeichert] = useState(false);

  const toInt = (s: string) => s === "" ? null : parseInt(s, 10);

  const geaendert =
    toInt(eigeneTore)  !== initialEigen    ||
    toInt(gegnerTore)  !== initialGegner   ||
    toInt(eigeneHz)    !== initialEigenHz  ||
    toInt(gegnerHz)    !== initialGegnerHz;

  function speichern() {
    const eigenInt  = toInt(eigeneTore);
    const gegnerInt = toInt(gegnerTore);
    const toreHeim = eigenInt === null || gegnerInt === null ? null
      : spiel.istHeimspiel ? eigenInt  : gegnerInt;
    const toreGast = eigenInt === null || gegnerInt === null ? null
      : spiel.istHeimspiel ? gegnerInt : eigenInt;

    const eigeneHzInt  = toInt(eigeneHz);
    const gegnerHzInt  = toInt(gegnerHz);
    const toreHeimHz = eigeneHzInt === null || gegnerHzInt === null ? null
      : spiel.istHeimspiel ? eigeneHzInt  : gegnerHzInt;
    const toreGastHz = eigeneHzInt === null || gegnerHzInt === null ? null
      : spiel.istHeimspiel ? gegnerHzInt : eigeneHzInt;

    startTransition(async () => {
      await ergebnisSpeichern(spiel.id, teamId, toreHeim, toreGast, toreHeimHz, toreGastHz);
      setGespeichert(true);
    });
  }

  const gespielt   = initialEigen   !== null && initialGegner   !== null;
  const hzGespielt = initialEigenHz !== null && initialGegnerHz !== null;
  const sieg       = gespielt && initialEigen!  > initialGegner!;
  const niederlage = gespielt && initialEigen!  < initialGegner!;

  // Bei Auswärtsspiel: Gastgeber links, eigenes Team rechts
  const linksName  = spiel.istHeimspiel ? teamBezeichnung : spiel.gegner;
  const rechtsName = spiel.istHeimspiel ? spiel.gegner    : teamBezeichnung;
  const linksTore  = gespielt ? (spiel.istHeimspiel ? initialEigen  : initialGegner) : null;
  const rechtsTore = gespielt ? (spiel.istHeimspiel ? initialGegner : initialEigen)  : null;
  const linksHz    = spiel.istHeimspiel ? initialEigenHz  : initialGegnerHz;
  const rechtsHz   = spiel.istHeimspiel ? initialGegnerHz : initialEigenHz;

  // Farben: grün = Sieg, rot = Niederlage — gebunden an das jeweilige Team
  const eigenFarbe  = sieg ? "text-[#88BF72]" : niederlage ? "text-red-500" : "text-[#2D3A3B]";
  const gegnerFarbe = niederlage ? "text-[#88BF72]" : sieg ? "text-red-500" : "text-[#2D3A3B]";
  const linksFarbe  = spiel.istHeimspiel ? eigenFarbe  : gegnerFarbe;
  const rechtsFarbe = spiel.istHeimspiel ? gegnerFarbe : eigenFarbe;

  // Eingabe-Werte und Setter konsistent mit der Anzeige-Reihenfolge
  const linksWert    = spiel.istHeimspiel ? eigeneTore : gegnerTore;
  const rechtsWert   = spiel.istHeimspiel ? gegnerTore : eigeneTore;
  const linksHzWert  = spiel.istHeimspiel ? eigeneHz   : gegnerHz;
  const rechtsHzWert = spiel.istHeimspiel ? gegnerHz   : eigeneHz;

  function setLinksWert(v: string)    { if (spiel.istHeimspiel) setEigeneTore(v); else setGegnerTore(v); setGespeichert(false); }
  function setRechtsWert(v: string)   { if (spiel.istHeimspiel) setGegnerTore(v); else setEigeneTore(v); setGespeichert(false); }
  function setLinksHzWert(v: string)  { if (spiel.istHeimspiel) setEigeneHz(v);   else setGegnerHz(v);   setGespeichert(false); }
  function setRechtsHzWert(v: string) { if (spiel.istHeimspiel) setGegnerHz(v);   else setEigeneHz(v);   setGespeichert(false); }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase mb-4">Ergebnis</h3>

      {/* Ergebnis-Anzeige: bei Auswärtsspiel Gastgeber links, eigenes Team rechts */}
      <div className="flex items-center justify-center gap-6 mb-2">
        <div className="text-center flex-1">
          <p className="text-xs font-semibold text-[#2D3A3B] uppercase tracking-wider mb-1 truncate">{linksName}</p>
          <p className={`text-5xl font-bold ${linksFarbe}`} style={{ fontFamily: "var(--font-oswald)" }}>
            {linksTore !== null ? linksTore : "–"}
          </p>
        </div>
        <p className="text-3xl text-gray-200 font-bold shrink-0 mt-5">:</p>
        <div className="text-center flex-1">
          <p className="text-xs font-semibold text-[#2D3A3B] uppercase tracking-wider mb-1 truncate">{rechtsName}</p>
          <p className={`text-5xl font-bold ${rechtsFarbe}`} style={{ fontFamily: "var(--font-oswald)" }}>
            {rechtsTore !== null ? rechtsTore : "–"}
          </p>
        </div>
      </div>

      {/* Halbzeit-Anzeige */}
      {hzGespielt ? (
        <p className="text-center text-xs text-gray-400 mb-5">
          Halbzeit: {linksHz}:{rechtsHz}
        </p>
      ) : <div className="mb-5" />}

      {/* Eingabe */}
      {kannSchreiben && (
        <div className="space-y-4">
          {/* Endstand */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Endstand</p>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <p className="text-xs font-medium text-[#2D3A3B] mb-1 truncate">{linksName}</p>
                <TorInput value={linksWert} onChange={setLinksWert} />
              </div>
              <span className="text-gray-300 font-bold pb-2">:</span>
              <div className="flex-1">
                <p className="text-xs font-medium text-[#2D3A3B] mb-1 truncate">{rechtsName}</p>
                <TorInput value={rechtsWert} onChange={setRechtsWert} />
              </div>
            </div>
          </div>

          {/* Halbzeit */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Halbzeit (optional)</p>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <p className="text-xs font-medium text-[#2D3A3B] mb-1 truncate">{linksName}</p>
                <TorInput value={linksHzWert} onChange={setLinksHzWert} />
              </div>
              <span className="text-gray-300 font-bold pb-2">:</span>
              <div className="flex-1">
                <p className="text-xs font-medium text-[#2D3A3B] mb-1 truncate">{rechtsName}</p>
                <TorInput value={rechtsHzWert} onChange={setRechtsHzWert} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <Button
              onClick={speichern}
              disabled={isPending || !geaendert}
              className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
            >
              {isPending ? "Speichern..." : "Ergebnis speichern"}
            </Button>
            {gespeichert && !geaendert && (
              <span className="text-sm text-[#88BF72]">✓ Gespeichert</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================
// Tore-Karte
// =============================================================

function ToreKarte({ teamId, spiel, kaderSpieler, kannSchreiben }: {
  teamId: number; spiel: Spiel; kaderSpieler: MiniSpieler[]; kannSchreiben: boolean;
}) {
  const [zeigeFormular, setZeigeFormular] = useState(false);
  const [istEigentor, setIstEigentor]     = useState(false);
  const [spielerId, setSpielerId]         = useState("");
  const [vorlagenId, setVorlagenId]       = useState("");
  const [minute, setMinute]               = useState("");
  const [standHeim, setStandHeim]         = useState("");
  const [standGast, setStandGast]         = useState("");
  const [fehler, setFehler]               = useState<string | null>(null);
  const [isPending, startTransition]      = useTransition();

  function formularZuruecksetzen() {
    setIstEigentor(false); setSpielerId(""); setVorlagenId(""); setMinute("");
    setStandHeim(""); setStandGast(""); setFehler(null); setZeigeFormular(false);
  }

  function torHinzufuegenSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!istEigentor && !spielerId) { setFehler("Bitte einen Torschützen auswählen."); return; }
    setFehler(null);
    const formData = new FormData();
    formData.set("istEigentor", String(istEigentor));
    if (!istEigentor && spielerId) formData.set("spielerId", spielerId);
    if (!istEigentor && vorlagenId) formData.set("vorlagenSpielerId", vorlagenId);
    if (minute) formData.set("minute", minute);
    if (standHeim) formData.set("standHeim", standHeim);
    if (standGast) formData.set("standGast", standGast);
    startTransition(async () => {
      const ergebnis = await torHinzufuegen(spiel.id, teamId, formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else formularZuruecksetzen();
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase">Tore</h3>
          <p className="text-xs text-gray-400 mt-0.5">{spiel.tore.length} erfasst</p>
        </div>
        {kannSchreiben && !zeigeFormular && (
          <button onClick={() => setZeigeFormular(true)}
            className="text-xs text-[#88BF72] hover:text-[#76aa61] font-medium">
            + Tor hinzufügen
          </button>
        )}
      </div>

      {/* Tor-Liste */}
      {spiel.tore.length > 0 && (
        <div className="space-y-1 mb-4">
          {spiel.tore.map((tor) => (
            <TorZeile key={tor.id} tor={tor} teamId={teamId} spielId={spiel.id}
              teamSpieler={kaderSpieler} istHeimspiel={spiel.istHeimspiel} kannSchreiben={kannSchreiben} />
          ))}
        </div>
      )}
      {spiel.tore.length === 0 && !zeigeFormular && (
        <p className="text-sm text-gray-400 mb-3">Noch keine Tore erfasst.</p>
      )}

      {/* Tor-Formular */}
      {zeigeFormular && (
        <form onSubmit={torHinzufuegenSubmit} className="border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-3">
          {/* Eigentor-Toggle */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => { setIstEigentor(v => !v); setSpielerId(""); setVorlagenId(""); }}
              className={`relative inline-flex h-5 w-9 rounded-full border-2 border-transparent transition-colors ${
                istEigentor ? "bg-[#88BF72]" : "bg-gray-200"
              }`}
            >
              <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                istEigentor ? "translate-x-4" : "translate-x-0"
              }`} />
            </button>
            <span className="text-sm text-gray-600">Eigentor des Gegners</span>
          </div>

          {!istEigentor && (
            <div className="flex flex-wrap gap-3">
              {/* Torschütze */}
              <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Torschütze *</label>
                <select value={spielerId} onChange={e => setSpielerId(e.target.value)} required={!istEigentor}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]">
                  <option value="">– Spieler auswählen –</option>
                  {kaderSpieler.map(s => (
                    <option key={s.id} value={s.id}>{spielerName(s)}</option>
                  ))}
                </select>
              </div>
              {/* Vorlage */}
              <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Vorlage (optional)</label>
                <select value={vorlagenId} onChange={e => setVorlagenId(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]">
                  <option value="">– keine –</option>
                  {kaderSpieler.filter(s => s.id.toString() !== spielerId).map(s => (
                    <option key={s.id} value={s.id}>{spielerName(s)}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Minute + Zwischenstand – items-end damit Inputs trotz unterschiedlicher Labelzeilen bündig sind */}
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1 w-32">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Minute (optional)</label>
              <input type="number" min="1" max="999" value={minute} onChange={e => setMinute(e.target.value)}
                placeholder="z.B. 23"
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>

            {/* Zwischenstand nach dem Tor */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Zwischenstand (optional)</label>
              <div className="flex items-center gap-1">
                <input type="number" min="0" max="99" value={standHeim} onChange={e => setStandHeim(e.target.value)}
                  placeholder="Heim"
                  className="border border-gray-300 rounded-lg px-2 py-2 text-sm w-20 text-center focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
                <span className="text-gray-400 font-bold">:</span>
                <input type="number" min="0" max="99" value={standGast} onChange={e => setStandGast(e.target.value)}
                  placeholder="Gast"
                  className="border border-gray-300 rounded-lg px-2 py-2 text-sm w-20 text-center focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
              </div>
            </div>
          </div>

          {fehler && <p className="text-xs text-red-600">{fehler}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white text-xs h-8">
              {isPending ? "Speichern..." : "Tor speichern"}
            </Button>
            <Button type="button" variant="outline" onClick={formularZuruecksetzen} className="text-xs h-8">Abbrechen</Button>
          </div>
        </form>
      )}
    </div>
  );
}

// Einzelne Tor-Zeile mit Bearbeiten- und Löschen-Funktion
function TorZeile({ tor, teamId, spielId, teamSpieler, istHeimspiel, kannSchreiben }: {
  tor: Tor; teamId: number; spielId: number; teamSpieler: MiniSpieler[];
  istHeimspiel: boolean; kannSchreiben: boolean;
}) {
  const [zuLoeschen, setZuLoeschen]  = useState(false);
  const [bearbeiten, setBearbeiten]  = useState(false);
  const [isPending, startTransition] = useTransition();

  // Edit-Formular State – wird beim Öffnen aus `tor` befüllt
  const [editEigentor,   setEditEigentor]   = useState(false);
  const [editSpielerId,  setEditSpielerId]  = useState("");
  const [editVorlagenId, setEditVorlagenId] = useState("");
  const [editMinute,     setEditMinute]     = useState("");
  const [editStandHeim,  setEditStandHeim]  = useState("");
  const [editStandGast,  setEditStandGast]  = useState("");
  const [editFehler,     setEditFehler]     = useState<string | null>(null);

  function editOeffnen() {
    setEditEigentor(tor.istEigentor);
    setEditSpielerId(tor.spielerId?.toString() ?? "");
    setEditVorlagenId(tor.vorlagenSpielerId?.toString() ?? "");
    setEditMinute(tor.minute?.toString() ?? "");
    // standHeim/standGast: 0 ist ein gültiger Wert → toString() liefert "0"
    setEditStandHeim(tor.standHeim !== null ? String(tor.standHeim) : "");
    setEditStandGast(tor.standGast !== null ? String(tor.standGast) : "");
    setEditFehler(null);
    setBearbeiten(true);
  }

  function editAbbrechen() {
    setBearbeiten(false);
    setEditFehler(null);
  }

  function editSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editEigentor && !editSpielerId) { setEditFehler("Bitte einen Torschützen auswählen."); return; }
    setEditFehler(null);
    const formData = new FormData();
    formData.set("istEigentor", String(editEigentor));
    if (!editEigentor && editSpielerId) formData.set("spielerId", editSpielerId);
    if (!editEigentor && editVorlagenId) formData.set("vorlagenSpielerId", editVorlagenId);
    formData.set("minute",    editMinute);
    formData.set("standHeim", editStandHeim);
    formData.set("standGast", editStandGast);
    startTransition(async () => {
      const ergebnis = await torBearbeiten(tor.id, teamId, spielId, formData);
      if (ergebnis?.fehler) setEditFehler(ergebnis.fehler);
      else setBearbeiten(false);
    });
  }

  // Zwischenstand immer als Heim:Gast anzeigen
  const zeigeStand = tor.standHeim !== null && tor.standGast !== null;

  return (
    <>
      {/* ---- Anzeigezeile ---- */}
      {!bearbeiten && (
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50">
          <span className="text-xs font-bold text-[#88BF72] min-w-[2rem] shrink-0">
            {tor.minute ? `${tor.minute}'` : "–'"}
          </span>
          {zeigeStand && (
            <span className="text-xs font-semibold bg-[#2D3A3B] text-white px-2 py-0.5 rounded-full shrink-0">
              {tor.standHeim}:{tor.standGast}
            </span>
          )}
          <div className="flex-1 min-w-0">
            {tor.istEigentor ? (
              <span className="text-sm text-gray-500 italic">Eigentor (Gegner)</span>
            ) : (
              <span className="text-sm text-[#2D3A3B] font-medium">
                {tor.spieler ? spielerName(tor.spieler) : "–"}
              </span>
            )}
            {tor.vorlagenSpieler && (
              <span className="text-xs text-gray-400 ml-2">
                ({spielerName(tor.vorlagenSpieler)})
              </span>
            )}
          </div>
          {kannSchreiben && (
            <div className="flex gap-1 shrink-0">
              <button onClick={editOeffnen}
                className="text-gray-300 hover:text-[#88BF72] transition-colors p-1 rounded text-xs" title="Tor bearbeiten">
                ✎
              </button>
              <button onClick={() => setZuLoeschen(true)}
                className="text-red-300 hover:text-red-500 transition-colors p-1 rounded text-xs" title="Tor entfernen">
                ✕
              </button>
            </div>
          )}
        </div>
      )}

      {/* ---- Bearbeiten-Formular (inline) ---- */}
      {bearbeiten && (
        <form onSubmit={editSubmit} className="border border-[#88BF72]/40 rounded-xl p-4 bg-gray-50 space-y-3">

          {/* Eigentor-Toggle */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => { setEditEigentor(v => !v); setEditSpielerId(""); setEditVorlagenId(""); }}
              className={`relative inline-flex h-5 w-9 rounded-full border-2 border-transparent transition-colors ${
                editEigentor ? "bg-[#88BF72]" : "bg-gray-200"
              }`}
            >
              <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                editEigentor ? "translate-x-4" : "translate-x-0"
              }`} />
            </button>
            <span className="text-sm text-gray-600">Eigentor des Gegners</span>
          </div>

          {!editEigentor && (
            <div className="flex flex-wrap gap-3">
              <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Torschütze *</label>
                <select value={editSpielerId} onChange={e => setEditSpielerId(e.target.value)} required={!editEigentor}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]">
                  <option value="">– Spieler auswählen –</option>
                  {teamSpieler.map(s => <option key={s.id} value={s.id}>{spielerName(s)}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Vorlage (optional)</label>
                <select value={editVorlagenId} onChange={e => setEditVorlagenId(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]">
                  <option value="">– keine –</option>
                  {teamSpieler.filter(s => s.id.toString() !== editSpielerId).map(s => (
                    <option key={s.id} value={s.id}>{spielerName(s)}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1 w-32">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Minute (optional)</label>
              <input type="number" min="1" max="999" value={editMinute} onChange={e => setEditMinute(e.target.value)}
                placeholder="z.B. 23"
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Zwischenstand (optional)</label>
              <div className="flex items-center gap-1">
                <input type="number" min="0" max="99" value={editStandHeim} onChange={e => setEditStandHeim(e.target.value)}
                  placeholder="Heim"
                  className="border border-gray-300 rounded-lg px-2 py-2 text-sm w-20 text-center focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
                <span className="text-gray-400 font-bold">:</span>
                <input type="number" min="0" max="99" value={editStandGast} onChange={e => setEditStandGast(e.target.value)}
                  placeholder="Gast"
                  className="border border-gray-300 rounded-lg px-2 py-2 text-sm w-20 text-center focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
              </div>
            </div>
          </div>

          {editFehler && <p className="text-xs text-red-600">{editFehler}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white text-xs h-8">
              {isPending ? "Speichern..." : "Änderungen speichern"}
            </Button>
            <Button type="button" variant="outline" onClick={editAbbrechen} disabled={isPending} className="text-xs h-8">
              Abbrechen
            </Button>
          </div>
        </form>
      )}

      {/* Löschen-Dialog */}
      <BestaetigenDialog
        titel="Tor entfernen?"
        beschreibung="Dieser Tor-Eintrag wird dauerhaft gelöscht."
        open={zuLoeschen}
        onOpenChange={(o) => { if (!o) setZuLoeschen(false); }}
        onBestaetigen={() => startTransition(async () => {
          await torEntfernen(tor.id, teamId, spielId);
          setZuLoeschen(false);
        })}
        isPending={isPending}
        bestaetigenText="Entfernen"
      />
    </>
  );
}

// =============================================================
// Platzverweise-Karte
// =============================================================

function PlatzverweiseKarte({ teamId, spiel, kaderSpieler, kannSchreiben }: {
  teamId: number; spiel: Spiel; kaderSpieler: MiniSpieler[]; kannSchreiben: boolean;
}) {
  const [zeigeFormular, setZeigeFormular] = useState(false);
  const [spielerId, setSpielerId]         = useState("");
  const [typ, setTyp]                     = useState<"ROT" | "ROTGELB" | "ZEITSTRAFE">("ROT");
  const [minute, setMinute]               = useState("");
  const [fehler, setFehler]               = useState<string | null>(null);
  const [isPending, startTransition]      = useTransition();

  function formularZuruecksetzen() {
    setSpielerId(""); setTyp("ROT"); setMinute(""); setFehler(null); setZeigeFormular(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!spielerId) { setFehler("Bitte einen Spieler auswählen."); return; }
    setFehler(null);
    const formData = new FormData();
    formData.set("spielerId", spielerId);
    formData.set("typ", typ);
    if (minute) formData.set("minute", minute);
    startTransition(async () => {
      const ergebnis = await platzverweisHinzufuegen(spiel.id, teamId, formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else formularZuruecksetzen();
    });
  }

  const typFarbe: Record<string, string> = {
    ROT:        "bg-red-100 text-red-700",
    ROTGELB:    "bg-orange-100 text-orange-700",
    ZEITSTRAFE: "bg-yellow-100 text-yellow-700",
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase">Platzverweise</h3>
          <p className="text-xs text-gray-400 mt-0.5">{spiel.platzverweise.length} erfasst</p>
        </div>
        {kannSchreiben && !zeigeFormular && (
          <button onClick={() => setZeigeFormular(true)}
            className="text-xs text-[#88BF72] hover:text-[#76aa61] font-medium">
            + Hinzufügen
          </button>
        )}
      </div>

      {/* Liste */}
      {spiel.platzverweise.length > 0 && (
        <div className="space-y-1 mb-4">
          {spiel.platzverweise.map((pv) => (
            <PlatzverweisZeile key={pv.id} pv={pv} teamId={teamId} spielId={spiel.id}
              kaderSpieler={kaderSpieler} kannSchreiben={kannSchreiben} typFarbe={typFarbe} />
          ))}
        </div>
      )}
      {spiel.platzverweise.length === 0 && !zeigeFormular && (
        <p className="text-sm text-gray-400 mb-3">Keine Platzverweise erfasst.</p>
      )}

      {/* Formular */}
      {zeigeFormular && (
        <form onSubmit={submit} className="border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-3">
          <div className="flex flex-wrap gap-3 items-end">
            {/* Spieler */}
            <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Spieler *</label>
              <select value={spielerId} onChange={e => setSpielerId(e.target.value)} required
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]">
                <option value="">– Spieler auswählen –</option>
                {kaderSpieler.map(s => <option key={s.id} value={s.id}>{spielerName(s)}</option>)}
              </select>
            </div>
            {/* Typ */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Typ *</label>
              <div className="flex rounded-lg border border-gray-300 overflow-hidden text-xs">
                {(["ROT", "ROTGELB", "ZEITSTRAFE"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setTyp(t)}
                    className={`px-3 py-2 transition-colors border-r border-gray-300 last:border-r-0 ${
                      typ === t ? "bg-[#88BF72] text-white font-medium" : "text-gray-500 hover:bg-gray-50"
                    }`}>
                    {PLATZVERWEIS_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
            {/* Minute */}
            <div className="flex flex-col gap-1 w-32">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Minute (optional)</label>
              <input type="number" min="1" max="999" value={minute} onChange={e => setMinute(e.target.value)}
                placeholder="z.B. 67"
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
          </div>

          {fehler && <p className="text-xs text-red-600">{fehler}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white text-xs h-8">
              {isPending ? "Speichern..." : "Speichern"}
            </Button>
            <Button type="button" variant="outline" onClick={formularZuruecksetzen} className="text-xs h-8">Abbrechen</Button>
          </div>
        </form>
      )}
    </div>
  );
}

// Einzelne Platzverweis-Zeile mit Bearbeiten- und Löschen-Funktion
function PlatzverweisZeile({ pv, teamId, spielId, kaderSpieler, kannSchreiben, typFarbe }: {
  pv: Platzverweis; teamId: number; spielId: number; kaderSpieler: MiniSpieler[];
  kannSchreiben: boolean; typFarbe: Record<string, string>;
}) {
  const [zuLoeschen, setZuLoeschen]  = useState(false);
  const [bearbeiten, setBearbeiten]  = useState(false);
  const [isPending, startTransition] = useTransition();

  // Edit-Formular State
  const [editSpielerId, setEditSpielerId] = useState("");
  const [editTyp,       setEditTyp]       = useState<"ROT" | "ROTGELB" | "ZEITSTRAFE">("ROT");
  const [editMinute,    setEditMinute]    = useState("");
  const [editFehler,    setEditFehler]    = useState<string | null>(null);

  function editOeffnen() {
    setEditSpielerId(pv.spielerId.toString());
    setEditTyp(pv.typ);
    setEditMinute(pv.minute?.toString() ?? "");
    setEditFehler(null);
    setBearbeiten(true);
  }

  function editAbbrechen() {
    setBearbeiten(false);
    setEditFehler(null);
  }

  function editSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editSpielerId) { setEditFehler("Bitte einen Spieler auswählen."); return; }
    setEditFehler(null);
    const formData = new FormData();
    formData.set("spielerId", editSpielerId);
    formData.set("typ",       editTyp);
    formData.set("minute",    editMinute);
    startTransition(async () => {
      const ergebnis = await platzverweisBearbeiten(pv.id, teamId, spielId, formData);
      if (ergebnis?.fehler) setEditFehler(ergebnis.fehler);
      else setBearbeiten(false);
    });
  }

  return (
    <>
      {/* ---- Anzeigezeile ---- */}
      {!bearbeiten && (
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50">
          <span className="text-xs font-bold text-[#88BF72] min-w-[2rem] shrink-0">
            {pv.minute ? `${pv.minute}'` : "–'"}
          </span>
          <span className="text-sm text-[#2D3A3B] font-medium flex-1">{spielerName(pv.spieler)}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${typFarbe[pv.typ]}`}>
            {PLATZVERWEIS_LABEL[pv.typ]}
          </span>
          {kannSchreiben && (
            <div className="flex gap-1 shrink-0">
              <button onClick={editOeffnen}
                className="text-gray-300 hover:text-[#88BF72] transition-colors p-1 rounded text-xs" title="Platzverweis bearbeiten">
                ✎
              </button>
              <button onClick={() => setZuLoeschen(true)}
                className="text-red-300 hover:text-red-500 transition-colors p-1 rounded text-xs" title="Platzverweis entfernen">
                ✕
              </button>
            </div>
          )}
        </div>
      )}

      {/* ---- Bearbeiten-Formular (inline) ---- */}
      {bearbeiten && (
        <form onSubmit={editSubmit} className="border border-[#88BF72]/40 rounded-xl p-4 bg-gray-50 space-y-3">
          <div className="flex flex-wrap gap-3 items-end">
            {/* Spieler */}
            <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Spieler *</label>
              <select value={editSpielerId} onChange={e => setEditSpielerId(e.target.value)} required
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]">
                <option value="">– Spieler auswählen –</option>
                {kaderSpieler.map(s => <option key={s.id} value={s.id}>{spielerName(s)}</option>)}
              </select>
            </div>
            {/* Typ */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Typ *</label>
              <div className="flex rounded-lg border border-gray-300 overflow-hidden text-xs">
                {(["ROT", "ROTGELB", "ZEITSTRAFE"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setEditTyp(t)}
                    className={`px-3 py-2 transition-colors border-r border-gray-300 last:border-r-0 ${
                      editTyp === t ? "bg-[#88BF72] text-white font-medium" : "text-gray-500 hover:bg-gray-50"
                    }`}>
                    {PLATZVERWEIS_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
            {/* Minute */}
            <div className="flex flex-col gap-1 w-32">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Minute (optional)</label>
              <input type="number" min="1" max="999" value={editMinute} onChange={e => setEditMinute(e.target.value)}
                placeholder="z.B. 67"
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
          </div>

          {editFehler && <p className="text-xs text-red-600">{editFehler}</p>}

          <div className="flex gap-2">
            <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white text-xs h-8">
              {isPending ? "Speichern..." : "Änderungen speichern"}
            </Button>
            <Button type="button" variant="outline" onClick={editAbbrechen} disabled={isPending} className="text-xs h-8">
              Abbrechen
            </Button>
          </div>
        </form>
      )}

      {/* Löschen-Dialog */}
      <BestaetigenDialog
        titel="Platzverweis entfernen?"
        beschreibung="Dieser Eintrag wird dauerhaft gelöscht."
        open={zuLoeschen}
        onOpenChange={(o) => { if (!o) setZuLoeschen(false); }}
        onBestaetigen={() => startTransition(async () => {
          await platzverweisEntfernen(pv.id, teamId, spielId);
          setZuLoeschen(false);
        })}
        isPending={isPending}
        bestaetigenText="Entfernen"
      />
    </>
  );
}

// =============================================================
// Spielnotizen-Karte
// =============================================================

function SpielNotizenKarte({ teamId, spiel, kannSchreiben }: {
  teamId: number; spiel: Spiel; kannSchreiben: boolean;
}) {
  const [text, setText]               = useState(spiel.spielNotizen ?? "");
  const [isPending, startTransition]  = useTransition();
  const [gespeichert, setGespeichert] = useState(false);

  const geaendert = text !== (spiel.spielNotizen ?? "");

  function speichern() {
    startTransition(async () => {
      await spielNotizenSpeichern(spiel.id, teamId, text.trim() || null);
      setGespeichert(true);
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase mb-4">Spielnotizen</h3>

      {kannSchreiben ? (
        <div className="space-y-3">
          <textarea
            value={text}
            onChange={e => { setText(e.target.value); setGespeichert(false); }}
            rows={5}
            placeholder="Notizen zum Spielverlauf, Beobachtungen, taktische Hinweise …"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72] resize-none"
          />
          <div className="flex items-center gap-3">
            <Button
              onClick={speichern}
              disabled={isPending || !geaendert}
              className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
            >
              {isPending ? "Speichern..." : "Notizen speichern"}
            </Button>
            {gespeichert && !geaendert && (
              <span className="text-sm text-[#88BF72]">✓ Gespeichert</span>
            )}
          </div>
        </div>
      ) : (
        spiel.spielNotizen ? (
          <p className="text-sm text-gray-600 whitespace-pre-wrap">{spiel.spielNotizen}</p>
        ) : (
          <p className="text-sm text-gray-400">Keine Spielnotizen vorhanden.</p>
        )
      )}
    </div>
  );
}
