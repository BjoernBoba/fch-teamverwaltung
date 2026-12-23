// =============================================================
// components/admin/SaisonListe.tsx – Interaktive Saison-Verwaltung
// =============================================================
// Client Component: zeigt alle Saisons aufklappbar mit Teams darunter.
// Enthält Formulare zum Erstellen neuer Saisons und Teams sowie Lösch-Buttons.

"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { BestaetigenDialog } from "@/components/ui/bestaetigen-dialog";
import {
  saisonErstellen,
  saisonLoeschen,
  teamErstellen,
  teamLoeschen,
} from "@/app/(protected)/admin/saisons/actions";

// Typen passend zu den Prisma-Modellen
type Team = {
  id: number;
  bezeichnung: string;
  jahrgang: number;
};

type Saison = {
  id: number;
  bezeichnung: string;
  startJahr: number;
  teams: Team[];
};

type Props = {
  saisons: Saison[];
};

// =============================================================
// Hauptkomponente
// =============================================================
export default function SaisonListe({ saisons }: Props) {
  // Welche Saison-Karte ist gerade aufgeklappt (null = alle zu)
  const [offeneSaisonId, setOffeneSaisonId] = useState<number | null>(
    saisons.length > 0 ? saisons[0].id : null // erste Saison standardmäßig offen
  );
  // Zeigt das "Neue Saison"-Formular an/aus
  const [zeigeNeueSaison, setZeigeNeueSaison] = useState(false);

  return (
    <div className="space-y-4">

      {/* Neue Saison anlegen */}
      {!zeigeNeueSaison ? (
        <Button
          onClick={() => setZeigeNeueSaison(true)}
          className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
        >
          + Neue Saison
        </Button>
      ) : (
        <NeueSaisonFormular onAbbrechen={() => setZeigeNeueSaison(false)} />
      )}

      {/* Liste aller Saisons */}
      {saisons.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Noch keine Saisons vorhanden. Lege oben die erste Saison an.
        </div>
      ) : (
        saisons.map((saison) => (
          <SaisonKarte
            key={saison.id}
            saison={saison}
            istOffen={offeneSaisonId === saison.id}
            onToggle={() =>
              setOffeneSaisonId(offeneSaisonId === saison.id ? null : saison.id)
            }
          />
        ))
      )}
    </div>
  );
}

// =============================================================
// Formular: Neue Saison
// =============================================================
function NeueSaisonFormular({ onAbbrechen }: { onAbbrechen: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  // Aktuelles Jahr als Vorschlag für das Startjahr
  const aktuellesJahr = new Date().getFullYear();

  function absenden(formData: FormData) {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await saisonErstellen(formData);
      if (ergebnis?.fehler) {
        setFehler(ergebnis.fehler);
      } else {
        onAbbrechen(); // Formular schließen nach Erfolg
      }
    });
  }

  return (
    <div className="bg-white rounded-xl border-2 border-[#88BF72] p-5">
      <h3 className="font-semibold text-[#2D3A3B] mb-4 text-lg tracking-wide uppercase">Neue Saison anlegen</h3>
      <form action={absenden} className="flex flex-wrap gap-3 items-end">

        {/* Bezeichnung (z.B. "2026/27") */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Bezeichnung</label>
          <input
            name="bezeichnung"
            placeholder="z.B. 2026/27"
            required
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
          />
        </div>

        {/* Startjahr (z.B. 2026) */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Startjahr</label>
          <input
            name="startJahr"
            type="number"
            defaultValue={aktuellesJahr}
            min={2000}
            max={2100}
            required
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-full sm:w-28 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
          />
        </div>

        {/* Buttons */}
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={isPending}
            className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
          >
            {isPending ? "Speichern..." : "Speichern"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onAbbrechen}
            disabled={isPending}
          >
            Abbrechen
          </Button>
        </div>
      </form>

      {/* Fehlermeldung */}
      {fehler && (
        <p className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>
      )}
    </div>
  );
}

// =============================================================
// Saison-Karte (aufklappbar)
// =============================================================
function SaisonKarte({
  saison,
  istOffen,
  onToggle,
}: {
  saison: Saison;
  istOffen: boolean;
  onToggle: () => void;
}) {
  const [zeigeNeuesTeam, setZeigeNeuesTeam] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  function loeschen() {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await saisonLoeschen(saison.id);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">

      {/* Saison-Header (klickbar zum Aufklappen) */}
      <div className="flex items-center justify-between p-4">
        <button
          onClick={onToggle}
          className="flex items-center gap-3 flex-1 text-left"
        >
          {/* Pfeil zeigt Zustand auf/zu an */}
          <span className="text-[#88BF72] font-bold text-lg">
            {istOffen ? "▾" : "▸"}
          </span>
          <div>
            <span className="font-semibold text-[#2D3A3B] text-lg tracking-wide uppercase" style={{fontFamily: 'var(--font-oswald)'}}>
              {saison.bezeichnung}
            </span>
            <span className="ml-3 text-xs text-gray-400 font-[family-name:var(--font-inter)]">
              {saison.teams.length} {saison.teams.length === 1 ? "Team" : "Teams"}
            </span>
          </div>
        </button>

        {/* Löschen-Button (nur wenn Saison leer) */}
        {saison.teams.length === 0 && (
          <BestaetigenDialog
            titel="Saison löschen?"
            beschreibung={`Saison "${saison.bezeichnung}" wird unwiderruflich gelöscht.`}
            onBestaetigen={loeschen}
            isPending={isPending}
          >
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              className="text-red-500 border-red-200 hover:bg-red-50 hover:text-red-600 text-xs"
            >
              {isPending ? "..." : "Löschen"}
            </Button>
          </BestaetigenDialog>
        )}
      </div>

      {/* Fehlermeldung der Saison */}
      {fehler && (
        <p className="mx-4 mb-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
          {fehler}
        </p>
      )}

      {/* Aufgeklappter Bereich: Teams + Formular */}
      {istOffen && (
        <div className="border-t border-gray-100 px-4 pb-4 pt-3 space-y-2">

          {/* Teamliste */}
          {saison.teams.length === 0 && !zeigeNeuesTeam && (
            <p className="text-sm text-gray-400 italic py-2">
              Noch keine Teams in dieser Saison.
            </p>
          )}
          {saison.teams.map((team) => (
            <TeamZeile key={team.id} team={team} />
          ))}

          {/* Neues Team Formular */}
          {zeigeNeuesTeam ? (
            <NeuesTeamFormular
              saisonId={saison.id}
              onAbbrechen={() => setZeigeNeuesTeam(false)}
            />
          ) : (
            <button
              onClick={() => setZeigeNeuesTeam(true)}
              className="text-sm text-[#88BF72] hover:text-[#76aa61] font-medium mt-1 flex items-center gap-1"
            >
              + Team hinzufügen
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Einzelne Team-Zeile
// =============================================================
function TeamZeile({ team }: { team: Team }) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  function loeschen() {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await teamLoeschen(team.id);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50 hover:bg-gray-100 group">
        <div className="flex items-center gap-3">
          {/* Grüner Akzentpunkt */}
          <div className="w-2 h-2 rounded-full bg-[#88BF72]" />
          <span className="text-sm font-medium text-[#2D3A3B]">{team.bezeichnung}</span>
          <span className="text-xs text-gray-400">Jg. {team.jahrgang}</span>
        </div>

        {/* Löschen nur sichtbar beim Hover */}
        <BestaetigenDialog
          titel="Team löschen?"
          beschreibung={`Team "${team.bezeichnung}" (Jg. ${team.jahrgang}) wird unwiderruflich gelöscht.`}
          onBestaetigen={loeschen}
          isPending={isPending}
        >
          <Button
            variant="ghost"
            size="sm"
            disabled={isPending}
            className="sm:opacity-0 sm:group-hover:opacity-100 text-red-400 hover:text-red-600 hover:bg-red-50 text-xs h-7"
          >
            {isPending ? "..." : "Entfernen"}
          </Button>
        </BestaetigenDialog>
      </div>

      {/* Fehlermeldung des Teams */}
      {fehler && (
        <p className="mt-1 mx-3 text-xs text-red-600 bg-red-50 px-3 py-1.5 rounded-lg">
          {fehler}
        </p>
      )}
    </div>
  );
}

// =============================================================
// Formular: Neues Team
// =============================================================
function NeuesTeamFormular({
  saisonId,
  onAbbrechen,
}: {
  saisonId: number;
  onAbbrechen: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);

  function absenden(formData: FormData) {
    // saisonId muss als Hidden-Field mitgeschickt werden
    formData.set("saisonId", String(saisonId));
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await teamErstellen(formData);
      if (ergebnis?.fehler) {
        setFehler(ergebnis.fehler);
      } else {
        onAbbrechen(); // Formular schließen nach Erfolg
      }
    });
  }

  return (
    <div className="bg-[#88BF72]/5 rounded-lg border border-[#88BF72]/30 p-3 mt-2">
      <form action={absenden} className="flex flex-wrap gap-3 items-end">

        {/* Teambezeichnung (z.B. "U15") */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Bezeichnung</label>
          <input
            name="bezeichnung"
            placeholder="z.B. U15"
            required
            autoFocus
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-full sm:w-40 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
          />
        </div>

        {/* Jahrgang (z.B. 2012) */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Jahrgang</label>
          <input
            name="jahrgang"
            type="number"
            placeholder="z.B. 2012"
            min={2000}
            max={2030}
            required
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-full sm:w-28 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
          />
        </div>

        {/* Buttons */}
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={isPending}
            size="sm"
            className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
          >
            {isPending ? "..." : "Speichern"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAbbrechen}
            disabled={isPending}
          >
            Abbrechen
          </Button>
        </div>
      </form>

      {/* Fehlermeldung */}
      {fehler && (
        <p className="mt-2 text-xs text-red-600 bg-red-50 px-3 py-1.5 rounded-lg">{fehler}</p>
      )}
    </div>
  );
}
