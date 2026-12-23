# FCH Teamverwaltung – Projektkontext für Claude

## Projektbeschreibung
Jugendteam-Verwaltungssystem für den FC 08 Homburg. Verwaltet Saisons, Teams, Spieler,
Trainingseinheiten (mit Anwesenheit, Schwerpunkten, Techniken), Spiele und Statistiken.
Nutzer-Login mit rollenbasiertem Zugriff (Admin / Trainer mit Lese-/Schreibrechten pro Team).

## Tech-Stack
- **Framework:** Next.js 16.4.3 (App Router, TypeScript)
- **Datenbank:** PostgreSQL via [Neon.tech](https://neon.tech) (Serverless, Free Tier)
- **ORM:** Prisma 7.10.1 mit `@prisma/adapter-pg`
- **Auth:** NextAuth v5 (beta) – Credentials Provider, JWT-Session
- **UI:** Tailwind CSS v4 + shadcn/ui
- **Hosting (geplant):** Vercel (Frontend) + Neon (DB)

## FCH Brand Colors (aus dem offiziellen Vereinswappen)
- **Grün:** `#88BF72` – Akzente, aktive Links, Buttons
- **Dunkelgrau:** `#2D3A3B` – Sidebar-Hintergrund, Überschriften
- Typografie: **Oswald** (Überschriften, uppercase) + **Inter** (Fließtext)

## Was bereits gebaut ist (Stand 2026-11-03)

### Basis & Auth
- [x] Next.js Setup, Prisma, NextAuth Login/Logout (case-insensitive)
- [x] Middleware-Routenschutz, Edge-Runtime-kompatible Auth-Architektur
- [x] FCH-Design: Sidebar (`#2D3A3B`), Akzente (`#88BF72`)
- [x] Admin: Saisons & Teams (`/admin/saisons`)
- [x] Admin: Nutzerverwaltung (`/admin/nutzer`) – Passwort vergeben, Teamrechte

### Spielerverwaltung (`/teams/[teamId]`)
- [x] Tab-Navigation Spieler | Training | Spiele
- [x] Spielerliste mit Sortierung + Mehrfach-Filter (Fuß + Position)
- [x] Positions-Chips: TW, IV, AV, ZDM, ZOM, FL, ST (satte Farben)
- [x] Spieler anlegen/bearbeiten/zuordnen, `BestaetigenDialog` für Löschungen
- [x] Inline-Warnung bei bereits vergebener Rückennummer

### Trainingseinheiten (`/teams/[teamId]/training`)
- [x] Übersicht (`TrainingsListe.tsx`): Karten mit Datum, Uhrzeit, Dauer, Ort, Anwesenheitsquote
- [x] Detailseite (`TrainingsDetail.tsx`): Stammdaten, Anwesenheit, Trainingsinhalte
- [x] Spielphasen (fest global), Schwerpunkte (teamspezifisch), `inhaltsnotizen` (Freitext)

### Spiele (`/teams/[teamId]/spiele`)
- [x] Spielübersicht mit Anlegen/Löschen
- [x] **StammdatenKarte**: Ort, Gegner, Dauer, Heim/Auswärts, Notizen (URL wird als Link gerendert)
- [x] **ErgebnisKarte**: `type="text" inputMode="numeric"`, Halbzeitergebnis, Teamnamen
- [x] **AufstellungsKarte** (Drag & Drop):
  - SVG-Spielfeld (viewBox 100×155), Spieler per DnD positionieren (positionX/Y in DB)
  - Ersatzbank-Strip + rechtes Panel (Startelf/Bank-Liste)
  - Sortierung: Torwart zuerst, dann aufsteigend Rückennummer
  - Chips auf Feld: `w-9 h-9`, Rückennummer/Initialen, Nachname (max. 10 Zeichen)
  - Startelf-Spieler erhalten automatisch `dauerMinuten` als Spielzeit beim Drop
  - "Aus Kader entfernen"-Dropzone (nur während Drag sichtbar)
  - **Gastspieler**: Suche (mind. 2 Zeichen), gelb-markiert, via `SpielTeilnahme` gespeichert
- [x] **Auswechslungen**: DB-Tabelle `Auswechslung`, Spielzeiten automatisch berechnet
- [x] **ToreKarte**: Torschütze, Vorlage, Minute, Eigentor, Zwischenstand-Badge
- [x] **PlatzverweiseKarte**: ROT, ROTGELB, ZEITSTRAFE mit Minute
- [x] **SpielNotizenKarte**: Freitext-Textarea, `spielNotizen String?` auf `Spiel`

## Schlüsseldateien
| Datei | Zweck |
|-------|-------|
| `components/teams/AufstellungsKarte.tsx` | Aufstellungseditor mit DnD, Auswechslungen, Gastspieler |
| `components/teams/SpielDetail.tsx` | Client-Komponente Spieldetail (alle Karten) |
| `app/(protected)/teams/[teamId]/spiele/[spielId]/page.tsx` | Server Component, lädt alle Daten |
| `app/(protected)/teams/[teamId]/spiele/actions.ts` | Server Actions inkl. `kaderSpeichern`, `spielNotizenSpeichern` |
| `prisma/schema.prisma` | Vollständiges Schema (inkl. `Auswechslung`, `Tor.standHeim/standGast`, `Spiel.spielNotizen`) |

## Migrationen (chronologisch)
- `20261027165235_init`
- `20261028140840_spieler_positionen_tore_platzverweise`
- Trainingseinheiten-Migration
- `20261029144038_add_inhaltsnotizen`
- `20261102134950_add_position_to_spielteilnahme`
- `20261102142715_add_auswechslung`
- `20261103092258_add_tor_zwischenstand_und_spiel_notizen`

## Mögliche nächste Schritte
- Trainingsstatistiken / Anwesenheitsauswertung über mehrere Einheiten
- Dashboard / Saisonübersicht
- Mobile Responsiveness (ca. 10–15h, AufstellungsKarte ist schwierigster Teil)
- Vercel Deployment

## Wichtige Architektur-Details
- `cacheComponents` und `partialPrefetching` in `next.config.ts` **deaktiviert**
- Prisma 7: `new PrismaClient({ adapter })` mit `@prisma/adapter-pg`
- Nach Schema-Änderungen: `npx prisma migrate dev --name <name>` → `npx prisma generate` → `rm -rf .next`
- `.env` enthält `DATABASE_URL` und `AUTH_SECRET` – nie committen
- **Admin-Zugriff:** Admins haben implizit Vollzugriff auf alle Teams – kein `TeamRecht` nötig
- **BestaetigenDialog:** kontrollierter `open`-State + `cloneElement` (kein `AlertDialogTrigger asChild`)
- **Hauptposition:** `positionen { where: { prioritaet: 1 } }` → `hauptposition === "Torwart"` für Sortierung

## Nutzer-Feedback / Präferenzen
- Jeder Code soll mit ausreichend deutschen Kommentaren versehen sein
- Vor jeder Code-Änderung kurze Übersicht zeigen und Bestätigung einholen
