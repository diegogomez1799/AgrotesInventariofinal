-- AlterTable
ALTER TABLE "historial_ciclos_lotes_herbicidas" ALTER COLUMN "fecha_inicio_nuevo" DROP NOT NULL,
ALTER COLUMN "fecha_fin_nuevo" DROP NOT NULL,
ALTER COLUMN "semanas_nuevo" DROP NOT NULL;
