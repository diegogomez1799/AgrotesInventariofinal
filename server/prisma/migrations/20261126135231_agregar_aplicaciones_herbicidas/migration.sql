-- CreateEnum
CREATE TYPE "rol_movimiento_aplicacion_herbicida" AS ENUM ('PRINCIPAL', 'COMPLEMENTARIO');

-- AlterTable
ALTER TABLE "movimientos_herbicidas" ADD COLUMN     "aplicacion_id" BIGINT,
ADD COLUMN     "rol_en_aplicacion" "rol_movimiento_aplicacion_herbicida";

-- CreateTable
CREATE TABLE "aplicaciones_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "finca_id" BIGINT NOT NULL,
    "lote_id" BIGINT NOT NULL,
    "nombre_operativo" VARCHAR(255) NOT NULL,
    "registrado_por_id" BIGINT NOT NULL,
    "hectareas_registradas" DECIMAL(18,4) NOT NULL,
    "area_neta_lote" DECIMAL(18,4) NOT NULL,
    "fecha_aplicacion" TIMESTAMPTZ(6) NOT NULL,
    "observacion" TEXT,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "aplicaciones_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_aplicaciones_herbicidas_finca" ON "aplicaciones_herbicidas"("finca_id");

-- CreateIndex
CREATE INDEX "idx_aplicaciones_herbicidas_lote" ON "aplicaciones_herbicidas"("lote_id");

-- CreateIndex
CREATE INDEX "idx_aplicaciones_herbicidas_usuario" ON "aplicaciones_herbicidas"("registrado_por_id");

-- CreateIndex
CREATE INDEX "idx_aplicaciones_herbicidas_fecha" ON "aplicaciones_herbicidas"("fecha_aplicacion");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_aplicacion" ON "movimientos_herbicidas"("aplicacion_id");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_aplicacion_rol" ON "movimientos_herbicidas"("aplicacion_id", "rol_en_aplicacion");

-- AddForeignKey
ALTER TABLE "movimientos_herbicidas" ADD CONSTRAINT "movimientos_herbicidas_aplicacion_id_fkey" FOREIGN KEY ("aplicacion_id") REFERENCES "aplicaciones_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aplicaciones_herbicidas" ADD CONSTRAINT "aplicaciones_herbicidas_finca_id_fkey" FOREIGN KEY ("finca_id") REFERENCES "fincas_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aplicaciones_herbicidas" ADD CONSTRAINT "aplicaciones_herbicidas_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lotes_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "aplicaciones_herbicidas" ADD CONSTRAINT "aplicaciones_herbicidas_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
