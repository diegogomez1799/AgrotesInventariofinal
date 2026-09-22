-- CreateTable
CREATE TABLE "bodegas_erp" (
    "id" BIGSERIAL NOT NULL,
    "codigo" VARCHAR(100),
    "nombre" VARCHAR(255) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bodegas_erp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bodegas_valorizado" (
    "id" BIGSERIAL NOT NULL,
    "nombre" VARCHAR(255) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bodegas_valorizado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bodegas_correlacion" (
    "id" BIGSERIAL NOT NULL,
    "bodega_erp_id" BIGINT NOT NULL,
    "bodega_valorizado_id" BIGINT NOT NULL,
    "nombre_mostrar" VARCHAR(255) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bodegas_correlacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productos" (
    "id" BIGSERIAL NOT NULL,
    "codigo" VARCHAR(100) NOT NULL,
    "nombre" TEXT NOT NULL,
    "unidad_medida" VARCHAR(50),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "productos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "importaciones_erp" (
    "id" BIGSERIAL NOT NULL,
    "nombre_archivo" VARCHAR(500) NOT NULL,
    "hash_archivo" VARCHAR(128),
    "organizacion" VARCHAR(255) NOT NULL,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "fecha_inicio" DATE,
    "fecha_fin" DATE,
    "total_filas" INTEGER NOT NULL DEFAULT 0,
    "filas_nuevas" INTEGER NOT NULL DEFAULT 0,
    "filas_actualizadas" INTEGER NOT NULL DEFAULT 0,
    "filas_sin_cambios" INTEGER NOT NULL DEFAULT 0,
    "filas_error" INTEGER NOT NULL DEFAULT 0,
    "estado" VARCHAR(30) NOT NULL DEFAULT 'PROCESANDO',
    "mensaje_error" TEXT,
    "fecha_importacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "importaciones_erp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_erp" (
    "id" BIGSERIAL NOT NULL,
    "bodega_erp_id" BIGINT NOT NULL,
    "producto_id" BIGINT NOT NULL,
    "importacion_id" BIGINT NOT NULL,
    "fecha_movimiento" TIMESTAMPTZ(6) NOT NULL,
    "socio_negocio" VARCHAR(255),
    "documento" VARCHAR(150),
    "numero_documento_referencia" VARCHAR(150),
    "tipo_movimiento" VARCHAR(100),
    "cantidad_inicial" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "entrada" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "salida" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "cantidad_acumulada" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "estado_stock" VARCHAR(100),
    "observacion" TEXT,
    "fila_excel" INTEGER,
    "fecha_registro" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_erp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "importaciones_valorizado" (
    "id" BIGSERIAL NOT NULL,
    "nombre_archivo" VARCHAR(500) NOT NULL,
    "hash_archivo" VARCHAR(128),
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "total_filas" INTEGER NOT NULL DEFAULT 0,
    "filas_nuevas" INTEGER NOT NULL DEFAULT 0,
    "filas_actualizadas" INTEGER NOT NULL DEFAULT 0,
    "filas_sin_cambios" INTEGER NOT NULL DEFAULT 0,
    "filas_error" INTEGER NOT NULL DEFAULT 0,
    "estado" VARCHAR(30) NOT NULL DEFAULT 'PROCESANDO',
    "mensaje_error" TEXT,
    "fecha_importacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "importaciones_valorizado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "valorizados_mensuales" (
    "id" BIGSERIAL NOT NULL,
    "bodega_valorizado_id" BIGINT NOT NULL,
    "importacion_id" BIGINT,
    "anio" INTEGER NOT NULL,
    "mes" INTEGER NOT NULL,
    "nombre_archivo" VARCHAR(500),
    "estado" VARCHAR(30) NOT NULL DEFAULT 'ACTIVO',
    "fecha_importacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "valorizados_mensuales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "valorizado_detalle" (
    "id" BIGSERIAL NOT NULL,
    "valorizado_id" BIGINT NOT NULL,
    "producto_id" BIGINT NOT NULL,
    "codigo_producto" VARCHAR(100) NOT NULL,
    "nombre_producto" TEXT,
    "unidad_medida" VARCHAR(50),
    "cantidad" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "valor_unitario" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "valor_total" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "fila_excel" INTEGER,
    "hash_registro" VARCHAR(128),
    "fecha_creacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "valorizado_detalle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bodegas_erp_codigo_key" ON "bodegas_erp"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "bodegas_erp_nombre_key" ON "bodegas_erp"("nombre");

-- CreateIndex
CREATE INDEX "idx_bodegas_erp_activo" ON "bodegas_erp"("activo");

-- CreateIndex
CREATE UNIQUE INDEX "bodegas_valorizado_nombre_key" ON "bodegas_valorizado"("nombre");

-- CreateIndex
CREATE INDEX "idx_bodegas_valorizado_activo" ON "bodegas_valorizado"("activo");

-- CreateIndex
CREATE INDEX "idx_correlacion_activo" ON "bodegas_correlacion"("activo");

-- CreateIndex
CREATE INDEX "idx_correlacion_erp" ON "bodegas_correlacion"("bodega_erp_id");

-- CreateIndex
CREATE INDEX "idx_correlacion_valorizado" ON "bodegas_correlacion"("bodega_valorizado_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_correlacion_bodegas" ON "bodegas_correlacion"("bodega_erp_id", "bodega_valorizado_id");

-- CreateIndex
CREATE UNIQUE INDEX "productos_codigo_key" ON "productos"("codigo");

-- CreateIndex
CREATE INDEX "idx_productos_nombre" ON "productos"("nombre");

-- CreateIndex
CREATE INDEX "idx_importaciones_erp_fecha" ON "importaciones_erp"("fecha_importacion");

-- CreateIndex
CREATE INDEX "idx_importaciones_erp_hash" ON "importaciones_erp"("hash_archivo");

-- CreateIndex
CREATE INDEX "idx_importaciones_erp_organizacion" ON "importaciones_erp"("organizacion");

-- CreateIndex
CREATE INDEX "idx_importaciones_erp_periodo" ON "importaciones_erp"("anio", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "uq_importacion_erp_organizacion_periodo" ON "importaciones_erp"("organizacion", "anio", "mes");

-- CreateIndex
CREATE INDEX "idx_movimientos_bodega" ON "movimientos_erp"("bodega_erp_id");

-- CreateIndex
CREATE INDEX "idx_movimientos_bodega_fecha" ON "movimientos_erp"("bodega_erp_id", "fecha_movimiento");

-- CreateIndex
CREATE INDEX "idx_movimientos_documento" ON "movimientos_erp"("documento");

-- CreateIndex
CREATE INDEX "idx_movimientos_fecha" ON "movimientos_erp"("fecha_movimiento");

-- CreateIndex
CREATE INDEX "idx_movimientos_producto" ON "movimientos_erp"("producto_id");

-- CreateIndex
CREATE INDEX "idx_movimientos_producto_fecha" ON "movimientos_erp"("producto_id", "fecha_movimiento");

-- CreateIndex
CREATE INDEX "idx_movimientos_tipo" ON "movimientos_erp"("tipo_movimiento");

-- CreateIndex
CREATE INDEX "idx_movimientos_importacion" ON "movimientos_erp"("importacion_id");

-- CreateIndex
CREATE INDEX "idx_importaciones_valorizado_hash" ON "importaciones_valorizado"("hash_archivo");

-- CreateIndex
CREATE INDEX "idx_importaciones_valorizado_periodo" ON "importaciones_valorizado"("anio", "mes");

-- CreateIndex
CREATE INDEX "idx_valorizados_bodega" ON "valorizados_mensuales"("bodega_valorizado_id");

-- CreateIndex
CREATE INDEX "idx_valorizados_periodo" ON "valorizados_mensuales"("anio", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "uq_valorizado_bodega_periodo" ON "valorizados_mensuales"("bodega_valorizado_id", "anio", "mes");

-- CreateIndex
CREATE INDEX "idx_valorizado_detalle_codigo" ON "valorizado_detalle"("codigo_producto");

-- CreateIndex
CREATE INDEX "idx_valorizado_detalle_producto" ON "valorizado_detalle"("producto_id");

-- CreateIndex
CREATE INDEX "idx_valorizado_detalle_valorizado" ON "valorizado_detalle"("valorizado_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_valorizado_producto" ON "valorizado_detalle"("valorizado_id", "producto_id");

-- AddForeignKey
ALTER TABLE "bodegas_correlacion" ADD CONSTRAINT "bodegas_correlacion_bodega_erp_id_fkey" FOREIGN KEY ("bodega_erp_id") REFERENCES "bodegas_erp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bodegas_correlacion" ADD CONSTRAINT "bodegas_correlacion_bodega_valorizado_id_fkey" FOREIGN KEY ("bodega_valorizado_id") REFERENCES "bodegas_valorizado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_erp" ADD CONSTRAINT "movimientos_erp_bodega_erp_id_fkey" FOREIGN KEY ("bodega_erp_id") REFERENCES "bodegas_erp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_erp" ADD CONSTRAINT "movimientos_erp_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_erp" ADD CONSTRAINT "movimientos_erp_importacion_id_fkey" FOREIGN KEY ("importacion_id") REFERENCES "importaciones_erp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valorizados_mensuales" ADD CONSTRAINT "valorizados_mensuales_bodega_valorizado_id_fkey" FOREIGN KEY ("bodega_valorizado_id") REFERENCES "bodegas_valorizado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valorizados_mensuales" ADD CONSTRAINT "valorizados_mensuales_importacion_id_fkey" FOREIGN KEY ("importacion_id") REFERENCES "importaciones_valorizado"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valorizado_detalle" ADD CONSTRAINT "valorizado_detalle_valorizado_id_fkey" FOREIGN KEY ("valorizado_id") REFERENCES "valorizados_mensuales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "valorizado_detalle" ADD CONSTRAINT "valorizado_detalle_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
