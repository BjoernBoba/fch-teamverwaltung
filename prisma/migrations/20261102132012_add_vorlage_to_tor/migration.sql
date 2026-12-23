-- AlterTable
ALTER TABLE "tore" ADD COLUMN     "vorlagenSpielerId" INTEGER;

-- AddForeignKey
ALTER TABLE "tore" ADD CONSTRAINT "tore_vorlagenSpielerId_fkey" FOREIGN KEY ("vorlagenSpielerId") REFERENCES "spieler"("id") ON DELETE SET NULL ON UPDATE CASCADE;
