-- AlterTable
ALTER TABLE "usuarios_herbicidas" ADD COLUMN     "finca_id" BIGINT;

-- CreateTable
CREATE TABLE "observaciones_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "finca_id" BIGINT NOT NULL,
    "usuario_id" BIGINT NOT NULL,
    "movimiento_id" BIGINT,
    "contenido" TEXT NOT NULL,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "observaciones_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_observaciones_herbicidas_finca_fecha" ON "observaciones_herbicidas"("finca_id", "fecha_creacion");

-- CreateIndex
CREATE INDEX "idx_observaciones_herbicidas_usuario" ON "observaciones_herbicidas"("usuario_id");

-- CreateIndex
CREATE INDEX "idx_observaciones_herbicidas_movimiento" ON "observaciones_herbicidas"("movimiento_id");

-- CreateIndex
CREATE INDEX "idx_usuarios_herbicidas_finca" ON "usuarios_herbicidas"("finca_id");

-- AddForeignKey
ALTER TABLE "usuarios_herbicidas" ADD CONSTRAINT "usuarios_herbicidas_finca_id_fkey" FOREIGN KEY ("finca_id") REFERENCES "fincas_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observaciones_herbicidas" ADD CONSTRAINT "observaciones_herbicidas_finca_id_fkey" FOREIGN KEY ("finca_id") REFERENCES "fincas_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observaciones_herbicidas" ADD CONSTRAINT "observaciones_herbicidas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observaciones_herbicidas" ADD CONSTRAINT "observaciones_herbicidas_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos_herbicidas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
