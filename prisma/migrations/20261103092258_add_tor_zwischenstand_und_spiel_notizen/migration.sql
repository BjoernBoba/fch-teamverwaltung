-- AlterTable
ALTER TABLE "spiele" ADD COLUMN     "spielNotizen" TEXT;

-- AlterTable
ALTER TABLE "tore" ADD COLUMN     "standGast" INTEGER,
ADD COLUMN     "standHeim" INTEGER;
