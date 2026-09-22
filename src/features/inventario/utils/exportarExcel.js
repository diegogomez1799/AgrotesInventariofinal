import * as XLSX from "xlsx";

import { guardarReporte } from "../../reportes/services/reporteService";


export async function exportarInventarioExcel(
  productos,
  almacen,
) {

  const datosInventario =
    productos.map(
      (
        producto,
      ) => ({

        Código:
          producto.codigo,

        Cantidad:
          Number(
            producto.cantidad ??
            0,
          ),

        Observación:
          producto.observacion ??
          "",

      }),
    );


  const hoja =
    XLSX.utils.json_to_sheet(
      datosInventario,
    );


  const libro =
    XLSX.utils.book_new();


  XLSX.utils.book_append_sheet(
    libro,
    hoja,
    "Inventario",
  );


  const fecha =
    new Date()
      .toISOString()
      .slice(
        0,
        10,
      );


  const nombreArchivo =
    `Preinventario-${almacen}-${fecha}.xlsx`;


  const archivo =
    XLSX.write(
      libro,
      {
        bookType:
          "xlsx",

        type:
          "array",
      },
    );


  const blob =
    new Blob(
      [
        archivo,
      ],
      {
        type:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    );


  await guardarReporte({

    tipo:
      "Preinventario",

    almacen:
      almacen,

    fecha:
      fecha,

    nombreArchivo:
      nombreArchivo,

    archivo:
      blob,

    tipoMime:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

  });


  XLSX.writeFile(
    libro,
    nombreArchivo,
  );

}