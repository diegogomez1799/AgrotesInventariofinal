import fs from "node:fs/promises";
import path from "node:path";
import prisma from "../config/prisma.js";

const archivo = path.resolve(process.cwd(), "server/data/lote finca.csv");

const fincasCSV = {
  201: "Gaira",
  202: "Tabano",
  203: "Venecia",
  954: "Taiwan",
};

function normalizar(valor) {
  return String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function decimalValido(valor) {
  return /^\d+(?:\.\d+)?$/.test(valor ?? "");
}

async function main() {
  const contenido = (await fs.readFile(archivo, "utf8")).replace(/^\uFEFF/, "");

  const lineas = contenido.split(/\r?\n/);
  const encabezado = lineas.findIndex((linea) =>
    linea.trim().toLowerCase().startsWith("finca_id;"),
  );

  if (encabezado === -1) {
    throw new Error("No se encontró el encabezado del CSV.");
  }

  const filas = [];

  for (const linea of lineas.slice(encabezado + 1)) {
    if (!linea.trim()) continue;

    const columnas = linea.split(";").map((v) => v.trim());
    const codigoCSV = columnas[0];
    const nombreLote = columnas[1];

    if (!Object.hasOwn(fincasCSV, codigoCSV)) continue;
    if (!/^\d+$/.test(nombreLote ?? "")) continue;

    const areaNeta = columnas[2];
    const areaBruta = columnas[3];

    if (!decimalValido(areaNeta) || (areaBruta && !decimalValido(areaBruta))) {
      throw new Error(
        `Área inválida en ${fincasCSV[codigoCSV]}, lote ${nombreLote}.`,
      );
    }

    filas.push({
      codigoCSV,
      fincaNombre: fincasCSV[codigoCSV],
      nombreLote,
      areaNeta,
      areaBruta: areaBruta || null,
      activo: columnas[4] !== "0",
    });
  }

  const clavesCSV = new Set();

  for (const fila of filas) {
    const clave = `${normalizar(fila.fincaNombre)}:${normalizar(fila.nombreLote)}`;

    if (clavesCSV.has(clave)) {
      throw new Error(
        `Lote duplicado en CSV: ${fila.fincaNombre}, lote ${fila.nombreLote}.`,
      );
    }

    clavesCSV.add(clave);
  }

  const fincasBD = await prisma.fincaHerbicida.findMany();
  const lotesBD = await prisma.loteHerbicida.findMany();

  const fincasResueltas = new Map();

  for (const [codigo, nombre] of Object.entries(fincasCSV)) {
    const coincidencias = fincasBD.filter(
      (finca) => normalizar(finca.nombre) === normalizar(nombre),
    );

    if (coincidencias.length > 1) {
      throw new Error(`Hay varias fincas con el nombre ${nombre}.`);
    }

    const finca = coincidencias[0] ?? null;

    if (!finca) {
      const codigoOcupado = fincasBD.find((otra) => otra.codigo === codigo);

      if (codigoOcupado) {
        throw new Error(
          `El código ${codigo} pertenece a ${codigoOcupado.nombre}.`,
        );
      }
    }

    // No se exige que el código de la finca existente coincida
    // con el código histórico del CSV.
    fincasResueltas.set(codigo, finca);
  }

  function existeLote(finca, nombreLote) {
    if (!finca) return false;

    return lotesBD.some(
      (lote) =>
        lote.fincaId === finca.id &&
        normalizar(lote.nombre) === normalizar(nombreLote),
    );
  }

  const existentes = filas.filter((fila) =>
    existeLote(fincasResueltas.get(fila.codigoCSV), fila.nombreLote),
  );

  const nuevos = filas.filter(
    (fila) => !existeLote(fincasResueltas.get(fila.codigoCSV), fila.nombreLote),
  );

  const fincasNuevas = [...fincasResueltas.values()].filter(
    (finca) => !finca,
  ).length;

  console.log("\n========== PREVISUALIZACIÓN ==========");
  console.log(`Filas de lotes encontradas: ${filas.length}`);
  console.log(`Fincas nuevas por crear: ${fincasNuevas}`);
  console.log(`Lotes nuevos por insertar: ${nuevos.length}`);
  console.log(`Lotes existentes que se conservarán: ${existentes.length}`);

  for (const [codigo, nombre] of Object.entries(fincasCSV)) {
    const finca = fincasResueltas.get(codigo);

    console.log(
      finca
        ? `${nombre}: EXISTE (ID ${finca.id}, código actual ${finca.codigo ?? "sin código"})`
        : `${nombre}: SE CREARÁ (código ${codigo})`,
    );
  }

  if (!process.argv.includes("--confirm")) {
    console.log("\nModo de prueba: no se modificó la base de datos.");
    console.log("Usa --confirm únicamente después de revisar el resultado.");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      const fincasFinales = new Map();

      for (const [codigo, nombre] of Object.entries(fincasCSV)) {
        let finca = fincasResueltas.get(codigo);

        if (!finca) {
          finca = await tx.fincaHerbicida.create({
            data: { codigo, nombre },
          });

          console.log(`Finca creada: ${nombre}`);
        }

        fincasFinales.set(codigo, finca);
      }

      // Consultar los lotes una sola vez dentro de la transacción.
      const lotesActuales = await tx.loteHerbicida.findMany({
        select: { fincaId: true, nombre: true },
      });

      const clavesExistentes = new Set(
        lotesActuales.map(
          (lote) => `${lote.fincaId}:${normalizar(lote.nombre)}`,
        ),
      );

      let insertados = 0;
      let omitidos = 0;

      for (const fila of filas) {
        const finca = fincasFinales.get(fila.codigoCSV);
        const clave = `${finca.id}:${normalizar(fila.nombreLote)}`;

        if (clavesExistentes.has(clave)) {
          omitidos++;
          continue;
        }

        await tx.loteHerbicida.create({
          data: {
            fincaId: finca.id,
            nombre: fila.nombreLote,
            areaNeta: fila.areaNeta,
            areaBruta: fila.areaBruta,
            activo: fila.activo,
          },
        });

        clavesExistentes.add(clave);
        insertados++;
      }

      console.log("\n========== IMPORTACIÓN COMPLETADA ==========");
      console.log(`Fincas procesadas: ${fincasFinales.size}`);
      console.log(`Lotes insertados: ${insertados}`);
      console.log(`Lotes omitidos por existir: ${omitidos}`);
    },
    {
      maxWait: 10000,
      timeout: 30000,
    },
  );
}

main()
  .catch((error) => {
    console.error("\nError:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
