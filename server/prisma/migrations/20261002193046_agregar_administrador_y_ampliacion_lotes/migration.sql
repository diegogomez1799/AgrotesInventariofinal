-- CreateEnum
CREATE TYPE "estado_solicitud_ampliacion_lote" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA');

-- AlterEnum
ALTER TYPE "rol_usuario_herbicida" ADD VALUE 'ADMINISTRADOR';

-- CreateTable
CREATE TABLE "solicitudes_ampliacion_lote_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "lote_id" BIGINT NOT NULL,
    "hectareas_solicitadas" DECIMAL(18,4) NOT NULL,
    "motivo" TEXT NOT NULL,
    "solicitada_por_id" BIGINT NOT NULL,
    "estado" "estado_solicitud_ampliacion_lote" NOT NULL DEFAULT 'PENDIENTE',
    "hectareas_autorizadas" DECIMAL(18,4),
    "revisada_por_id" BIGINT,
    "observacion_revision" TEXT,
    "fecha_revision" TIMESTAMPTZ(6),
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solicitudes_ampliacion_lote_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_solicitudes_ampliacion_lote" ON "solicitudes_ampliacion_lote_herbicidas"("lote_id");

-- CreateIndex
CREATE INDEX "idx_solicitudes_ampliacion_solicitada_por" ON "solicitudes_ampliacion_lote_herbicidas"("solicitada_por_id");

-- CreateIndex
CREATE INDEX "idx_solicitudes_ampliacion_revisada_por" ON "solicitudes_ampliacion_lote_herbicidas"("revisada_por_id");

-- CreateIndex
CREATE INDEX "idx_solicitudes_ampliacion_estado" ON "solicitudes_ampliacion_lote_herbicidas"("estado");

-- CreateIndex
CREATE INDEX "idx_solicitudes_ampliacion_fecha" ON "solicitudes_ampliacion_lote_herbicidas"("fecha_creacion");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_lote_tipo" ON "movimientos_herbicidas"("lote_id", "tipo_movimiento");

-- AddForeignKey
ALTER TABLE "solicitudes_ampliacion_lote_herbicidas" ADD CONSTRAINT "solicitudes_ampliacion_lote_herbicidas_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lotes_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitudes_ampliacion_lote_herbicidas" ADD CONSTRAINT "solicitudes_ampliacion_lote_herbicidas_solicitada_por_id_fkey" FOREIGN KEY ("solicitada_por_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitudes_ampliacion_lote_herbicidas" ADD CONSTRAINT "solicitudes_ampliacion_lote_herbicidas_revisada_por_id_fkey" FOREIGN KEY ("revisada_por_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
