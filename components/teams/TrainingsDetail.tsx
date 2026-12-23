// =============================================================
// components/teams/TrainingsDetail.tsx – Detailansicht einer Trainingseinheit
// =============================================================
// Client Component: Stammdaten bearbeiten, Anwesenheit markieren, Schwerpunkte wählen.

"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  trainingseinheitBearbeiten,
  anwesenheitSpeichern,
  trainingsinhaltSpeichern,
  teamSchwerpunktAnlegen,
  teamSchwerpunktLoeschen,
  teamSchwerpunktUmbenennen,
  teamTechnikAnlegen,
  teamTechnikLoeschen,
  teamTechnikUmbenennen,
  gastSpielerHinzufuegen,
  probeSpielerHinzufuegen,
  gastEntfernen,
} from "@/app/(protected)/teams/[teamId]/training/actions";
import { BestaetigenDialog } from "@/components/ui/bestaetigen-dialog";

// Typen
type Spieler = { id: number; vorname: string; nachname: string };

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
  inhaltsnotizen: string | null;
};

type TrainingsGast = {
  id: number;
  spielerId: number | null;
  spieler: {
    id: number;
    vorname: string;
    nachname: string;
    teams: { team: { bezeichnung: string } }[];
  } | null;
  probespielerVorname: string | null;
  probespielerNachname: string | null;
  probespielerGeburt: Date | null;
  probespielerVerein: string | null;
};

type AndereSpieler = {
  id: number;
  vorname: string;
  nachname: string;
  teams: { team: { bezeichnung: string } }[];
};

type Props = {
  teamId: number;
  einheit: Einheit;
  anwesendeIds: number[];
  aktiveSchwerpunktIds: number[];
  aktiveTechnikIds: number[];
  inhaltsnotizen: string | null;
  istKleinspielformen: boolean;
  spieler: Spieler[];
  schwerpunkte: Schwerpunkt[];
  techniken: Technik[];
  gaeste: TrainingsGast[];
  andereSpieler: AndereSpieler[];
  kannSchreiben: boolean;
};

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

// =============================================================
// Hauptkomponente – hält den gemeinsamen Zustand für Anwesenheit + Inhalte
// =============================================================
export default function TrainingsDetail({
  teamId, einheit, anwesendeIds, aktiveSchwerpunktIds, aktiveTechnikIds,
  inhaltsnotizen: initialInhaltsnotizen, istKleinspielformen: initialKleinspielformen,
  spieler, schwerpunkte, techniken, gaeste, andereSpieler, kannSchreiben,
}: Props) {
  // Anwesenheitszustand
  const [anwesende, setAnwesende] = useState<Set<number>>(new Set(anwesendeIds));

  // Inhaltszustand
  const [ausgewaehlt, setAusgewaehlt] = useState<Set<number>>(new Set(aktiveSchwerpunktIds));
  const [ausgewaehlteTechniken, setAusgewaehlteTechniken] = useState<Set<number>>(new Set(aktiveTechnikIds));
  const [inhaltsnotizen, setInhaltsnotizen] = useState(initialInhaltsnotizen ?? "");
  const [istKleinspielformen, setIstKleinspielformen] = useState(initialKleinspielformen);

  const [isPending, startTransition] = useTransition();
  const [gespeichert, setGespeichert] = useState(false);

  // Änderungserkennung für alle Felder zusammen
  const geaendert =
    JSON.stringify([...anwesende].sort()) !== JSON.stringify([...anwesendeIds].sort()) ||
    JSON.stringify([...ausgewaehlt].sort()) !== JSON.stringify([...aktiveSchwerpunktIds].sort()) ||
    JSON.stringify([...ausgewaehlteTechniken].sort()) !== JSON.stringify([...aktiveTechnikIds].sort()) ||
    inhaltsnotizen !== (initialInhaltsnotizen ?? "") ||
    istKleinspielformen !== initialKleinspielformen;

  function speichern() {
    startTransition(async () => {
      // Beide Aktionen nacheinander in einer Transition
      await anwesenheitSpeichern(einheit.id, teamId, Array.from(anwesende));
      await trainingsinhaltSpeichern(
        einheit.id, teamId,
        Array.from(ausgewaehlt),
        Array.from(ausgewaehlteTechniken),
        inhaltsnotizen || null,
        istKleinspielformen,
      );
      setGespeichert(true);
    });
  }

  return (
    <div className="space-y-6">

      {/* Breadcrumb */}
      <div className="text-sm text-gray-400">
        <Link href={`/teams/${teamId}/training`} className="hover:text-[#88BF72]">
          ← Trainingsübersicht
        </Link>
      </div>

      {/* Stammdaten */}
      <StammdatenKarte teamId={teamId} einheit={einheit} kannSchreiben={kannSchreiben} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Anwesenheit */}
        <AnwesenheitKarte
          spieler={spieler}
          ausgewaehlt={anwesende}
          kannSchreiben={kannSchreiben}
          onToggle={(id) => {
            setAnwesende((prev) => {
              const n = new Set(prev);
              if (n.has(id)) n.delete(id); else n.add(id);
              return n;
            });
            setGespeichert(false);
          }}
          onAlleMarkieren={() => { setAnwesende(new Set(spieler.map((s) => s.id))); setGespeichert(false); }}
          onAlleLöschen={() => { setAnwesende(new Set()); setGespeichert(false); }}
        />

        {/* Trainingsinhalte */}
        <SchwerpunkteKarte
          teamId={teamId}
          trainingseinheitId={einheit.id}
          schwerpunkte={schwerpunkte}
          techniken={techniken}
          ausgewaehlt={ausgewaehlt}
          ausgewaehlteTechniken={ausgewaehlteTechniken}
          inhaltsnotizen={inhaltsnotizen}
          istKleinspielformen={istKleinspielformen}
          kannSchreiben={kannSchreiben}
          isPending={isPending}
          onSchwerpunktToggle={(id) => {
            setAusgewaehlt((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
            setGespeichert(false);
          }}
          onSchwerpunktHinzufuegen={(id) => { setAusgewaehlt((prev) => new Set([...prev, id])); setGespeichert(false); }}
          onSchwerpunktEntfernen={(id) => { setAusgewaehlt((prev) => { const n = new Set(prev); n.delete(id); return n; }); setGespeichert(false); }}
          onTechnikHinzufuegen={(id) => { setAusgewaehlteTechniken((prev) => new Set([...prev, id])); setGespeichert(false); }}
          onTechnikEntfernen={(id) => { setAusgewaehlteTechniken((prev) => { const n = new Set(prev); n.delete(id); return n; }); setGespeichert(false); }}
          onInhaltsnotizChange={(v) => { setInhaltsnotizen(v); setGespeichert(false); }}
          onKleinspielformenToggle={() => { setIstKleinspielformen((v) => !v); setGespeichert(false); }}
        />
      </div>

      {/* Gastspieler – volle Breite unterhalb der Zwei-Spalten-Karten */}
      <GasteKarte
        teamId={teamId}
        trainingseinheitId={einheit.id}
        gaeste={gaeste}
        andereSpieler={andereSpieler}
        kannSchreiben={kannSchreiben}
      />

      {/* Gemeinsamer Speichern-Button */}
      {kannSchreiben && (
        <div className="flex items-center gap-3">
          <Button
            onClick={speichern}
            disabled={isPending || !geaendert}
            className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
          >
            {isPending ? "Speichern..." : "Speichern"}
          </Button>
          {gespeichert && !geaendert && (
            <span className="text-sm text-[#88BF72]">✓ Gespeichert</span>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Stammdaten-Karte (bearbeitbar, eigener Zustand)
// =============================================================
function StammdatenKarte({ teamId, einheit, kannSchreiben }: {
  teamId: number;
  einheit: Einheit;
  kannSchreiben: boolean;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  function absenden(formData: FormData) {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await trainingseinheitBearbeiten(einheit.id, teamId, formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else setBearbeiten(false);
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-[#2D3A3B] tracking-wide uppercase text-lg">
          {formatDatum(einheit.datum)}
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
              <input name="datum" type="date" required defaultValue={datumFuerInput(einheit.datum)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full sm:w-44 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Uhrzeit</label>
              <input name="uhrzeit" type="time" required defaultValue={uhrzeitFuerInput(einheit.uhrzeit)}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full sm:w-36 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Dauer (Min.)</label>
              <input name="dauerMinuten" type="number" required defaultValue={einheit.dauerMinuten} min="1"
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full sm:w-32 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Ort</label>
              <input name="ort" type="text" required defaultValue={einheit.ort}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-[#88BF72]" />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Notizen</label>
            <textarea name="notizen" rows={2} defaultValue={einheit.notizen ?? ""}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-[#88BF72] resize-none" />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
              {isPending ? "Speichern..." : "Speichern"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setBearbeiten(false)} disabled={isPending}>
              Abbrechen
            </Button>
          </div>
          {fehler && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>}
        </form>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Uhrzeit</p>
            <p className="text-sm font-medium text-[#2D3A3B]">{uhrzeitFuerInput(einheit.uhrzeit)} Uhr</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Dauer</p>
            <p className="text-sm font-medium text-[#2D3A3B]">{einheit.dauerMinuten} Min.</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Ort</p>
            <p className="text-sm font-medium text-[#2D3A3B]">{einheit.ort}</p>
          </div>
          {einheit.notizen && (
            <div className="col-span-full">
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Notizen</p>
              <p className="text-sm text-gray-600">{einheit.notizen}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Anwesenheits-Karte (kontrolliert – Zustand liegt im Elternteil)
// =============================================================
function AnwesenheitKarte({ spieler, ausgewaehlt, kannSchreiben, onToggle, onAlleMarkieren, onAlleLöschen }: {
  spieler: Spieler[];
  ausgewaehlt: Set<number>;
  kannSchreiben: boolean;
  onToggle: (id: number) => void;
  onAlleMarkieren: () => void;
  onAlleLöschen: () => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase">Anwesenheit</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {ausgewaehlt.size} von {spieler.length} Spielern
          </p>
        </div>
        {kannSchreiben && (
          <div className="flex gap-2">
            <button onClick={onAlleMarkieren} className="text-xs text-gray-400 hover:text-[#88BF72]">Alle</button>
            <span className="text-gray-200">|</span>
            <button onClick={onAlleLöschen} className="text-xs text-gray-400 hover:text-gray-600">Keine</button>
          </div>
        )}
      </div>

      {spieler.length === 0 ? (
        <p className="text-sm text-gray-400 py-4 text-center">Keine Spieler im Team.</p>
      ) : (
        <div className="space-y-1 max-h-[25rem] overflow-y-auto pr-1">
          {spieler.map((s) => {
            const anwesend = ausgewaehlt.has(s.id);
            return (
              <label
                key={s.id}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                  anwesend ? "bg-[#88BF72]/10" : "hover:bg-gray-50"
                } ${!kannSchreiben ? "cursor-default" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={anwesend}
                  onChange={() => onToggle(s.id)}
                  disabled={!kannSchreiben}
                  className="accent-[#88BF72] w-4 h-4"
                />
                <span className={`text-sm ${anwesend ? "text-[#2D3A3B] font-medium" : "text-gray-500"}`}>
                  {s.nachname}, {s.vorname}
                </span>
                {anwesend && <span className="ml-auto text-xs text-[#88BF72]">✓</span>}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Trainingsinhalte-Karte (kontrolliert – Zustand liegt im Elternteil)
// =============================================================
function SchwerpunkteKarte({
  teamId, trainingseinheitId, schwerpunkte, techniken,
  ausgewaehlt, ausgewaehlteTechniken, inhaltsnotizen, istKleinspielformen,
  kannSchreiben, isPending,
  onSchwerpunktToggle, onSchwerpunktHinzufuegen, onSchwerpunktEntfernen,
  onTechnikHinzufuegen, onTechnikEntfernen,
  onInhaltsnotizChange, onKleinspielformenToggle,
}: {
  teamId: number;
  trainingseinheitId: number;
  schwerpunkte: Schwerpunkt[];
  techniken: Technik[];
  ausgewaehlt: Set<number>;
  ausgewaehlteTechniken: Set<number>;
  inhaltsnotizen: string;
  istKleinspielformen: boolean;
  kannSchreiben: boolean;
  isPending: boolean;
  onSchwerpunktToggle: (id: number) => void;
  onSchwerpunktHinzufuegen: (id: number) => void;
  onSchwerpunktEntfernen: (id: number) => void;
  onTechnikHinzufuegen: (id: number) => void;
  onTechnikEntfernen: (id: number) => void;
  onInhaltsnotizChange: (v: string) => void;
  onKleinspielformenToggle: () => void;
}) {
  const PHASEN_REIHENFOLGE = ["Eigener Ballbesitz", "Ballbesitz Gegner", "Umschalten Offensiv", "Umschalten Defensiv", "Standardsituation"];
  const spielphasen = schwerpunkte
    .filter((s) => s.teamId === null)
    .sort((a, b) => {
      const ia = PHASEN_REIHENFOLGE.indexOf(a.bezeichnung);
      const ib = PHASEN_REIHENFOLGE.indexOf(b.bezeichnung);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  const taktischeEintraege = schwerpunkte.filter((s) => s.teamId !== null);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase mb-4">Trainingsinhalte</h3>

      <div className="space-y-5">

        {/* ── Kleinspielformen-Toggle ── */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => { if (kannSchreiben) onKleinspielformenToggle(); }}
            disabled={!kannSchreiben}
            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${
              istKleinspielformen ? "bg-[#88BF72]" : "bg-gray-200"
            } ${!kannSchreiben ? "cursor-default opacity-60" : "cursor-pointer"}`}
            role="switch"
            aria-checked={istKleinspielformen}
          >
            <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
              istKleinspielformen ? "translate-x-4" : "translate-x-0"
            }`} />
          </button>
          <span className="text-sm text-gray-600 select-none">Kleinspielformen</span>
          {istKleinspielformen && (
            <span className="ml-1 text-xs px-2 py-0.5 rounded-full bg-[#88BF72]/15 text-[#88BF72] font-medium">aktiv</span>
          )}
        </div>

        {istKleinspielformen ? (
          <div className="rounded-lg bg-[#88BF72]/10 border border-[#88BF72]/30 px-4 py-3">
            <p className="text-sm text-[#2D3A3B]">
              Diese Einheit besteht hauptsächlich aus Kleinspielformen und verbindet daher mehrere Spielphasen, sowie taktische und technische Schwerpunkte.
            </p>
          </div>
        ) : (
          <>
            {/* ── Spielphasen ── */}
            {spielphasen.length > 0 && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-2">Spielphasen</p>
                <div className="flex flex-wrap gap-2">
                  {spielphasen.map((s) => (
                    <SchwerpunktChip
                      key={s.id}
                      schwerpunkt={s}
                      aktiv={ausgewaehlt.has(s.id)}
                      kannSchreiben={kannSchreiben}
                      onToggle={() => onSchwerpunktToggle(s.id)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* ── Taktische Schwerpunkte ── */}
            <TeamEintraegeSektion
              label="Taktische Schwerpunkte"
              eintraege={taktischeEintraege}
              ausgewaehlt={ausgewaehlt}
              kannSchreiben={kannSchreiben}
              teamId={teamId}
              isPendingSpeichern={isPending}
              onHinzufuegen={onSchwerpunktHinzufuegen}
              onEntfernen={onSchwerpunktEntfernen}
              aktionNeuAnlegen={teamSchwerpunktAnlegen}
              aktionLoeschen={(id) => teamSchwerpunktLoeschen(id, teamId)}
              aktionUmbenennen={(id, bez) => teamSchwerpunktUmbenennen(id, teamId, bez)}
              loeschenText={(bez) => `"${bez}" wird für dieses Team dauerhaft gelöscht.`}
            />

            {/* ── Technische Schwerpunkte ── */}
            <TeamEintraegeSektion
              label="Technische Schwerpunkte"
              eintraege={techniken}
              ausgewaehlt={ausgewaehlteTechniken}
              kannSchreiben={kannSchreiben}
              teamId={teamId}
              isPendingSpeichern={isPending}
              onHinzufuegen={onTechnikHinzufuegen}
              onEntfernen={onTechnikEntfernen}
              aktionNeuAnlegen={teamTechnikAnlegen}
              aktionLoeschen={(id) => teamTechnikLoeschen(id, teamId)}
              aktionUmbenennen={(id, bez) => teamTechnikUmbenennen(id, teamId, bez)}
              loeschenText={(bez) => `"${bez}" wird für dieses Team dauerhaft gelöscht.`}
            />
          </>
        )}

        {/* ── Beschreibung (immer sichtbar) ── */}
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-wider mb-2">Beschreibung</p>
          {kannSchreiben ? (
            <textarea
              value={inhaltsnotizen}
              onChange={(e) => onInhaltsnotizChange(e.target.value)}
              rows={3}
              placeholder="Freie Beschreibung des Trainingsinhalts..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72] resize-none"
            />
          ) : (
            inhaltsnotizen
              ? <p className="text-sm text-gray-600">{inhaltsnotizen}</p>
              : <p className="text-sm text-gray-300 italic">Keine Beschreibung</p>
          )}
        </div>

      </div>
    </div>
  );
}

// =============================================================
// Wiederverwendbarer Abschnitt für team-eigene Einträge (Taktisch / Technisch)
// =============================================================
function TeamEintraegeSektion({
  label, eintraege, ausgewaehlt, kannSchreiben, teamId, isPendingSpeichern,
  onHinzufuegen, onEntfernen, aktionNeuAnlegen, aktionLoeschen, aktionUmbenennen, loeschenText,
}: {
  label: string;
  eintraege: { id: number; bezeichnung: string }[];
  ausgewaehlt: Set<number>;
  kannSchreiben: boolean;
  teamId: number;
  isPendingSpeichern: boolean;
  onHinzufuegen: (id: number) => void;
  onEntfernen: (id: number) => void;
  aktionNeuAnlegen: (teamId: number, formData: FormData) => Promise<{ fehler?: string } | undefined>;
  aktionLoeschen: (id: number) => Promise<{ fehler?: string } | undefined>;
  aktionUmbenennen: (id: number, bezeichnung: string) => Promise<{ fehler?: string } | undefined>;
  loeschenText: (bezeichnung: string) => string;
}) {
  const [zeigeNeu, setZeigeNeu] = useState(false);
  const [neuBezeichnung, setNeuBezeichnung] = useState("");
  const [neuFehler, setNeuFehler] = useState<string | null>(null);
  const [isPendingNeu, startTransitionNeu] = useTransition();
  const [zeigeDropdown, setZeigeDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Zustand für Löschen-Bestätigung — außerhalb des Dropdowns, damit der
  // Dialog nicht unmountet wird wenn das Dropdown durch click-outside schließt
  const [zuLoeschenEintrag, setZuLoeschenEintrag] = useState<{ id: number; bezeichnung: string } | null>(null);
  const [isPendingLoeschen, startTransitionLoeschen] = useTransition();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setZeigeDropdown(false);
      }
    }
    if (zeigeDropdown) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [zeigeDropdown]);

  function neuenAnlegen() {
    if (!neuBezeichnung.trim()) return;
    setNeuFehler(null);
    const formData = new FormData();
    formData.set("bezeichnung", neuBezeichnung.trim());
    startTransitionNeu(async () => {
      const ergebnis = await aktionNeuAnlegen(teamId, formData);
      if (ergebnis?.fehler) setNeuFehler(ergebnis.fehler);
      else { setNeuBezeichnung(""); setZeigeNeu(false); }
    });
  }

  const ausgewaehlteEintraege      = eintraege.filter((e) => ausgewaehlt.has(e.id));
  const nichtAusgewaehlteEintraege = eintraege.filter((e) => !ausgewaehlt.has(e.id));

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-gray-400 uppercase tracking-wider">{label}</p>
        {kannSchreiben && (
          <button
            onClick={() => { setZeigeNeu(!zeigeNeu); setNeuBezeichnung(""); setNeuFehler(null); }}
            className="text-xs text-[#88BF72] hover:text-[#76aa61] font-medium"
          >
            + Neu
          </button>
        )}
      </div>

      {zeigeNeu && (
        <div className="mb-3 flex gap-2">
          <input
            type="text"
            value={neuBezeichnung}
            onChange={(e) => setNeuBezeichnung(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && neuenAnlegen()}
            placeholder="Bezeichnung eingeben..."
            autoFocus
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm flex-1 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
          />
          <Button
            onClick={neuenAnlegen}
            disabled={isPendingNeu || isPendingSpeichern || !neuBezeichnung.trim()}
            className="bg-[#88BF72] hover:bg-[#76aa61] text-white text-xs h-8"
          >
            Anlegen
          </Button>
          <Button variant="outline" onClick={() => { setZeigeNeu(false); setNeuBezeichnung(""); }} className="text-xs h-8">
            ✕
          </Button>
        </div>
      )}
      {neuFehler && <p className="mb-2 text-xs text-red-600">{neuFehler}</p>}

      <div className="flex flex-wrap gap-2 items-center">
        {ausgewaehlteEintraege.map((e) => (
          <AusgewaehltChip
            key={e.id}
            bezeichnung={e.bezeichnung}
            kannSchreiben={kannSchreiben}
            onEntfernen={() => onEntfernen(e.id)}
          />
        ))}

        {kannSchreiben && nichtAusgewaehlteEintraege.length > 0 && (
          <div ref={dropdownRef} className="relative">
            <button
              onClick={() => setZeigeDropdown(!zeigeDropdown)}
              className="text-xs px-3 py-1.5 rounded-full border border-dashed border-gray-300 text-gray-400 hover:border-[#88BF72] hover:text-[#88BF72] transition-colors"
            >
              + Hinzufügen
            </button>
            {zeigeDropdown && (
              <div className="absolute left-0 top-full mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-lg min-w-[16rem] py-1 max-h-56 overflow-y-auto">
                {nichtAusgewaehlteEintraege.map((e) => (
                  <DropdownZeile
                    key={e.id}
                    eintrag={e}
                    onHinzufuegen={() => { onHinzufuegen(e.id); setZeigeDropdown(false); }}
                    onLoeschenKlick={() => { setZuLoeschenEintrag(e); setZeigeDropdown(false); }}
                    onUmbenennen={(neuerName) => aktionUmbenennen(e.id, neuerName)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {eintraege.length === 0 && !zeigeNeu && (
          <p className="text-sm text-gray-400">Noch keine Einträge angelegt.</p>
        )}
        {eintraege.length > 0 && ausgewaehlteEintraege.length === 0 && !kannSchreiben && (
          <p className="text-sm text-gray-400">Keine Einträge ausgewählt.</p>
        )}
      </div>

      {/* Kontrollierter Bestätigungs-Dialog außerhalb des Dropdowns,
          damit er beim Schließen des Dropdowns nicht unmountet wird */}
      <BestaetigenDialog
        titel="Eintrag löschen?"
        beschreibung={zuLoeschenEintrag ? loeschenText(zuLoeschenEintrag.bezeichnung) : ""}
        open={zuLoeschenEintrag !== null}
        onOpenChange={(o) => { if (!o) setZuLoeschenEintrag(null); }}
        onBestaetigen={() => {
          if (!zuLoeschenEintrag) return;
          startTransitionLoeschen(async () => {
            await aktionLoeschen(zuLoeschenEintrag.id);
            setZuLoeschenEintrag(null);
          });
        }}
        isPending={isPendingLoeschen}
      />
    </div>
  );
}

// Togglebarer Chip für Spielphasen
function SchwerpunktChip({ schwerpunkt, aktiv, kannSchreiben, onToggle }: {
  schwerpunkt: Schwerpunkt;
  aktiv: boolean;
  kannSchreiben: boolean;
  onToggle: () => void;
}) {
  const farbe = schwerpunkt.farbe ?? "#2D3A3B";
  return (
    <button
      onClick={onToggle}
      disabled={!kannSchreiben}
      style={aktiv
        ? { backgroundColor: farbe, borderColor: farbe, color: "white" }
        : { borderColor: farbe, color: farbe }
      }
      className={`text-xs px-3 py-1.5 rounded-full border bg-white transition-colors ${
        !kannSchreiben ? "cursor-default" : "hover:opacity-80"
      }`}
    >
      {schwerpunkt.bezeichnung}
    </button>
  );
}

// Chip für ausgewählte Einträge
function AusgewaehltChip({ bezeichnung, kannSchreiben, onEntfernen }: {
  bezeichnung: string;
  kannSchreiben: boolean;
  onEntfernen: () => void;
}) {
  return (
    <div className="flex items-center rounded-full border bg-[#2D3A3B] border-[#2D3A3B]">
      <span className="text-xs px-3 py-1.5 text-white">{bezeichnung}</span>
      {kannSchreiben && (
        <button onClick={onEntfernen} className="pr-2.5 pl-1 text-xs text-white/60 hover:text-white" title="Abwählen">
          ✕
        </button>
      )}
    </div>
  );
}

// =============================================================
// Gastspieler-Karte – volle Breite, zeigt aktuelle Gäste und erlaubt Hinzufügen/Entfernen
// =============================================================
function GasteKarte({ teamId, trainingseinheitId, gaeste, andereSpieler, kannSchreiben }: {
  teamId: number;
  trainingseinheitId: number;
  gaeste: TrainingsGast[];
  andereSpieler: AndereSpieler[];
  kannSchreiben: boolean;
}) {
  // Welcher Gast soll gelöscht werden (für Bestätigungs-Dialog)
  const [zuLoeschenGast, setZuLoeschenGast] = useState<TrainingsGast | null>(null);
  const [isPendingLoeschen, startTransitionLoeschen] = useTransition();

  // Hinzufügen-Panel: null = geschlossen, "vereinsspieler" oder "probespieler"
  const [modus, setModus] = useState<null | "vereinsspieler" | "probespieler">(null);
  const [suche, setSuche] = useState("");

  // Probespieler-Formularfelder
  const [probeVorname, setProbeVorname]   = useState("");
  const [probeNachname, setProbeNachname] = useState("");
  const [probeGeburt, setProbeGeburt]     = useState("");
  const [probeVerein, setProbeVerein]     = useState("");
  const [probeFehler, setProbeFehler]     = useState<string | null>(null);
  const [isPendingProbe, startTransitionProbe] = useTransition();

  // Vereinsspieler hinzufügen (Fall 1)
  const [isPendingGast, startTransitionGast] = useTransition();
  const [gastFehler, setGastFehler] = useState<string | null>(null);

  // Suchfilter: bereits hinzugefügte Spieler ausblenden
  const bereitsGastIds = new Set(gaeste.map((g) => g.spielerId).filter(Boolean) as number[]);
  const gefilterteSpieler = andereSpieler.filter((s) => {
    if (bereitsGastIds.has(s.id)) return false;
    if (!suche.trim()) return true;
    const q = suche.toLowerCase();
    return (
      s.vorname.toLowerCase().includes(q) ||
      s.nachname.toLowerCase().includes(q) ||
      s.teams.some((t) => t.team.bezeichnung.toLowerCase().includes(q))
    );
  });

  function modusSchliessen() {
    setModus(null);
    setSuche("");
    setProbeVorname(""); setProbeNachname("");
    setProbeGeburt(""); setProbeVerein("");
    setProbeFehler(null);
    setGastFehler(null);
  }

  function vereinsspielerHinzufuegen(spielerId: number) {
    setGastFehler(null);
    startTransitionGast(async () => {
      const ergebnis = await gastSpielerHinzufuegen(trainingseinheitId, teamId, spielerId);
      if (ergebnis?.fehler) setGastFehler(ergebnis.fehler);
      else modusSchliessen();
    });
  }

  function probeSpielerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProbeFehler(null);
    const formData = new FormData();
    formData.set("vorname",  probeVorname);
    formData.set("nachname", probeNachname);
    if (probeGeburt) formData.set("geburt", probeGeburt);
    if (probeVerein) formData.set("verein", probeVerein);
    startTransitionProbe(async () => {
      const ergebnis = await probeSpielerHinzufuegen(trainingseinheitId, teamId, formData);
      if (ergebnis?.fehler) setProbeFehler(ergebnis.fehler);
      else modusSchliessen();
    });
  }

  // Anzeigename eines Gastes (Vereinsspieler oder Probespieler)
  function gastName(gast: TrainingsGast): string {
    if (gast.spieler) return `${gast.spieler.nachname}, ${gast.spieler.vorname}`;
    return `${gast.probespielerNachname}, ${gast.probespielerVorname}`;
  }

  // Teams-Label für einen Vereinsspieler
  function spielerTeams(gast: TrainingsGast): string {
    if (!gast.spieler) return "";
    return gast.spieler.teams.map((t) => t.team.bezeichnung).join(", ");
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-[#2D3A3B] tracking-wide uppercase">Gastspieler</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {gaeste.length === 0 ? "Keine Gäste eingetragen" : `${gaeste.length} Gast${gaeste.length !== 1 ? "spieler" : "spieler"}`}
          </p>
        </div>
        {kannSchreiben && !modus && (
          <button
            onClick={() => setModus("vereinsspieler")}
            className="text-xs text-[#88BF72] hover:text-[#76aa61] font-medium"
          >
            + Hinzufügen
          </button>
        )}
      </div>

      {/* Gäste-Liste */}
      {gaeste.length > 0 && (
        <div className="space-y-1 mb-4">
          {gaeste.map((gast) => (
            <div
              key={gast.id}
              className="flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50"
            >
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium text-[#2D3A3B]">{gastName(gast)}</span>
                {/* Badge: Herkunft des Gastes */}
                {gast.spieler ? (
                  <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-[#88BF72]/15 text-[#88BF72]">
                    von {spielerTeams(gast)}
                  </span>
                ) : (
                  <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                    Probespieler
                    {gast.probespielerVerein && ` · ${gast.probespielerVerein}`}
                    {gast.probespielerGeburt && ` · *${new Date(gast.probespielerGeburt).getFullYear()}`}
                  </span>
                )}
              </div>
              {kannSchreiben && (
                <button
                  onClick={() => setZuLoeschenGast(gast)}
                  className="text-red-300 hover:text-red-500 transition-colors p-1 rounded"
                  title="Gast entfernen"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Hinzufügen-Panel */}
      {modus && kannSchreiben && (
        <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 mt-2">
          {/* Modus-Tabs */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => { setModus("vereinsspieler"); setSuche(""); setGastFehler(null); }}
              className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
                modus === "vereinsspieler"
                  ? "bg-[#88BF72] text-white"
                  : "bg-white border border-gray-200 text-gray-500 hover:border-[#88BF72]"
              }`}
            >
              Vereinsspieler
            </button>
            <button
              onClick={() => { setModus("probespieler"); setProbeFehler(null); }}
              className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${
                modus === "probespieler"
                  ? "bg-[#88BF72] text-white"
                  : "bg-white border border-gray-200 text-gray-500 hover:border-[#88BF72]"
              }`}
            >
              Externer Probespieler
            </button>
            <button
              onClick={modusSchliessen}
              className="ml-auto text-xs text-gray-400 hover:text-gray-600"
            >
              ✕ Schließen
            </button>
          </div>

          {/* ── Modus: Vereinsspieler ── */}
          {modus === "vereinsspieler" && (
            <div>
              <input
                type="text"
                value={suche}
                onChange={(e) => setSuche(e.target.value)}
                placeholder="Nach Name oder Team suchen..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
                autoFocus
              />
              {gastFehler && <p className="text-xs text-red-600 mb-2">{gastFehler}</p>}
              {gefilterteSpieler.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-3">
                  {andereSpieler.length === 0
                    ? "Keine anderen Spieler im System erfasst."
                    : "Keine passenden Spieler gefunden."}
                </p>
              ) : (
                <div className="max-h-52 overflow-y-auto space-y-0.5">
                  {gefilterteSpieler.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => vereinsspielerHinzufuegen(s.id)}
                      disabled={isPendingGast}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left hover:bg-white transition-colors disabled:opacity-50"
                    >
                      <span className="text-sm text-[#2D3A3B] font-medium">
                        {s.nachname}, {s.vorname}
                      </span>
                      <span className="text-xs text-gray-400">
                        {s.teams.map((t) => t.team.bezeichnung).join(", ")}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Modus: Probespieler ── */}
          {modus === "probespieler" && (
            <form onSubmit={probeSpielerSubmit} className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Vorname *</label>
                  <input
                    type="text" required value={probeVorname}
                    onChange={(e) => setProbeVorname(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
                  />
                </div>
                <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Nachname *</label>
                  <input
                    type="text" required value={probeNachname}
                    onChange={(e) => setProbeNachname(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Geburtsdatum</label>
                  <input
                    type="date" value={probeGeburt}
                    onChange={(e) => setProbeGeburt(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
                  />
                </div>
                <div className="flex flex-col gap-1 flex-1 min-w-[10rem]">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Aktueller Verein</label>
                  <input
                    type="text" value={probeVerein} placeholder="optional"
                    onChange={(e) => setProbeVerein(e.target.value)}
                    className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
                  />
                </div>
              </div>
              {probeFehler && <p className="text-xs text-red-600">{probeFehler}</p>}
              <div className="flex gap-2 pt-1">
                <Button
                  type="submit"
                  disabled={isPendingProbe || !probeVorname.trim() || !probeNachname.trim()}
                  className="bg-[#88BF72] hover:bg-[#76aa61] text-white text-xs h-8"
                >
                  {isPendingProbe ? "Hinzufügen..." : "Hinzufügen"}
                </Button>
                <Button type="button" variant="outline" onClick={modusSchliessen} className="text-xs h-8">
                  Abbrechen
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Bestätigungs-Dialog außerhalb der Liste, damit er nicht unmountet wird */}
      <BestaetigenDialog
        titel="Gast entfernen?"
        beschreibung={
          zuLoeschenGast
            ? `${gastName(zuLoeschenGast)} wird aus der Gästeliste dieser Einheit entfernt.`
            : ""
        }
        open={zuLoeschenGast !== null}
        onOpenChange={(o) => { if (!o) setZuLoeschenGast(null); }}
        onBestaetigen={() => {
          if (!zuLoeschenGast) return;
          startTransitionLoeschen(async () => {
            await gastEntfernen(zuLoeschenGast.id, teamId, trainingseinheitId);
            setZuLoeschenGast(null);
          });
        }}
        isPending={isPendingLoeschen}
        bestaetigenText="Entfernen"
      />
    </div>
  );
}

// Zeile im Hinzufügen-Dropdown: Hinzufügen, Inline-Edit, Löschen
function DropdownZeile({ eintrag, onHinzufuegen, onLoeschenKlick, onUmbenennen }: {
  eintrag: { id: number; bezeichnung: string };
  onHinzufuegen: () => void;
  onLoeschenKlick: () => void;
  onUmbenennen: (neuerName: string) => Promise<{ fehler?: string } | undefined>;
}) {
  const [bearbeiten, setBearbeiten] = useState(false);
  const [neuerName, setNeuerName]   = useState(eintrag.bezeichnung);
  const [fehler, setFehler]         = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  // Beim Öffnen des Edit-Modus Fokus setzen
  useEffect(() => {
    if (bearbeiten) inputRef.current?.select();
  }, [bearbeiten]);

  function speichern() {
    const trim = neuerName.trim();
    if (!trim || trim === eintrag.bezeichnung) { setBearbeiten(false); return; }
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await onUmbenennen(trim);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else setBearbeiten(false);
    });
  }

  function abbrechen() {
    setNeuerName(eintrag.bezeichnung);
    setFehler(null);
    setBearbeiten(false);
  }

  if (bearbeiten) {
    return (
      <div className="px-2 py-1.5">
        <div className="flex items-center gap-1">
          <input
            ref={inputRef}
            value={neuerName}
            onChange={e => setNeuerName(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") speichern(); if (e.key === "Escape") abbrechen(); }}
            disabled={isPending}
            className="flex-1 text-sm px-2 py-1 border border-[#88BF72] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
          />
          {/* Speichern */}
          <button
            onClick={speichern}
            disabled={isPending || !neuerName.trim()}
            className="px-2 py-1 text-xs text-[#88BF72] hover:text-[#76aa61] font-semibold disabled:opacity-40"
            title="Speichern"
          >✓</button>
          {/* Abbrechen */}
          <button
            onClick={abbrechen}
            disabled={isPending}
            className="px-2 py-1 text-xs text-gray-400 hover:text-gray-600"
            title="Abbrechen"
          >✕</button>
        </div>
        {fehler && <p className="text-xs text-red-500 mt-1 px-1">{fehler}</p>}
      </div>
    );
  }

  return (
    <div className="flex items-center group px-1">
      {/* Name → klick fügt hinzu */}
      <button
        onClick={onHinzufuegen}
        className="flex-1 text-left text-sm px-3 py-2 text-gray-700 hover:text-[#2D3A3B] hover:bg-gray-50 rounded-lg transition-colors"
      >
        {eintrag.bezeichnung}
      </button>
      {/* Edit-Button – immer sichtbar, gedimmt */}
      <button
        onClick={() => setBearbeiten(true)}
        className="p-1.5 text-gray-300 hover:text-[#88BF72] transition-colors rounded"
        title="Umbenennen"
      >
        ✏
      </button>
      {/* Löschen-Button – stets sichtbar in Rot-Ton */}
      <button
        onClick={onLoeschenKlick}
        className="p-1.5 mr-1 text-red-300 hover:text-red-500 transition-colors rounded"
        title="Dauerhaft löschen"
      >
        ✕
      </button>
    </div>
  );
}
