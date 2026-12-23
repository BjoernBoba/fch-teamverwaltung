// =============================================================
// components/admin/NutzerListe.tsx – Interaktive Nutzerverwaltung
// =============================================================
// Client Component: Nutzerkarten mit Teamrechten, Formulare zum Anlegen/Löschen.

"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { BestaetigenDialog } from "@/components/ui/bestaetigen-dialog";
import {
  nutzerErstellen,
  nutzerLoeschen,
  passwortZuruecksetzen,
  teamRechtHinzufuegen,
  teamRechtEntfernen,
  schreibrechtUmschalten,
} from "@/app/(protected)/admin/nutzer/actions";

// Typen passend zu den Prisma-Modellen
type TeamRecht = {
  id: number;
  teamId: number;
  kannLesen: boolean;
  kannSchreiben: boolean;
  team: { id: number; bezeichnung: string; saison: { bezeichnung: string } };
};

type Nutzer = {
  id: number;
  username: string;
  vorname: string;
  nachname: string;
  istAdmin: boolean;
  erstelltAm: Date;
  teamRechte: TeamRecht[];
};

// Alle Teams (für das Teamrechte-Formular)
type TeamOption = {
  id: number;
  bezeichnung: string;
  saison: { bezeichnung: string };
};

type Props = {
  nutzer: Nutzer[];
  alleTeams: TeamOption[];
  aktuelleNutzerId: number; // eingeloggter Nutzer – darf sich nicht selbst löschen
};

// =============================================================
// Hauptkomponente
// =============================================================
export default function NutzerListe({ nutzer, alleTeams, aktuelleNutzerId }: Props) {
  const [offenerNutzerId, setOffenerNutzerId] = useState<number | null>(null);
  const [zeigeNeuerNutzer, setZeigeNeuerNutzer] = useState(false);

  return (
    <div className="space-y-4">

      {/* Neuen Nutzer anlegen */}
      {!zeigeNeuerNutzer ? (
        <Button
          onClick={() => setZeigeNeuerNutzer(true)}
          className="bg-[#88BF72] hover:bg-[#76aa61] text-white"
        >
          + Neuen Nutzer anlegen
        </Button>
      ) : (
        <NeuerNutzerFormular onAbbrechen={() => setZeigeNeuerNutzer(false)} />
      )}

      {/* Nutzerliste */}
      {nutzer.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
          Noch keine Nutzer vorhanden.
        </div>
      ) : (
        nutzer.map((n) => (
          <NutzerKarte
            key={n.id}
            nutzer={n}
            alleTeams={alleTeams}
            istAktuellerNutzer={n.id === aktuelleNutzerId}
            istOffen={offenerNutzerId === n.id}
            onToggle={() => setOffenerNutzerId(offenerNutzerId === n.id ? null : n.id)}
          />
        ))
      )}
    </div>
  );
}

// =============================================================
// Formular: Neuer Nutzer
// =============================================================
function NeuerNutzerFormular({ onAbbrechen }: { onAbbrechen: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);
  const [istAdmin, setIstAdmin] = useState(false);

  function absenden(formData: FormData) {
    formData.set("istAdmin", String(istAdmin));
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await nutzerErstellen(formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else onAbbrechen();
    });
  }

  return (
    <div className="bg-white rounded-xl border-2 border-[#88BF72] p-5">
      <h3 className="font-semibold text-[#2D3A3B] mb-4 text-lg tracking-wide uppercase">
        Neuen Nutzer anlegen
      </h3>
      <form action={absenden} className="space-y-4">

        {/* Name */}
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Vorname</label>
            <input
              name="vorname"
              placeholder="z.B. Thomas"
              required
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-44 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Nachname</label>
            <input
              name="nachname"
              placeholder="z.B. Müller"
              required
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-44 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
            />
          </div>
        </div>

        {/* Login-Daten */}
        <div className="flex flex-wrap gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Username</label>
            <input
              name="username"
              placeholder="z.B. thomas.mueller"
              required
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Passwort</label>
            <input
              name="passwort"
              type="password"
              placeholder="mind. 6 Zeichen"
              required
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
            />
          </div>
        </div>

        {/* Admin-Toggle */}
        <label className="flex items-center gap-3 cursor-pointer w-fit">
          <div
            onClick={() => setIstAdmin(!istAdmin)}
            className={`relative w-10 h-6 rounded-full transition-colors ${istAdmin ? "bg-[#88BF72]" : "bg-gray-300"}`}
          >
            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${istAdmin ? "translate-x-5" : "translate-x-1"}`} />
          </div>
          <span className="text-sm text-gray-700">Administrator-Rechte</span>
        </label>

        {/* Buttons */}
        <div className="flex gap-2 pt-1">
          <Button type="submit" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white">
            {isPending ? "Speichern..." : "Nutzer anlegen"}
          </Button>
          <Button type="button" variant="outline" onClick={onAbbrechen} disabled={isPending}>
            Abbrechen
          </Button>
        </div>
      </form>

      {fehler && (
        <p className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>
      )}
    </div>
  );
}

// =============================================================
// Nutzerkarte (aufklappbar)
// =============================================================
function NutzerKarte({
  nutzer,
  alleTeams,
  istAktuellerNutzer,
  istOffen,
  onToggle,
}: {
  nutzer: Nutzer;
  alleTeams: TeamOption[];
  istAktuellerNutzer: boolean;
  istOffen: boolean;
  onToggle: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);
  const [zeigePasswortReset, setZeigePasswortReset] = useState(false);

  function loeschen() {
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await nutzerLoeschen(nutzer.id);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
    });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">

      {/* Nutzer-Header */}
      <div className="flex items-center justify-between p-4">
        <button onClick={onToggle} className="flex items-center gap-3 flex-1 text-left">
          <span className="text-[#88BF72] font-bold text-lg">{istOffen ? "▾" : "▸"}</span>
          <div>
            {/* Avatar-Initialen */}
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#2D3A3B] text-white text-xs font-bold mr-2">
              {nutzer.vorname[0]}{nutzer.nachname[0]}
            </span>
            <span className="font-semibold text-[#2D3A3B]" style={{fontFamily: 'var(--font-oswald)'}}>
              {nutzer.vorname} {nutzer.nachname}
            </span>
            <span className="ml-2 text-sm text-gray-400">@{nutzer.username}</span>
            {nutzer.istAdmin && (
              <span className="ml-2 text-xs bg-[#2D3A3B] text-white px-2 py-0.5 rounded-full">Admin</span>
            )}
            {istAktuellerNutzer && (
              <span className="ml-2 text-xs bg-[#88BF72]/20 text-[#88BF72] px-2 py-0.5 rounded-full">Du</span>
            )}
          </div>
        </button>

        {/* Aktionsbuttons */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setZeigePasswortReset(!zeigePasswortReset); }}
            className="text-xs text-gray-500"
          >
            Passwort
          </Button>
          {!istAktuellerNutzer && (
            <BestaetigenDialog
              titel="Nutzer löschen?"
              beschreibung={`"${nutzer.vorname} ${nutzer.nachname}" (@${nutzer.username}) wird unwiderruflich gelöscht.`}
              onBestaetigen={loeschen}
              isPending={isPending}
            >
              <Button
                variant="outline"
                size="sm"
                disabled={isPending}
                className="text-red-500 border-red-200 hover:bg-red-50 text-xs"
              >
                {isPending ? "..." : "Löschen"}
              </Button>
            </BestaetigenDialog>
          )}
        </div>
      </div>

      {fehler && (
        <p className="mx-4 mb-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{fehler}</p>
      )}

      {/* Passwort zurücksetzen */}
      {zeigePasswortReset && (
        <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
          <PasswortResetFormular
            nutzerId={nutzer.id}
            onErfolg={() => setZeigePasswortReset(false)}
          />
        </div>
      )}

      {/* Aufgeklappt: Teamrechte */}
      {istOffen && (
        <div className="border-t border-gray-100 px-4 pb-4 pt-3 space-y-3">

          {/* Admins haben implizit Vollzugriff – keine manuellen Teamrechte nötig */}
          {nutzer.istAdmin ? (
            <div className="flex items-center gap-2 py-2 text-sm text-[#88BF72]">
              <span className="text-base">✓</span>
              <span className="font-medium">Vollzugriff auf alle Teams (Admin)</span>
            </div>
          ) : (
            <>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Teamrechte</p>

              {/* Bestehende Rechte */}
              {nutzer.teamRechte.length === 0 && (
                <p className="text-sm text-gray-400 italic">Noch keine Teamrechte vergeben.</p>
              )}
              {nutzer.teamRechte.map((recht) => (
                <TeamRechtZeile key={recht.id} recht={recht} />
              ))}

              {/* Neues Recht hinzufügen */}
              <TeamRechtFormular
                nutzerId={nutzer.id}
                alleTeams={alleTeams}
                bereitsZugewieseneTeamIds={nutzer.teamRechte.map((r) => r.teamId)}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================
// Formular: Passwort zurücksetzen
// =============================================================
function PasswortResetFormular({
  nutzerId,
  onErfolg,
}: {
  nutzerId: number;
  onErfolg: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);
  const [erfolg, setErfolg] = useState(false);

  function absenden(formData: FormData) {
    formData.set("nutzerId", String(nutzerId));
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await passwortZuruecksetzen(formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
      else {
        setErfolg(true);
        setTimeout(onErfolg, 1500); // kurz Erfolgsmeldung zeigen, dann schließen
      }
    });
  }

  if (erfolg) {
    return <p className="text-sm text-[#88BF72] font-medium">✓ Passwort wurde gesetzt.</p>;
  }

  return (
    <form action={absenden} className="flex flex-wrap gap-3 items-end">
      <div className="flex flex-col gap-1">
        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Neues Passwort</label>
        <input
          name="neuesPasswort"
          type="password"
          placeholder="mind. 6 Zeichen"
          required
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#88BF72]"
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending} className="bg-[#2D3A3B] hover:bg-[#3d4f50] text-white">
          {isPending ? "..." : "Setzen"}
        </Button>
      </div>
      {fehler && <p className="w-full text-xs text-red-600">{fehler}</p>}
    </form>
  );
}

// =============================================================
// Einzelne Teamrecht-Zeile
// =============================================================
function TeamRechtZeile({ recht }: { recht: TeamRecht }) {
  const [isPending, startTransition] = useTransition();

  function entfernen() {
    startTransition(async () => {
      await teamRechtEntfernen(recht.id);
    });
  }

  function schreibrechtToggle() {
    startTransition(async () => {
      await schreibrechtUmschalten(recht.id, !recht.kannSchreiben);
    });
  }

  return (
    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-gray-50 group">
      <div className="flex items-center gap-3">
        <div className="w-2 h-2 rounded-full bg-[#88BF72]" />
        <div>
          <span className="text-sm font-medium text-[#2D3A3B]">{recht.team.bezeichnung}</span>
          <span className="ml-1 text-xs text-gray-400">{recht.team.saison.bezeichnung}</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Schreib-Toggle */}
        <button
          onClick={schreibrechtToggle}
          disabled={isPending}
          title={recht.kannSchreiben ? "Schreibrecht entfernen" : "Schreibrecht vergeben"}
          className={`text-xs px-2 py-1 rounded-full border transition-colors ${
            recht.kannSchreiben
              ? "bg-[#88BF72]/15 text-[#88BF72] border-[#88BF72]/30 font-medium"
              : "bg-gray-100 text-gray-400 border-gray-200"
          }`}
        >
          {recht.kannSchreiben ? "Lesen + Schreiben" : "Nur Lesen"}
        </button>

        {/* Entfernen */}
        <Button
          variant="ghost"
          size="sm"
          onClick={entfernen}
          disabled={isPending}
          className="sm:opacity-0 sm:group-hover:opacity-100 text-red-400 hover:text-red-600 hover:bg-red-50 text-xs h-7"
        >
          ✕
        </Button>
      </div>
    </div>
  );
}

// =============================================================
// Formular: Teamrecht hinzufügen
// =============================================================
function TeamRechtFormular({
  nutzerId,
  alleTeams,
  bereitsZugewieseneTeamIds,
}: {
  nutzerId: number;
  alleTeams: TeamOption[];
  bereitsZugewieseneTeamIds: number[];
}) {
  const [isPending, startTransition] = useTransition();
  const [fehler, setFehler] = useState<string | null>(null);
  const [kannSchreiben, setKannSchreiben] = useState(false);

  // Nur Teams anzeigen die noch nicht zugewiesen sind
  const verfuegbareTeams = alleTeams.filter(
    (t) => !bereitsZugewieseneTeamIds.includes(t.id)
  );

  function absenden(formData: FormData) {
    formData.set("nutzerId", String(nutzerId));
    formData.set("kannSchreiben", String(kannSchreiben));
    setFehler(null);
    startTransition(async () => {
      const ergebnis = await teamRechtHinzufuegen(formData);
      if (ergebnis?.fehler) setFehler(ergebnis.fehler);
    });
  }

  if (verfuegbareTeams.length === 0) return null;

  return (
    <form action={absenden} className="flex flex-wrap gap-3 items-end pt-1">
      {/* Team-Auswahl */}
      <div className="flex flex-col gap-1">
        <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Team hinzufügen</label>
        <select
          name="teamId"
          required
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm w-52 focus:outline-none focus:ring-2 focus:ring-[#88BF72] bg-white"
        >
          <option value="">Team wählen...</option>
          {verfuegbareTeams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.saison.bezeichnung} – {team.bezeichnung}
            </option>
          ))}
        </select>
      </div>

      {/* Schreibrecht-Toggle */}
      <label className="flex items-center gap-2 cursor-pointer mb-0.5">
        <div
          onClick={() => setKannSchreiben(!kannSchreiben)}
          className={`relative w-8 h-5 rounded-full transition-colors cursor-pointer ${kannSchreiben ? "bg-[#88BF72]" : "bg-gray-300"}`}
        >
          <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${kannSchreiben ? "translate-x-3.5" : "translate-x-0.5"}`} />
        </div>
        <span className="text-xs text-gray-600">Schreibrecht</span>
      </label>

      <Button type="submit" size="sm" disabled={isPending} className="bg-[#88BF72] hover:bg-[#76aa61] text-white mb-0.5">
        {isPending ? "..." : "Hinzufügen"}
      </Button>

      {fehler && <p className="w-full text-xs text-red-600">{fehler}</p>}
    </form>
  );
}
