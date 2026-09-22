/*
  Warnings:

  - A unique constraint covering the columns `[anio,mes]` on the table `importaciones_valorizado` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "uq_importacion_valorizado_periodo" ON "importaciones_valorizado"("anio", "mes");
