-- CreateTable
CREATE TABLE "rectificaciones_movimientos_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "movimiento_id" BIGINT NOT NULL,
    "usuario_id" BIGINT NOT NULL,
    "valores_anteriores" JSONB NOT NULL,
    "valores_nuevos" JSONB NOT NULL,
    "motivo" TEXT NOT NULL,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rectificaciones_movimientos_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_rectificaciones_movimiento" ON "rectificaciones_movimientos_herbicidas"("movimiento_id");

-- CreateIndex
CREATE INDEX "idx_rectificaciones_usuario" ON "rectificaciones_movimientos_herbicidas"("usuario_id");

-- CreateIndex
CREATE INDEX "idx_rectificaciones_fecha" ON "rectificaciones_movimientos_herbicidas"("fecha_creacion");

-- AddForeignKey
ALTER TABLE "rectificaciones_movimientos_herbicidas" ADD CONSTRAINT "rectificaciones_movimientos_herbicidas_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rectificaciones_movimientos_herbicidas" ADD CONSTRAINT "rectificaciones_movimientos_herbicidas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
