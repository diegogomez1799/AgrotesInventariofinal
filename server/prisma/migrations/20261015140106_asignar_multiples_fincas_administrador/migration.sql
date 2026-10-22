-- CreateTable
CREATE TABLE "_FincasAsignadasAdministrador" (
    "A" BIGINT NOT NULL,
    "B" BIGINT NOT NULL,

    CONSTRAINT "_FincasAsignadasAdministrador_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_FincasAsignadasAdministrador_B_index" ON "_FincasAsignadasAdministrador"("B");

-- AddForeignKey
ALTER TABLE "_FincasAsignadasAdministrador" ADD CONSTRAINT "_FincasAsignadasAdministrador_A_fkey" FOREIGN KEY ("A") REFERENCES "fincas_herbicidas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_FincasAsignadasAdministrador" ADD CONSTRAINT "_FincasAsignadasAdministrador_B_fkey" FOREIGN KEY ("B") REFERENCES "usuarios_herbicidas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
