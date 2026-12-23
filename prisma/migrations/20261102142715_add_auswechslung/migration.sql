-- CreateTable
CREATE TABLE "auswechslungen" (
    "id" SERIAL NOT NULL,
    "spielId" INTEGER NOT NULL,
    "rausSpielerId" INTEGER NOT NULL,
    "reinSpielerId" INTEGER NOT NULL,
    "minute" INTEGER,
    "erstelltAm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auswechslungen_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "auswechslungen" ADD CONSTRAINT "auswechslungen_spielId_fkey" FOREIGN KEY ("spielId") REFERENCES "spiele"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auswechslungen" ADD CONSTRAINT "auswechslungen_rausSpielerId_fkey" FOREIGN KEY ("rausSpielerId") REFERENCES "spieler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auswechslungen" ADD CONSTRAINT "auswechslungen_reinSpielerId_fkey" FOREIGN KEY ("reinSpielerId") REFERENCES "spieler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
