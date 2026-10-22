-- AlterTable
ALTER TABLE "lotes_herbicidas" ADD COLUMN     "fecha_fin_ciclo" TIMESTAMPTZ(6),
ADD COLUMN     "fecha_inicio_ciclo" TIMESTAMPTZ(6),
ADD COLUMN     "semanas_ciclo" INTEGER;

-- CreateTable
CREATE TABLE "configuracion_ciclo_herbicida" (
    "id" BIGSERIAL NOT NULL,
    "semanas_por_defecto" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "configuracion_ciclo_herbicida_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historial_ciclos_lotes_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "lote_id" BIGINT NOT NULL,
    "fecha_inicio_anterior" TIMESTAMPTZ(6),
    "fecha_fin_anterior" TIMESTAMPTZ(6),
    "semanas_anterior" INTEGER,
    "fecha_inicio_nuevo" TIMESTAMPTZ(6) NOT NULL,
    "fecha_fin_nuevo" TIMESTAMPTZ(6) NOT NULL,
    "semanas_nuevo" INTEGER NOT NULL,
    "motivo" VARCHAR(500) NOT NULL,
    "realizado_por_id" BIGINT NOT NULL,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historial_ciclos_lotes_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_configuracion_ciclo_herbicida_activo" ON "configuracion_ciclo_herbicida"("activo");

-- CreateIndex
CREATE INDEX "idx_historial_ciclo_lote" ON "historial_ciclos_lotes_herbicidas"("lote_id");

-- CreateIndex
CREATE INDEX "idx_historial_ciclo_usuario" ON "historial_ciclos_lotes_herbicidas"("realizado_por_id");

-- CreateIndex
CREATE INDEX "idx_lotes_herbicidas_fecha_fin_ciclo" ON "lotes_herbicidas"("fecha_fin_ciclo");

-- AddForeignKey
ALTER TABLE "historial_ciclos_lotes_herbicidas" ADD CONSTRAINT "historial_ciclos_lotes_herbicidas_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lotes_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historial_ciclos_lotes_herbicidas" ADD CONSTRAINT "historial_ciclos_lotes_herbicidas_realizado_por_id_fkey" FOREIGN KEY ("realizado_por_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
