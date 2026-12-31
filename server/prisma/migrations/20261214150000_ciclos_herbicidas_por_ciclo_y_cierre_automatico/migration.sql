-- ============================================================
-- 1. TIPO DE EVENTO DEL HISTORIAL
-- ============================================================

CREATE TYPE "tipo_evento_ciclo_herbicida" AS ENUM (
    'LEGADO',
    'INICIO_AUTOMATICO',
    'MODIFICACION_MANUAL',
    'REINICIO_MANUAL',
    'CIERRE_AUTOMATICO'
);

ALTER TABLE "historial_ciclos_lotes_herbicidas"
ADD COLUMN "tipo_evento" "tipo_evento_ciclo_herbicida"
NOT NULL DEFAULT 'LEGADO';


-- ============================================================
-- 2. PERMITIR EVENTOS AUTOMÁTICOS SIN USUARIO
-- ============================================================

ALTER TABLE "historial_ciclos_lotes_herbicidas"
ALTER COLUMN "realizado_por_id" DROP NOT NULL;

ALTER TABLE "historial_ciclos_lotes_herbicidas"
ADD COLUMN "realizado_por_sistema" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "idx_historial_ciclo_tipo_evento"
ON "historial_ciclos_lotes_herbicidas"("tipo_evento");


-- ============================================================
-- 3. ASOCIAR AMPLIACIONES A UN CICLO
-- ============================================================

ALTER TABLE "solicitudes_ampliacion_lote_herbicidas"
ADD COLUMN "fecha_inicio_ciclo" TIMESTAMPTZ(6);

CREATE INDEX "idx_solicitudes_ampliacion_lote_ciclo"
ON "solicitudes_ampliacion_lote_herbicidas"(
    "lote_id",
    "fecha_inicio_ciclo"
);


-- ============================================================
-- 4. RECUPERAR LA ASOCIACIÓN DE AMPLIACIONES EXISTENTES
-- ============================================================

-- Solo asociamos las aprobaciones cuya fecha de revisión
-- corresponde al ciclo que actualmente tiene el lote.
-- Las demás quedan sin asociación para no atribuirlas
-- incorrectamente a un ciclo nuevo.

UPDATE "solicitudes_ampliacion_lote_herbicidas" AS solicitud
SET "fecha_inicio_ciclo" = lote."fecha_inicio_ciclo"
FROM "lotes_herbicidas" AS lote
WHERE solicitud."lote_id" = lote."id"
  AND solicitud."estado" = 'APROBADA'
  AND solicitud."fecha_revision" IS NOT NULL
  AND lote."fecha_inicio_ciclo" IS NOT NULL
  AND solicitud."fecha_revision" >= lote."fecha_inicio_ciclo"
  AND (
      lote."fecha_fin_ciclo" IS NULL
      OR solicitud."fecha_revision" <= lote."fecha_fin_ciclo"
  );