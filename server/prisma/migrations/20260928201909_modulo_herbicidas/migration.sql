-- CreateEnum
CREATE TYPE "rol_usuario_herbicida" AS ENUM ('SUPERADMIN', 'ALMACENISTA');

-- CreateEnum
CREATE TYPE "TipoMovimientoHerbicida" AS ENUM ('ENTRADA', 'SALIDA', 'AJUSTE');

-- CreateEnum
CREATE TYPE "TipoIrregularidadHerbicida" AS ENUM ('SUPERFICIE', 'CONSUMO');

-- CreateEnum
CREATE TYPE "EstadoIrregularidadHerbicida" AS ENUM ('PENDIENTE', 'REVISADA');

-- CreateTable
CREATE TABLE "usuarios_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "nombre" VARCHAR(255) NOT NULL,
    "usuario" VARCHAR(100) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "rol" "rol_usuario_herbicida" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "ultimo_acceso" TIMESTAMPTZ(6),
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fincas_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "codigo" VARCHAR(100),
    "nombre" VARCHAR(255) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fincas_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lotes_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "finca_id" BIGINT NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "area_neta" DECIMAL(18,4) NOT NULL,
    "area_bruta" DECIMAL(18,4),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lotes_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "codigo" VARCHAR(100),
    "nombre" VARCHAR(255) NOT NULL,
    "unidad_medida" VARCHAR(20) NOT NULL DEFAULT 'CC',
    "cc_por_hectarea" DECIMAL(18,6) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "tipo_movimiento" "TipoMovimientoHerbicida" NOT NULL,
    "herbicida_id" BIGINT NOT NULL,
    "finca_id" BIGINT,
    "lote_id" BIGINT,
    "nombre_operativo" VARCHAR(255),
    "registrado_por_id" BIGINT NOT NULL,
    "cantidad" DECIMAL(18,6) NOT NULL,
    "hectareas_registradas" DECIMAL(18,4),
    "area_neta_lote" DECIMAL(18,4),
    "dosis_recomendada" DECIMAL(18,6),
    "cantidad_recomendada" DECIMAL(18,6),
    "cantidad_utilizada" DECIMAL(18,6),
    "cantidad_exceso" DECIMAL(18,6),
    "observacion" TEXT,
    "fecha_movimiento" TIMESTAMPTZ(6) NOT NULL,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "irregularidades_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "movimiento_id" BIGINT NOT NULL,
    "tipo" "TipoIrregularidadHerbicida" NOT NULL,
    "estado" "EstadoIrregularidadHerbicida" NOT NULL DEFAULT 'PENDIENTE',
    "valor_referencia" DECIMAL(18,6),
    "valor_registrado" DECIMAL(18,6),
    "diferencia" DECIMAL(18,6),
    "descripcion" TEXT,
    "revisada_por_id" BIGINT,
    "fecha_revision" TIMESTAMPTZ(6),
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "irregularidades_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificaciones_herbicidas" (
    "id" BIGSERIAL NOT NULL,
    "irregularidad_id" BIGINT NOT NULL,
    "titulo" VARCHAR(255) NOT NULL,
    "mensaje" TEXT NOT NULL,
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "fecha_lectura" TIMESTAMPTZ(6),
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificaciones_herbicidas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_herbicidas_usuario_key" ON "usuarios_herbicidas"("usuario");

-- CreateIndex
CREATE INDEX "idx_usuarios_herbicidas_activo" ON "usuarios_herbicidas"("activo");

-- CreateIndex
CREATE INDEX "idx_usuarios_herbicidas_rol" ON "usuarios_herbicidas"("rol");

-- CreateIndex
CREATE UNIQUE INDEX "fincas_herbicidas_codigo_key" ON "fincas_herbicidas"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "fincas_herbicidas_nombre_key" ON "fincas_herbicidas"("nombre");

-- CreateIndex
CREATE INDEX "idx_fincas_herbicidas_activo" ON "fincas_herbicidas"("activo");

-- CreateIndex
CREATE INDEX "idx_lotes_herbicidas_finca" ON "lotes_herbicidas"("finca_id");

-- CreateIndex
CREATE INDEX "idx_lotes_herbicidas_activo" ON "lotes_herbicidas"("activo");

-- CreateIndex
CREATE UNIQUE INDEX "uq_lotes_herbicidas_finca_nombre" ON "lotes_herbicidas"("finca_id", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "herbicidas_codigo_key" ON "herbicidas"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "herbicidas_nombre_key" ON "herbicidas"("nombre");

-- CreateIndex
CREATE INDEX "idx_herbicidas_activo" ON "herbicidas"("activo");

-- CreateIndex
CREATE INDEX "idx_herbicidas_nombre" ON "herbicidas"("nombre");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_herbicida" ON "movimientos_herbicidas"("herbicida_id");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_herbicida_fecha" ON "movimientos_herbicidas"("herbicida_id", "fecha_movimiento");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_finca" ON "movimientos_herbicidas"("finca_id");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_lote" ON "movimientos_herbicidas"("lote_id");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_usuario" ON "movimientos_herbicidas"("registrado_por_id");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_tipo" ON "movimientos_herbicidas"("tipo_movimiento");

-- CreateIndex
CREATE INDEX "idx_movimientos_herbicidas_fecha" ON "movimientos_herbicidas"("fecha_movimiento");

-- CreateIndex
CREATE INDEX "idx_irregularidades_herbicidas_movimiento" ON "irregularidades_herbicidas"("movimiento_id");

-- CreateIndex
CREATE INDEX "idx_irregularidades_herbicidas_tipo" ON "irregularidades_herbicidas"("tipo");

-- CreateIndex
CREATE INDEX "idx_irregularidades_herbicidas_estado" ON "irregularidades_herbicidas"("estado");

-- CreateIndex
CREATE INDEX "idx_irregularidades_herbicidas_revisada_por" ON "irregularidades_herbicidas"("revisada_por_id");

-- CreateIndex
CREATE INDEX "idx_notificaciones_herbicidas_irregularidad" ON "notificaciones_herbicidas"("irregularidad_id");

-- CreateIndex
CREATE INDEX "idx_notificaciones_herbicidas_leida" ON "notificaciones_herbicidas"("leida");

-- CreateIndex
CREATE INDEX "idx_notificaciones_herbicidas_fecha" ON "notificaciones_herbicidas"("fecha_creacion");

-- AddForeignKey
ALTER TABLE "lotes_herbicidas" ADD CONSTRAINT "lotes_herbicidas_finca_id_fkey" FOREIGN KEY ("finca_id") REFERENCES "fincas_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_herbicidas" ADD CONSTRAINT "movimientos_herbicidas_herbicida_id_fkey" FOREIGN KEY ("herbicida_id") REFERENCES "herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_herbicidas" ADD CONSTRAINT "movimientos_herbicidas_finca_id_fkey" FOREIGN KEY ("finca_id") REFERENCES "fincas_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_herbicidas" ADD CONSTRAINT "movimientos_herbicidas_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lotes_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_herbicidas" ADD CONSTRAINT "movimientos_herbicidas_registrado_por_id_fkey" FOREIGN KEY ("registrado_por_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "irregularidades_herbicidas" ADD CONSTRAINT "irregularidades_herbicidas_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos_herbicidas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "irregularidades_herbicidas" ADD CONSTRAINT "irregularidades_herbicidas_revisada_por_id_fkey" FOREIGN KEY ("revisada_por_id") REFERENCES "usuarios_herbicidas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificaciones_herbicidas" ADD CONSTRAINT "notificaciones_herbicidas_irregularidad_id_fkey" FOREIGN KEY ("irregularidad_id") REFERENCES "irregularidades_herbicidas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
