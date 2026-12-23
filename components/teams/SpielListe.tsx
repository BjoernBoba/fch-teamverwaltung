// =============================================================
// components/teams/SpielListe.tsx – Übersicht aller Spiele eines Teams
// =============================================================
// Client Component: Neu-Formular, Anstehende / Vergangene Spiele getrennt.

"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { BestaetigenDialog } from "@/components/ui/bestaetigen-dialog";
import { spielAnlegen, spielLoeschen } from "@/app/(protected)/teams/[teamId]/spiele/actions";

// =============================================================
// Typen
// =============================================================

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
  notizen: string | null;
  _count: { tore: number; teilnahmen: number };
};

type Props = {
  teamId: number;
  spiele: Spiel[];
  kannSchreiben: boolean;
};

// =============================================================
// Hilfsfunktionen
// =============================================================

function formatDatum(date: Date): string {
  return new Date(date).toLocaleDateString("de-DE", {
    weekday: "short", day: "2-digit", month: "2-digit", year: "numeric",
  });
}

function formatUhrzeit(date: Date): string {
  return new Date(date).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

function formatKurzdatum(date: Date): string {
  return new Date(date).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
}

// Lokales Datum als YYYY-MM-DD für Datumsvergleiche
function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const t = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${t}`;
}

function heuteKey(): string {
  return localDateKey(new Date());
}

// URL-Erkennung: prüft ob der Text irgendwo eine URL enthält
function istUrl(text: string): boolean {
  return /^https?:\/\/.+/.test(text.trim());
}

// Gibt die erste URL im Text zurück (oder null)
function extrahiereUrl(text: string): string | null {
  const m = text.match(/(https?:\/\/[^\s]+)/);
  return m ? m[1] : null;
}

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

// Ergebnis aus Sicht des eigenen Teams formatieren
function ergebnisText(spiel: Spiel): string {
  if (spiel.toreHeim === null || spiel.toreGast === null) return "–";
  // Bei Heimspiel: toreHeim = eigene Tore, toreGast = Gegner
  // Bei Auswärtsspiel: toreGast = eigene Tore, toreHeim = Gegner
  const eigen  = spiel.istHeimspiel ? spiel.toreHeim : spiel.toreGast;
  const gegner = spiel.istHeimspiel ? spiel.toreGast : spiel.toreHeim;
  return `${eigen}:${gegner}`;
}

// Ergebnis-Tendenz aus Sicht des eigenen Teams
function ergebnisTendenz(spiel: Spiel): "sieg" | "unentschieden" | "niederlage" | null {
  if (spiel.toreHeim === null || spiel.toreGast === null) return null;
  const eigen  = spiel.istHeimspiel ? spiel.toreHeim : spiel.toreGast;
  const gegner = spiel.istHeimspiel ? spiel.toreGast : spiel.toreHeim;
  if (eigen > gegner) return "sieg";
  if (eigen < gegner) return "niederlage";
  return "unentschieden";
}

// =============================================================
// Hauptkomponente
// =============================================================

export default function SpielListe({ teamId, spiele, kannSchreiben }: Props) {
  const [zeigeFormular, setZeigeFormular] = useState(false);

  // ---------------------------------------------------------------
  // Filterzustand
  // ---------------------------------------------------------------
  const [filterVon, setFilterVon]                       = useState("");
  const [filterBis, setFilterBis]                       = useState("");
  const [filterSpielTypen, setFilterSpielTypen]         = useState<Set<string>>(new Set());
  const [filterHeimAuswaerts, setFilterHeimAuswaerts]   = useState<"alle" | "heim" | "auswaerts">("alle");

  const heute = heuteKey();

  // Gefilterte Spiele (Basis für anstehende/vergangene)
  const gefilterteSpiele = spiele.filter(s => {
    if (filterVon && localDateKey(s.datum) < filterVon) return false;
    if (filterBis && localDateKey(s.datum) > filterBis) return false;
    if (filterSpielTypen.size > 0 && !filterSpielTypen.has(s.spielTyp)) return false;
    if (filterHeimAuswaerts === "heim"      && !s.istHeimspiel) return false;
    if (filterHeimAuswaerts === "auswaerts" &&  s.istHeimspiel) return false;
    return true;
  });

  const hatAktiveFilter =
    filterVon !== "" || filterBis !== "" ||
    filterSpielTypen.size > 0 || filterHeimAuswaerts !== "alle";

  function alleFilterZuruecksetzen() {
    setFilterVon("");
    setFilterBis("");
    setFilterSpielTypen(new Set());
    setFilterHeimAuswaerts("alle");
  }

  // Spiele aufteilen: anstehende (heute oder später) vs. vergangene (vor heute)
  const anstehende = gefilterteSpiele.filter(s => localDateKey(s.datum) >= heute);
  const vergangene = gefilterteSpiele.filter(s => localDateKey(s.datum) < heute).reverse(); // neueste zuerst

  return (
    <div className="space-y-6">

      {/* Aktionsleiste */}
      {kannSchreiben && (
        <div className="flex gap-3">
          <Button
            onClick={() => setZeigeFormular(!zeigeFormular)}
            className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
          >
            {zeigeFormular ? "Abbrechen" : "+ Neues Spiel"}
          </Button>
        </div>
      )}

      {/* Formular: Neues Spiel anlegen */}
      {zeigeFormular && (
        <NeuesSpielFormular teamId={teamId} onErfolg={() => setZeigeFormular(false)} />
      )}

      {/* Filterleiste – nur anzeigen wenn Spiele vorhanden */}
      {spiele.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex flex-wrap items-center gap-3">

            {/* Datumsfilter */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Von:</span>
              <input
                type="date"
                value={filterVon}
                onChange={e => setFilterVon(e.target.value)}
                className="border border-gray-300 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Bis:</span>
              <input
                type="date"
                value={filterBis}
                onChange={e => setFilterBis(e.target.value)}
                className="border border-gray-300 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
              />
            </div>

            {/* Spieltyp-Checkbox-Dropdown */}
            <SpielTypDropdown
              ausgewaehlt={filterSpielTypen}
              onToggle={typ => setFilterSpielTypen(prev => {
                const n = new Set(prev);
                n.has(typ) ? n.delete(typ) : n.add(typ);
                return n;
              })}
            />

            {/* Heim / Auswärts Toggle */}
            <div className="flex rounded-lg border border-gray-300 overflow-hidden text-xs">
              {(["alle", "heim", "auswaerts"] as const).map((v, i) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setFilterHeimAuswaerts(v)}
                  className={`px-3 py-1.5 transition-colors ${
                    filterHeimAuswaerts === v
                      ? "bg-[#88BF72] text-white font-medium"
                      : "text-gray-500 hover:bg-gray-50"
                  } ${i > 0 ? "border-l border-gray-300" : ""}`}
                >
                  {v === "alle" ? "Alle" : v === "heim" ? "Heim" : "Auswärts"}
                </button>
              ))}
            </div>

            {/* Filter zurücksetzen */}
            {hatAktiveFilter && (
              <button
                onClick={alleFilterZuruecksetzen}
                className="text-xs text-gray-400 hover:text-red-500 transition-colors"
              >
                × Filter zurücksetzen
              </button>
            )}
          </div>
        </div>
      )}

      {/* Trefferanzahl bei aktiven Filtern */}
      {hatAktiveFilter && gefilterteSpiele.length > 0 && (
        <p className="text-xs text-gray-400">
          {gefilterteSpiele.length} von {spiele.length} Spielen
        </p>
      )}

      {/* Leerzustand: keine Spiele erfasst */}
      {spiele.length === 0 && !zeigeFormular && (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Noch keine Spiele erfasst.
        </div>
      )}

      {/* Leerzustand: Spiele vorhanden, aber alle rausgefiltert */}
      {spiele.length > 0 && gefilterteSpiele.length === 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Keine Spiele für die gewählten Filter gefunden.
        </div>
      )}

      {/* Anstehende Spiele */}
      {anstehende.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-3 mb-3">
            <h2 className="text-sm font-bold text-[#2D3A3B] uppercase tracking-wider shrink-0">
              Anstehende Spiele
            </h2>
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400 shrink-0">{anstehende.length}</span>
          </div>
          {anstehende.map(spiel => (
            <SpielKarte
              key={spiel.id}
              spiel={spiel}
              teamId={teamId}
              kannSchreiben={kannSchreiben}
            />
          ))}
        </section>
      )}

      {/* Vergangene Spiele */}
      {vergangene.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center gap-3 mb-3">
            <h2 className="text-sm font-bold text-[#2D3A3B] uppercase tracking-wider shrink-0">
              Vergangene Spiele
            </h2>
            <div className="flex-1 h-px bg-gray-200" />
            <span className="text-xs text-gray-400 shrink-0">{vergangene.length}</span>
          </div>
          {vergangene.map(spiel => (
            <SpielKarte
              key={spiel.id}
              spiel={spiel}
              teamId={teamId}
              kannSchreiben={kannSchreiben}
            />
          ))}
        </section>
      )}
    </div>
  );
}

// =============================================================
// Dropdown mit Checkboxen für Spieltyp-Filter
// =============================================================
function SpielTypDropdown({ ausgewaehlt, onToggle }: {
  ausgewaehlt: Set<string>;
  onToggle: (typ: string) => void;
}) {
  const [offen, setOffen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Dropdown schließen wenn außerhalb geklickt wird
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOffen(false);
    }
    if (offen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [offen]);

  const typen = ["MEISTERSCHAFT", "POKAL", "FREUNDSCHAFT", "SONSTIGES"] as const;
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
        Spieltyp
        {anzahlAktiv > 0 && (
          <span className="bg-[#88BF72] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
            {anzahlAktiv}
          </span>
        )}
        <span className="text-gray-400">{offen ? "▲" : "▼"}</span>
      </button>
      {offen && (
        <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[14rem] py-1">
          {typen.map(typ => (
            <label key={typ} className="flex items-center gap-2.5 px-4 py-2 hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={ausgewaehlt.has(typ)}
                onChange={() => onToggle(typ)}
                className="accent-[#88BF72] w-3.5 h-3.5"
              />
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SPIEL_TYP_FARBE[typ]}`}>
                {SPIEL_TYP_LABEL[typ]}
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function NeuesSpielFormular({ teamId, onErfolg }: { teamId: number; onErfolg: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);
  const [istHeimspiel, setIstHeimspiel] = useState(true);
  const [spielTyp, setSpielTyp] = useState<"MEISTERSCHAFT" | "POKAL" | "FREUNDSCHAFT" | "SONSTIGES">("MEISTERSCHAFT");

  function absenden(formData: FormData) {
    setFehler(null);
    formData.set("istHeimspiel", String(istHeimspiel));
    formData.set("spielTyp", spielTyp);
    startTransition(async () => {
      const ergebnis = await spielAnlegen(teamId, formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else onErfolg();
    });
  }

  return (
    <div className="bg-white rounded-xl border-2 border-[#88BF72] p-5">
      <h3 className="font-semibold text-[#2D3A3B] mb-4 text-lg tracking-wide uppercase">Neues Spiel</h3>
      <form action={absenden} className="space-y-4">

        {/* Zeile 1: Datum, Uhrzeit, Dauer */}
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Datum</label>
            <input name="datum" type="date" required
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-44 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Anstoß</label>
            <input name="uhrzeit" type="time" required defaultValue="11:00"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-36 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Dauer (Min.)</label>
            <input name="dauerMinuten" type="number" required defaultValue="60" min="1"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-32 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
        </div>

        {/* Zeile 2: Gegner, Ort, Heim/Auswärts */}
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1 flex-1 min-w-[12rem]">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Gegner</label>
            <input name="gegner" type="text" required placeholder="Name des Gegners"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
          <div className="flex flex-col gap-1 flex-1 min-w-[12rem]">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Ort / Platz</label>
            <input name="ort" type="text" required placeholder="z.B. Homburg, Jahnplatz"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
          </div>
          {/* Heim/Auswärts-Toggle */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Spielort</label>
            <div className="flex rounded-lg border border-gray-300 overflow-hidden text-sm">
              <button
                type="button"
                onClick={() => setIstHeimspiel(true)}
                className={`px-4 py-2 transition-colors ${
                  istHeimspiel
                    ? "bg-[#88BF72] text-white font-medium"
                    : "text-gray-500 hover:bg-gray-50"
                }`}
              >
                Heim
              </button>
              <button
                type="button"
                onClick={() => setIstHeimspiel(false)}
                className={`px-4 py-2 transition-colors border-l border-gray-300 ${
                  !istHeimspiel
                    ? "bg-[#88BF72] text-white font-medium"
                    : "text-gray-500 hover:bg-gray-50"
                }`}
              >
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

        {/* Notizen */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Notizen (optional)</label>
          <textarea name="notizen" rows={2} placeholder="Freier Text..."
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#88BF72] resize-none" />
        </div>

        <div className="flex gap-2 pt-1">
          <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
            {isPending ? "Speichern..." : "Spiel anlegen"}
          </Button>
          <Button type="button" variant="outline" onClick={onErfolg} disabled={isPending}>Abbrechen</Button>
        </div>
      </form>
      {fehler && <p className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>}
    </div>
  );
}

// =============================================================
// Karte für ein einzelnes Spiel
// =============================================================

function SpielKarte({ spiel, teamId, kannSchreiben }: {
  spiel: Spiel;
  teamId: number;
  kannSchreiben: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function loeschen() {
    startTransition(async () => { await spielLoeschen(spiel.id, teamId); });
  }

  const gespielt    = spiel.toreHeim !== null && spiel.toreGast !== null;
  const tendenz     = ergebnisTendenz(spiel);
  const ergebnis    = ergebnisText(spiel);
  const heute       = heuteKey();
  const istHeute    = localDateKey(spiel.datum) === heute;

  // Farbe der Ergebnis-Anzeige je nach Tendenz
  const ergebnisFarbe =
    tendenz === "sieg"          ? "text-[#88BF72]" :
    tendenz === "niederlage"    ? "text-red-500"   :
    tendenz === "unentschieden" ? "text-gray-500"  : "text-gray-300";

  return (
    <div
      className={`bg-white rounded-xl border transition-colors cursor-pointer ${
        istHeute ? "border-[#88BF72]/50" : "border-gray-200 hover:border-[#88BF72]/30 hover:bg-[#88BF72]/5"
      }`}
      onClick={() => router.push(`/teams/${teamId}/spiele/${spiel.id}`)}
    >
      <div className="flex items-center p-4 gap-4">

        {/* Datum-Block */}
        <div className="text-center min-w-[3.5rem] shrink-0">
          <p className="text-2xl font-bold text-[#2D3A3B] leading-none" style={{ fontFamily: "var(--font-oswald)" }}>
            {new Date(spiel.datum).toLocaleDateString("de-DE", { day: "2-digit" })}
          </p>
          <p className="text-xs text-gray-400 uppercase tracking-wider">
            {new Date(spiel.datum).toLocaleDateString("de-DE", { month: "short" })}
          </p>
          <p className="text-xs text-gray-300">{new Date(spiel.datum).getFullYear()}</p>
        </div>

        <div className="w-px h-12 bg-gray-100 shrink-0" />

        {/* Spiel-Details */}
        <div className="flex-1 min-w-0">
          {/* Obere Zeile: Wochentag + Uhrzeit + Ort */}
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs text-gray-400">{formatDatum(spiel.datum)}</span>
            <span className="text-xs text-gray-300">·</span>
            <span className="text-xs text-gray-500">{formatUhrzeit(spiel.uhrzeit)} Uhr</span>
            <span className="text-xs text-gray-300">·</span>
            <span className="text-xs text-gray-500">{spiel.ort}</span>
          </div>

          {/* Gegner + Heim/Auswärts-Badge + Spieltyp-Badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-[#2D3A3B]">
              {spiel.istHeimspiel ? "vs." : "@"} {spiel.gegner}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
              spiel.istHeimspiel
                ? "bg-[#88BF72]/15 text-[#88BF72]"
                : "bg-gray-100 text-gray-500"
            }`}>
              {spiel.istHeimspiel ? "Heim" : "Auswärts"}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SPIEL_TYP_FARBE[spiel.spielTyp]}`}>
              {SPIEL_TYP_LABEL[spiel.spielTyp]}
            </span>
            {istHeute && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-medium">
                Heute
              </span>
            )}
          </div>

          {spiel.notizen && (() => {
            const url = extrahiereUrl(spiel.notizen);
            // Wenn nur eine URL (kein zusätzlicher Text): direkt als Link anzeigen
            if (url && istUrl(spiel.notizen)) {
              return (
                <a href={url} target="_blank" rel="noopener noreferrer"
                  className="text-xs text-[#88BF72] hover:underline mt-1 block truncate"
                  onClick={e => e.stopPropagation()}>
                  {url}
                </a>
              );
            }
            // Text mit enthaltener URL: Text anzeigen, URL als Link
            if (url) {
              return (
                <p className="text-xs text-gray-400 mt-1 truncate">
                  {spiel.notizen.slice(0, spiel.notizen.indexOf(url))}
                  <a href={url} target="_blank" rel="noopener noreferrer"
                    className="text-[#88BF72] hover:underline"
                    onClick={e => e.stopPropagation()}>
                    {url}
                  </a>
                  {spiel.notizen.slice(spiel.notizen.indexOf(url) + url.length)}
                </p>
              );
            }
            return <p className="text-xs text-gray-400 mt-1 truncate">{spiel.notizen}</p>;
          })()}
        </div>

        {/* Ergebnis */}
        <div className="text-center min-w-[3.5rem] shrink-0">
          <p className={`text-2xl font-bold leading-none ${ergebnisFarbe}`} style={{ fontFamily: "var(--font-oswald)" }}>
            {gespielt ? ergebnis : "–"}
          </p>
          {gespielt && tendenz && (
            <p className={`text-xs mt-0.5 font-medium ${ergebnisFarbe}`}>
              {tendenz === "sieg" ? "Sieg" : tendenz === "niederlage" ? "Niederlage" : "Unentschieden"}
            </p>
          )}
        </div>

        {/* Aktionen */}
        {kannSchreiben && (
          <div className="flex gap-2 shrink-0" onClick={e => e.stopPropagation()}>
            <BestaetigenDialog
              titel="Spiel löschen?"
              beschreibung={`Das Spiel gegen ${spiel.gegner} vom ${formatKurzdatum(spiel.datum)} wird unwiderruflich gelöscht.`}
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
