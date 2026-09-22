import * as XLSX from "xlsx";

export function leerExcel(archivo) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (evento) => {
      try {
        const datos = new Uint8Array(
          evento.target.result,
        );

        const workbook = XLSX.read(datos, {
          type: "array",
        });

        // Ignoramos la hoja RESUMEN
        const nombreHoja =
          workbook.SheetNames.find(
            (nombre) =>
              nombre.toUpperCase() !== "RESUMEN",
          );

        if (!nombreHoja) {
          throw new Error(
            "No se encontró una hoja válida con productos.",
          );
        }

        const hoja =
          workbook.Sheets[nombreHoja];

        // Leemos toda la hoja como matriz
        const filas =
          XLSX.utils.sheet_to_json(hoja, {
            header: 1,
            defval: "",
          });

        // Buscamos la fila de encabezados
        const indiceEncabezados =
          filas.findIndex((fila) =>
            fila.some(
              (celda) =>
                String(celda).trim() ===
                "Código Producto",
            ),
          );

        if (indiceEncabezados === -1) {
          throw new Error(
            "No se encontró la tabla de productos en el archivo.",
          );
        }

        const encabezados =
          filas[indiceEncabezados];

        const indiceFamilia =
          encabezados.findIndex(
            (celda) =>
              String(celda).trim() ===
              "Familia de Producto",
          );

        const indiceCodigo =
          encabezados.findIndex(
            (celda) =>
              String(celda).trim() ===
              "Código Producto",
          );

        const indiceNombre =
          encabezados.findIndex(
            (celda) =>
              String(celda).trim() ===
              "Producto",
          );

        const indiceUnidad =
          encabezados.findIndex(
            (celda) =>
              String(celda).trim() ===
              "Unidad de Medida",
          );

        if (
          indiceFamilia === -1 ||
          indiceCodigo === -1 ||
          indiceNombre === -1 ||
          indiceUnidad === -1
        ) {
          throw new Error(
            "No se encontraron todas las columnas necesarias.",
          );
        }

        const productos = [];

        for (
          let i = indiceEncabezados + 1;
          i < filas.length;
          i++
        ) {
          const fila = filas[i];

          const codigo = String(
            fila[indiceCodigo] ?? "",
          ).trim();

          const nombreCompleto = String(
  fila[indiceNombre] ?? "",
).trim();

const nombre = nombreCompleto.includes("_")
  ? nombreCompleto.substring(
      nombreCompleto.indexOf("_") + 1,
    ).trim()
  : nombreCompleto;

          const familia = String(
            fila[indiceFamilia] ?? "",
          ).trim();

          const unidad = String(
            fila[indiceUnidad] ?? "",
          ).trim();

          
          if (
            codigo === "" ||
            nombre === ""
          ) {
            continue;
          }

          productos.push({
            codigo,
            nombre,
            familia,
            unidad,
          });
        }

        // Evitar productos repetidos por código
        const productosUnicos = Array.from(
          new Map(
            productos.map((producto) => [
              producto.codigo,
              producto,
            ]),
          ).values(),
        );

        console.log(
          "Hoja utilizada:",
          nombreHoja,
        );

        console.log(
          "Productos encontrados:",
          productos.length,
        );

        console.log(
          "Productos únicos:",
          productosUnicos.length,
        );

        resolve(productosUnicos);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(
        new Error(
          "No fue posible leer el archivo.",
        ),
      );
    };

    reader.readAsArrayBuffer(archivo);
  });
}
