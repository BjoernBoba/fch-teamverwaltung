-- CreateEnum
CREATE TYPE "StarkerFuss" AS ENUM ('RECHTS', 'LINKS', 'BEIDFUESSIG');

-- CreateEnum
CREATE TYPE "EinsatzStatus" AS ENUM ('STARTELF', 'BANK');

-- CreateEnum
CREATE TYPE "PlatzverweisTyp" AS ENUM ('ROT', 'ROTGELB', 'ZEITSTRAFE');

-- AlterTable
ALTER TABLE "spiel_teilnahmen" ADD COLUMN     "einsatzStatus" "EinsatzStatus";

-- AlterTable
ALTER TABLE "spieler" ADD COLUMN     "starkerFuss" "StarkerFuss";

-- CreateTable
CREATE TABLE "positionen" (
    "id" SERIAL NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "reihenfolge" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "positionen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spieler_positionen" (
    "id" SERIAL NOT NULL,
    "spielerId" INTEGER NOT NULL,
    "positionId" INTEGER NOT NULL,
    "prioritaet" INTEGER NOT NULL,

    CONSTRAINT "spieler_positionen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tore" (
    "id" SERIAL NOT NULL,
    "spielId" INTEGER NOT NULL,
    "spielerId" INTEGER,
    "minute" INTEGER,
    "istEigentor" BOOLEAN NOT NULL DEFAULT false,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platzverweise" (
    "id" SERIAL NOT NULL,
    "spielId" INTEGER NOT NULL,
    "spielerId" INTEGER NOT NULL,
    "minute" INTEGER,
    "typ" "PlatzverweisTyp" NOT NULL DEFAULT 'ROT',
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platzverweise_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "positionen_bezeichnung_key" ON "positionen"("bezeichnung");

-- CreateIndex
CREATE UNIQUE INDEX "spieler_positionen_spielerId_prioritaet_key" ON "spieler_positionen"("spielerId", "prioritaet");

-- CreateIndex
CREATE UNIQUE INDEX "spieler_positionen_spielerId_positionId_key" ON "spieler_positionen"("spielerId", "positionId");

-- AddForeignKey
ALTER TABLE "spieler_positionen" ADD CONSTRAINT "spieler_positionen_spielerId_fkey" FOREIGN KEY ("spielerId") REFERENCES "spieler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spieler_positionen" ADD CONSTRAINT "spieler_positionen_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "positionen"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tore" ADD CONSTRAINT "tore_spielId_fkey" FOREIGN KEY ("spielId") REFERENCES "spiele"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tore" ADD CONSTRAINT "tore_spielerId_fkey" FOREIGN KEY ("spielerId") REFERENCES "spieler"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platzverweise" ADD CONSTRAINT "platzverweise_spielId_fkey" FOREIGN KEY ("spielId") REFERENCES "spiele"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platzverweise" ADD CONSTRAINT "platzverweise_spielerId_fkey" FOREIGN KEY ("spielerId") REFERENCES "spieler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
