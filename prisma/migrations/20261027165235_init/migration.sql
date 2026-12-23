-- CreateTable
CREATE TABLE "nutzer" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "passwortHash" TEXT NOT NULL,
    "vorname" TEXT NOT NULL,
    "nachname" TEXT NOT NULL,
    "istAdmin" BOOLEAN NOT NULL DEFAULT false,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nutzer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_rechte" (
    "id" SERIAL NOT NULL,
    "nutzerId" INTEGER NOT NULL,
    "teamId" INTEGER NOT NULL,
    "kannLesen" BOOLEAN NOT NULL DEFAULT true,
    "kannSchreiben" BOOLEAN NOT NULL DEFAULT false,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_rechte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saisons" (
    "id" SERIAL NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "startJahr" INTEGER NOT NULL,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saisons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" SERIAL NOT NULL,
    "saisonId" INTEGER NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "jahrgang" INTEGER NOT NULL,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spieler" (
    "id" SERIAL NOT NULL,
    "vorname" TEXT NOT NULL,
    "nachname" TEXT NOT NULL,
    "geburtsdatum" DATE NOT NULL,
    "rueckennummer" INTEGER,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "spieler_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_spieler" (
    "teamId" INTEGER NOT NULL,
    "spielerId" INTEGER NOT NULL,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_spieler_pkey" PRIMARY KEY ("teamId","spielerId")
);

-- CreateTable
CREATE TABLE "trainingseinheiten" (
    "id" SERIAL NOT NULL,
    "teamId" INTEGER NOT NULL,
    "datum" DATE NOT NULL,
    "uhrzeit" TIME NOT NULL,
    "dauerMinuten" INTEGER NOT NULL,
    "ort" TEXT NOT NULL,
    "notizen" TEXT,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trainingseinheiten_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainings_anwesenheiten" (
    "trainingseinheitId" INTEGER NOT NULL,
    "spielerId" INTEGER NOT NULL,

    CONSTRAINT "trainings_anwesenheiten_pkey" PRIMARY KEY ("trainingseinheitId","spielerId")
);

-- CreateTable
CREATE TABLE "trainings_gaeste" (
    "id" SERIAL NOT NULL,
    "trainingseinheitId" INTEGER NOT NULL,
    "spielerId" INTEGER,
    "probespielerVorname" TEXT,
    "probespielerNachname" TEXT,
    "probespielerGeburt" DATE,
    "probespielerVerein" TEXT,

    CONSTRAINT "trainings_gaeste_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainingsschwerpunkte" (
    "id" SERIAL NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "farbe" TEXT,
    "teamId" INTEGER,

    CONSTRAINT "trainingsschwerpunkte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainingseinheit_schwerpunkte" (
    "trainingseinheitId" INTEGER NOT NULL,
    "schwerpunktId" INTEGER NOT NULL,

    CONSTRAINT "trainingseinheit_schwerpunkte_pkey" PRIMARY KEY ("trainingseinheitId","schwerpunktId")
);

-- CreateTable
CREATE TABLE "techniken" (
    "id" SERIAL NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "farbe" TEXT,
    "teamId" INTEGER,

    CONSTRAINT "techniken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainingseinheit_techniken" (
    "trainingseinheitId" INTEGER NOT NULL,
    "technikId" INTEGER NOT NULL,

    CONSTRAINT "trainingseinheit_techniken_pkey" PRIMARY KEY ("trainingseinheitId","technikId")
);

-- CreateTable
CREATE TABLE "spiele" (
    "id" SERIAL NOT NULL,
    "teamId" INTEGER NOT NULL,
    "datum" DATE NOT NULL,
    "uhrzeit" TIME NOT NULL,
    "dauerMinuten" INTEGER NOT NULL,
    "ort" TEXT NOT NULL,
    "gegner" TEXT NOT NULL,
    "istHeimspiel" BOOLEAN NOT NULL,
    "toreHeim" INTEGER,
    "toreGast" INTEGER,
    "notizen" TEXT,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "spiele_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spiel_teilnahmen" (
    "id" SERIAL NOT NULL,
    "spielId" INTEGER NOT NULL,
    "spielerId" INTEGER NOT NULL,
    "einsatzMinuten" INTEGER,

    CONSTRAINT "spiel_teilnahmen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "nutzer_username_key" ON "nutzer"("username");

-- CreateIndex
CREATE UNIQUE INDEX "team_rechte_nutzerId_teamId_key" ON "team_rechte"("nutzerId", "teamId");

-- CreateIndex
CREATE UNIQUE INDEX "saisons_bezeichnung_key" ON "saisons"("bezeichnung");

-- CreateIndex
CREATE UNIQUE INDEX "spiel_teilnahmen_spielId_spielerId_key" ON "spiel_teilnahmen"("spielId", "spielerId");

-- AddForeignKey
ALTER TABLE "team_rechte" ADD CONSTRAINT "team_rechte_nutzerId_fkey" FOREIGN KEY ("nutzerId") REFERENCES "nutzer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_rechte" ADD CONSTRAINT "team_rechte_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_saisonId_fkey" FOREIGN KEY ("saisonId") REFERENCES "saisons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_spieler" ADD CONSTRAINT "team_spieler_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_spieler" ADD CONSTRAINT "team_spieler_spielerId_fkey" FOREIGN KEY ("spielerId") REFERENCES "spieler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainingseinheiten" ADD CONSTRAINT "trainingseinheiten_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainings_anwesenheiten" ADD CONSTRAINT "trainings_anwesenheiten_trainingseinheitId_fkey" FOREIGN KEY ("trainingseinheitId") REFERENCES "trainingseinheiten"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainings_anwesenheiten" ADD CONSTRAINT "trainings_anwesenheiten_spielerId_fkey" FOREIGN KEY ("spielerId") REFERENCES "spieler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainings_gaeste" ADD CONSTRAINT "trainings_gaeste_trainingseinheitId_fkey" FOREIGN KEY ("trainingseinheitId") REFERENCES "trainingseinheiten"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainings_gaeste" ADD CONSTRAINT "trainings_gaeste_spielerId_fkey" FOREIGN KEY ("spielerId") REFERENCES "spieler"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainingsschwerpunkte" ADD CONSTRAINT "trainingsschwerpunkte_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainingseinheit_schwerpunkte" ADD CONSTRAINT "trainingseinheit_schwerpunkte_trainingseinheitId_fkey" FOREIGN KEY ("trainingseinheitId") REFERENCES "trainingseinheiten"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainingseinheit_schwerpunkte" ADD CONSTRAINT "trainingseinheit_schwerpunkte_schwerpunktId_fkey" FOREIGN KEY ("schwerpunktId") REFERENCES "trainingsschwerpunkte"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "techniken" ADD CONSTRAINT "techniken_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainingseinheit_techniken" ADD CONSTRAINT "trainingseinheit_techniken_trainingseinheitId_fkey" FOREIGN KEY ("trainingseinheitId") REFERENCES "trainingseinheiten"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trainingseinheit_techniken" ADD CONSTRAINT "trainingseinheit_techniken_technikId_fkey" FOREIGN KEY ("technikId") REFERENCES "techniken"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spiele" ADD CONSTRAINT "spiele_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spiel_teilnahmen" ADD CONSTRAINT "spiel_teilnahmen_spielId_fkey" FOREIGN KEY ("spielId") REFERENCES "spiele"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spiel_teilnahmen" ADD CONSTRAINT "spiel_teilnahmen_spielerId_fkey" FOREIGN KEY ("spielerId") REFERENCES "spieler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
