-- ============================================================
-- AGROTES INVENTARIO
-- SCHEMA.SQL
-- ============================================================
--
-- BASE DE DATOS:
-- PostgreSQL
--
-- OBJETIVO:
-- Sistema backend independiente de la PWA.
--
-- FUENTES:
--   1. ERP
--   2. VALORIZADO MENSUAL
--
-- PRINCIPIO:
-- Cada fuente se almacena independientemente.
-- Posteriormente se relacionan mediante:
--
--   ERP
--      │
--      ├── bodegas_erp
--      │
--      ├── movimientos_erp
--      │
--      └── productos
--
--   VALORIZADO
--      │
--      ├── bodegas_valorizado
--      │
--      ├── valorizados_mensuales
--      └── valorizado_detalle
--
--   CORRELACIÓN
--      │
--      └── bodegas_correlacion
--
-- ============================================================


-- ============================================================
-- 1. LIMPIEZA
-- ============================================================
--
-- SOLO UTILIZAR DURANTE EL DESARROLLO INICIAL.
--
-- No contiene datos productivos todavía.
-- ============================================================

DROP TABLE IF EXISTS
    movimientos_erp,
    valorizado_detalle,
    valorizados_mensuales,
    bodegas_correlacion,
    bodegas_erp,
    bodegas_valorizado,
    productos,
    importaciones_erp,
    importaciones_valorizado
CASCADE;


-- ============================================================
-- 2. PRODUCTOS
-- ============================================================
--
-- Catálogo maestro de productos.
--
-- Tanto ERP como valorizado pueden hacer referencia
-- al mismo producto.
--
-- El código del producto es la identificación natural.
-- ============================================================

CREATE TABLE productos (
    id BIGSERIAL PRIMARY KEY,

    codigo VARCHAR(100) NOT NULL,

    nombre TEXT NOT NULL,

    unidad_medida VARCHAR(50),

    activo BOOLEAN NOT NULL DEFAULT TRUE,

    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_productos_codigo
        UNIQUE (codigo)
);


CREATE INDEX idx_productos_nombre
    ON productos (nombre);


-- ============================================================
-- 3. BODEGAS ERP
-- ============================================================
--
-- Representa exclusivamente las bodegas que vienen del ERP.
--
-- Ejemplo:
--
-- ERP:
--   VERDE01
--
-- ============================================================

CREATE TABLE bodegas_erp (
    id BIGSERIAL PRIMARY KEY,

    codigo VARCHAR(100),

    nombre VARCHAR(255) NOT NULL,

    activo BOOLEAN NOT NULL DEFAULT TRUE,

    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_bodegas_erp_codigo
        UNIQUE (codigo),

    CONSTRAINT uq_bodegas_erp_nombre
        UNIQUE (nombre)
);


CREATE INDEX idx_bodegas_erp_activo
    ON bodegas_erp (activo);


-- ============================================================
-- 4. BODEGAS VALORIZADO
-- ============================================================
--
-- Representa exclusivamente los nombres de almacén/bodega
-- encontrados en el valorizado.
--
-- NO depende del nombre de la hoja de Excel.
--
-- Ejemplo:
--
-- VALORIZADO:
--   BODEGA CASA VERDE GAIRA
--
-- ============================================================

CREATE TABLE bodegas_valorizado (
    id BIGSERIAL PRIMARY KEY,

    nombre VARCHAR(255) NOT NULL,

    activo BOOLEAN NOT NULL DEFAULT TRUE,

    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_bodegas_valorizado_nombre
        UNIQUE (nombre)
);


CREATE INDEX idx_bodegas_valorizado_activo
    ON bodegas_valorizado (activo);


-- ============================================================
-- 5. CORRELACIÓN DE BODEGAS
-- ============================================================
--
-- Une:
--
-- ERP:
--   VERDE01
--
-- con:
--
-- VALORIZADO:
--   BODEGA CASA VERDE GAIRA
--
-- y además define el nombre que verá el frontend.
--
-- Ejemplo:
--
-- ERP:
--   VERDE01
--
-- VALORIZADO:
--   BODEGA CASA VERDE GAIRA
--
-- FRONT:
--   CASA VERDE GAIRA
--
-- ============================================================

CREATE TABLE bodegas_correlacion (
    id BIGSERIAL PRIMARY KEY,

    bodega_erp_id BIGINT NOT NULL,

    bodega_valorizado_id BIGINT NOT NULL,

    nombre_mostrar VARCHAR(255) NOT NULL,

    activo BOOLEAN NOT NULL DEFAULT TRUE,

    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_correlacion_bodega_erp
        FOREIGN KEY (bodega_erp_id)
        REFERENCES bodegas_erp(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_correlacion_bodega_valorizado
        FOREIGN KEY (bodega_valorizado_id)
        REFERENCES bodegas_valorizado(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT uq_correlacion_bodegas
        UNIQUE (
            bodega_erp_id,
            bodega_valorizado_id
        )
);


CREATE INDEX idx_correlacion_erp
    ON bodegas_correlacion (bodega_erp_id);


CREATE INDEX idx_correlacion_valorizado
    ON bodegas_correlacion (bodega_valorizado_id);


CREATE INDEX idx_correlacion_activo
    ON bodegas_correlacion (activo);


-- ============================================================
-- 6. IMPORTACIONES ERP
-- ============================================================
--
-- Cada archivo ERP importado queda registrado.
--
-- Sirve para:
--
--   - saber qué archivo se cargó
--   - evitar duplicaciones
--   - mantener trazabilidad
--   - identificar cuándo fue importado
--
-- IMPORTANTE:
--
-- Esta tabla NO contiene los movimientos.
-- Solo representa la importación.
-- ============================================================

CREATE TABLE importaciones_erp (
    id BIGSERIAL PRIMARY KEY,

    nombre_archivo VARCHAR(500) NOT NULL,

    hash_archivo VARCHAR(128),

    fecha_inicio DATE,

    fecha_fin DATE,

    total_filas INTEGER NOT NULL DEFAULT 0,

    filas_nuevas INTEGER NOT NULL DEFAULT 0,

    filas_actualizadas INTEGER NOT NULL DEFAULT 0,

    filas_sin_cambios INTEGER NOT NULL DEFAULT 0,

    filas_error INTEGER NOT NULL DEFAULT 0,

    estado VARCHAR(30) NOT NULL DEFAULT 'PROCESANDO',

    mensaje_error TEXT,

    fecha_importacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_importaciones_erp_estado
        CHECK (
            estado IN (
                'PROCESANDO',
                'COMPLETADO',
                'ERROR'
            )
        )
);


CREATE INDEX idx_importaciones_erp_fecha
    ON importaciones_erp (fecha_importacion);


CREATE INDEX idx_importaciones_erp_hash
    ON importaciones_erp (hash_archivo);


-- ============================================================
-- 7. IMPORTACIONES VALORIZADO
-- ============================================================
--
-- Cada archivo valorizado importado queda registrado.
--
-- El valorizado se identifica principalmente por:
--
--   AÑO + MES + BODEGA
--
-- Esto permite controlar:
--
--   Enero 2026 → una importación
--   Febrero 2026 → otra
--
-- Si se vuelve a subir enero:
--
--   NO se crea otro valorizado.
--
-- Se puede actualizar el existente.
-- ============================================================

CREATE TABLE importaciones_valorizado (
    id BIGSERIAL PRIMARY KEY,

    nombre_archivo VARCHAR(500) NOT NULL,

    hash_archivo VARCHAR(128),

    anio INTEGER NOT NULL,

    mes INTEGER NOT NULL,

    total_filas INTEGER NOT NULL DEFAULT 0,

    filas_nuevas INTEGER NOT NULL DEFAULT 0,

    filas_actualizadas INTEGER NOT NULL DEFAULT 0,

    filas_sin_cambios INTEGER NOT NULL DEFAULT 0,

    filas_error INTEGER NOT NULL DEFAULT 0,

    estado VARCHAR(30) NOT NULL DEFAULT 'PROCESANDO',

    mensaje_error TEXT,

    fecha_importacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_importaciones_valorizado_mes
        CHECK (mes BETWEEN 1 AND 12),

    CONSTRAINT chk_importaciones_valorizado_estado
        CHECK (
            estado IN (
                'PROCESANDO',
                'COMPLETADO',
                'ERROR'
            )
        )
);


CREATE INDEX idx_importaciones_valorizado_periodo
    ON importaciones_valorizado (anio, mes);


CREATE INDEX idx_importaciones_valorizado_hash
    ON importaciones_valorizado (hash_archivo);


-- ============================================================
-- 8. VALORIZADOS MENSUALES
-- ============================================================
--
-- Representa el inventario físico confirmado de una bodega
-- durante un período mensual.
--
-- Ejemplo:
--
-- BODEGA CASA VERDE GAIRA
-- Enero 2026
--
-- Aquí NO almacenamos cada producto.
--
-- Esta tabla representa el encabezado del valorizado.
-- ============================================================

CREATE TABLE valorizados_mensuales (
    id BIGSERIAL PRIMARY KEY,

    bodega_valorizado_id BIGINT NOT NULL,

    importacion_id BIGINT,

    anio INTEGER NOT NULL,

    mes INTEGER NOT NULL,

    nombre_archivo VARCHAR(500),

    estado VARCHAR(30) NOT NULL DEFAULT 'ACTIVO',

    fecha_importacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_valorizados_bodega
        FOREIGN KEY (bodega_valorizado_id)
        REFERENCES bodegas_valorizado(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_valorizados_importacion
        FOREIGN KEY (importacion_id)
        REFERENCES importaciones_valorizado(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT chk_valorizados_mes
        CHECK (mes BETWEEN 1 AND 12),

    CONSTRAINT chk_valorizados_estado
        CHECK (
            estado IN (
                'ACTIVO',
                'ANULADO'
            )
        ),

    CONSTRAINT uq_valorizado_bodega_periodo
        UNIQUE (
            bodega_valorizado_id,
            anio,
            mes
        )
);


CREATE INDEX idx_valorizados_periodo
    ON valorizados_mensuales (anio, mes);


CREATE INDEX idx_valorizados_bodega
    ON valorizados_mensuales (bodega_valorizado_id);


-- ============================================================
-- 9. DETALLE DEL VALORIZADO
-- ============================================================
--
-- Aquí se guarda la cantidad física confirmada.
--
-- También:
--
--   precio unitario
--   valor total
--   producto
--
-- Cantidad:
--   100
--
-- Precio unidad:
--   5000
--
-- Total:
--   500000
--
-- ============================================================

CREATE TABLE valorizado_detalle (
    id BIGSERIAL PRIMARY KEY,

    valorizado_id BIGINT NOT NULL,

    producto_id BIGINT NOT NULL,

    codigo_producto VARCHAR(100) NOT NULL,

    nombre_producto TEXT,

    unidad_medida VARCHAR(50),

    cantidad NUMERIC(18,4) NOT NULL DEFAULT 0,

    valor_unitario NUMERIC(18,4) NOT NULL DEFAULT 0,

    valor_total NUMERIC(20,4) NOT NULL DEFAULT 0,

    fila_excel INTEGER,

    hash_registro VARCHAR(128),

    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_valorizado_detalle_valorizado
        FOREIGN KEY (valorizado_id)
        REFERENCES valorizados_mensuales(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_valorizado_detalle_producto
        FOREIGN KEY (producto_id)
        REFERENCES productos(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT uq_valorizado_producto
        UNIQUE (
            valorizado_id,
            producto_id
        )
);


CREATE INDEX idx_valorizado_detalle_producto
    ON valorizado_detalle (producto_id);


CREATE INDEX idx_valorizado_detalle_codigo
    ON valorizado_detalle (codigo_producto);


CREATE INDEX idx_valorizado_detalle_valorizado
    ON valorizado_detalle (valorizado_id);


-- ============================================================
-- 10. MOVIMIENTOS ERP
-- ============================================================
--
-- Esta es la tabla principal del ERP.
--
-- Cada movimiento conserva su fecha y todos los datos
-- relevantes para análisis posteriores.
--
-- NO se resume por producto.
--
-- Los movimientos permanecen individualmente.
--
-- Esto permite posteriormente:
--
--   - consultar por fecha
--   - consultar por producto
--   - consultar por bodega
--   - consultar entradas
--   - consultar salidas
--   - consultar documentos
--   - hacer gráficas
--   - hacer conciliaciones
-- ============================================================

CREATE TABLE movimientos_erp (
    id BIGSERIAL PRIMARY KEY,

    bodega_erp_id BIGINT NOT NULL,

    producto_id BIGINT NOT NULL,

    importacion_id BIGINT,

    fecha_movimiento TIMESTAMPTZ NOT NULL,

    documento VARCHAR(150),

    numero_documento_referencia VARCHAR(150),

    tipo_movimiento VARCHAR(100),

    entrada NUMERIC(18,4) NOT NULL DEFAULT 0,

    salida NUMERIC(18,4) NOT NULL DEFAULT 0,

    cantidad NUMERIC(18,4) NOT NULL DEFAULT 0,

    observacion TEXT,

    fila_excel INTEGER,

    hash_movimiento VARCHAR(128) NOT NULL,

    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_movimientos_bodega
        FOREIGN KEY (bodega_erp_id)
        REFERENCES bodegas_erp(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_movimientos_producto
        FOREIGN KEY (producto_id)
        REFERENCES productos(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_movimientos_importacion
        FOREIGN KEY (importacion_id)
        REFERENCES importaciones_erp(id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,

    CONSTRAINT uq_movimiento_hash
        UNIQUE (hash_movimiento)
);


-- ============================================================
-- ÍNDICES MOVIMIENTOS ERP
-- ============================================================

CREATE INDEX idx_movimientos_bodega
    ON movimientos_erp (bodega_erp_id);


CREATE INDEX idx_movimientos_producto
    ON movimientos_erp (producto_id);


CREATE INDEX idx_movimientos_fecha
    ON movimientos_erp (fecha_movimiento);


CREATE INDEX idx_movimientos_bodega_fecha
    ON movimientos_erp (
        bodega_erp_id,
        fecha_movimiento
    );


CREATE INDEX idx_movimientos_producto_fecha
    ON movimientos_erp (
        producto_id,
        fecha_movimiento
    );


CREATE INDEX idx_movimientos_tipo
    ON movimientos_erp (tipo_movimiento);


CREATE INDEX idx_movimientos_documento
    ON movimientos_erp (documento);


-- ============================================================
-- 11. VISTA GENERAL DE CORRELACIÓN
-- ============================================================
--
-- Esta vista facilita al backend obtener:
--
--   ERP
--   VALORIZADO
--   NOMBRE FRONT
--
-- sin repetir JOIN constantemente.
-- ============================================================

CREATE OR REPLACE VIEW vw_bodegas_correlacion AS
SELECT
    bc.id AS correlacion_id,

    be.id AS bodega_erp_id,

    be.codigo AS codigo_bodega_erp,

    be.nombre AS nombre_bodega_erp,

    bv.id AS bodega_valorizado_id,

    bv.nombre AS nombre_bodega_valorizado,

    bc.nombre_mostrar,

    bc.activo

FROM bodegas_correlacion bc

INNER JOIN bodegas_erp be
    ON be.id = bc.bodega_erp_id

INNER JOIN bodegas_valorizado bv
    ON bv.id = bc.bodega_valorizado_id;


-- ============================================================
-- 12. VISTA VALORIZADO + PRODUCTO
-- ============================================================

CREATE OR REPLACE VIEW vw_valorizado_detalle AS
SELECT
    vd.id,

    vm.id AS valorizado_id,

    vm.anio,

    vm.mes,

    bv.id AS bodega_valorizado_id,

    bv.nombre AS nombre_bodega_valorizado,

    p.id AS producto_id,

    p.codigo AS codigo_producto,

    p.nombre AS nombre_producto,

    p.unidad_medida,

    vd.cantidad,

    vd.valor_unitario,

    vd.valor_total,

    vd.fila_excel,

    vd.fecha_actualizacion

FROM valorizado_detalle vd

INNER JOIN valorizados_mensuales vm
    ON vm.id = vd.valorizado_id

INNER JOIN bodegas_valorizado bv
    ON bv.id = vm.bodega_valorizado_id

INNER JOIN productos p
    ON p.id = vd.producto_id;


-- ============================================================
-- 13. VISTA MOVIMIENTOS ERP + PRODUCTO + BODEGA
-- ============================================================

CREATE OR REPLACE VIEW vw_movimientos_erp AS
SELECT
    me.id,

    me.fecha_movimiento,

    be.id AS bodega_erp_id,

    be.codigo AS codigo_bodega_erp,

    be.nombre AS nombre_bodega_erp,

    p.id AS producto_id,

    p.codigo AS codigo_producto,

    p.nombre AS nombre_producto,

    p.unidad_medida,

    me.documento,

    me.numero_documento_referencia,

    me.tipo_movimiento,

    me.entrada,

    me.salida,

    me.cantidad,

    me.observacion,

    me.fecha_registro,

    me.fecha_actualizacion

FROM movimientos_erp me

INNER JOIN bodegas_erp be
    ON be.id = me.bodega_erp_id

INNER JOIN productos p
    ON p.id = me.producto_id;


-- ============================================================
-- 14. VISTA BASE PARA CONCILIACIÓN
-- ============================================================
--
-- IMPORTANTE:
--
-- NO obliga a que ERP y valorizado coincidan.
--
-- La diferencia se interpreta posteriormente como:
--
--   CANTIDAD POR CONCILIAR
--
-- Ejemplo:
--
-- ERP acumulado:
--   80
--
-- Valorizado:
--   100
--
-- Diferencia:
--   20
--
-- Esto NO es automáticamente un error.
--
-- Puede existir material en campo, movimientos pendientes,
-- diferencias operativas, etc.
--
-- ============================================================

CREATE OR REPLACE VIEW vw_conciliacion_base AS
SELECT
    bc.id AS correlacion_id,

    bc.nombre_mostrar,

    be.id AS bodega_erp_id,

    be.codigo AS codigo_bodega_erp,

    be.nombre AS nombre_bodega_erp,

    bv.id AS bodega_valorizado_id,

    bv.nombre AS nombre_bodega_valorizado,

    vm.id AS valorizado_id,

    vm.anio,

    vm.mes,

    vd.producto_id,

    vd.codigo_producto,

    vd.nombre_producto,

    vd.unidad_medida,

    vd.cantidad AS cantidad_valorizado,

    vd.valor_unitario,

    vd.valor_total

FROM bodegas_correlacion bc

INNER JOIN bodegas_erp be
    ON be.id = bc.bodega_erp_id

INNER JOIN bodegas_valorizado bv
    ON bv.id = bc.bodega_valorizado_id

INNER JOIN valorizados_mensuales vm
    ON vm.bodega_valorizado_id = bv.id

INNER JOIN valorizado_detalle vd
    ON vd.valorizado_id = vm.id;


-- ============================================================
-- FIN DEL SCHEMA
-- ============================================================