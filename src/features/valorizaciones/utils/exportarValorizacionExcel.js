import * as XLSX from "xlsx-js-style";

import { guardarReporte } from "../../reportes/services/reporteService";


export async function exportarValorizacionExcel(
  productos,
  almacen
) {

  const fecha =
    new Date();


  const fechaFormateada =
    `${fecha.getFullYear()}-` +
    `${String(
      fecha.getMonth() + 1,
    ).padStart(
      2,
      "0",
    )}-` +
    `${String(
      fecha.getDate(),
    ).padStart(
      2,
      "0",
    )}`;


  const estiloBorde = {

    top: {
      style: "thin",
      color: {
        rgb: "000000",
      },
    },

    bottom: {
      style: "thin",
      color: {
        rgb: "000000",
      },
    },

    left: {
      style: "thin",
      color: {
        rgb: "000000",
      },
    },

    right: {
      style: "thin",
      color: {
        rgb: "000000",
      },
    },

  };


  const estiloEncabezado = {

    font: {
      bold: true,
      color: {
        rgb: "FFFFFF",
      },
    },

    fill: {
      fgColor: {
        rgb: "1F4E78",
      },
    },

    alignment: {
      horizontal: "center",
      vertical: "center",
      wrapText: true,
    },

    border:
      estiloBorde,

  };


  const estiloCelda = {

    border:
      estiloBorde,

    alignment: {
      vertical: "center",
    },

  };


  const estiloCeldaNumerica = {

    border:
      estiloBorde,

    alignment: {
      horizontal: "right",
      vertical: "center",
    },

  };


  const estiloTotalTexto = {

    font: {
      bold: true,
    },

    border:
      estiloBorde,

    alignment: {
      horizontal: "right",
      vertical: "center",
    },

  };


  const estiloTotalNumero = {

    font: {
      bold: true,
    },

    border:
      estiloBorde,

    alignment: {
      horizontal: "right",
      vertical: "center",
    },

    numFmt:
      "#,##0.00",

  };


  const encabezados = [

    "Familia de Producto",

    "Almacén",

    "Código Producto",

    "Producto",

    "Unidad de Medida",

    "Saldo Stock",

    "VALOR UNITARIO",

    "VALOR TOTAL",

  ];


  const datos = [

    encabezados,

  ];


  productos.forEach(

    (
      producto,
    ) => {

      datos.push([

        producto.familia ??
          "",

        almacen ??
          "",

        producto.codigo ??
          "",

        `${producto.codigo ?? ""}_${producto.nombre ?? ""}`,

        producto.unidad ??
          "",

        Number(
          producto.cantidad ??
            0,
        ),

        Number(
          producto.valorUnitario ??
            0,
        ),

        null,

      ]);

    },

  );


  const primeraFilaProducto =
    2;


  const ultimaFilaProducto =
    productos.length +
    1;


  const filaTotal =
    ultimaFilaProducto +
    1;


  datos.push([

    "",

    "",

    "",

    "",

    "",

    "",

    "TOTAL INVENTARIO:",

    null,

  ]);


  const hoja =
    XLSX.utils.aoa_to_sheet(
      datos,
    );


  productos.forEach(

    (
      _,
      index,
    ) => {

      const filaExcel =
        index +
        primeraFilaProducto;


      hoja[
        `H${filaExcel}`
      ] = {

        t:
          "n",

        f:
          `F${filaExcel}*G${filaExcel}`,

        s:
          estiloCeldaNumerica,

        z:
          "#,##0.00",

      };

    },

  );


  hoja[
    `H${filaTotal}`
  ] = {

    t:
      "n",

    f:
      `SUM(H${primeraFilaProducto}:H${ultimaFilaProducto})`,

    s:
      estiloTotalNumero,

    z:
      "#,##0.00",

  };


  const rango =
    XLSX.utils.decode_range(
      hoja["!ref"],
    );


  for (

    let fila =
      rango.s.r;

    fila <=
      rango.e.r;

    fila++

  ) {

    for (

      let columna =
        rango.s.c;

      columna <=
        rango.e.c;

      columna++

    ) {

      const direccion =
        XLSX.utils.encode_cell({

          r:
            fila,

          c:
            columna,

        });


      if (
        !hoja[direccion]
      ) {

        continue;

      }


      if (
        fila ===
        0
      ) {

        hoja[direccion].s =
          estiloEncabezado;

        continue;

      }


      if (
        fila ===
        filaTotal - 1
      ) {

        if (
          columna ===
          6
        ) {

          hoja[direccion].s =
            estiloTotalTexto;

        }


        if (
          columna ===
          7
        ) {

          hoja[direccion].s =
            estiloTotalNumero;

        }


        continue;

      }


      if (

        columna ===
          5 ||

        columna ===
          6 ||

        columna ===
          7

      ) {

        hoja[direccion].s =
          estiloCeldaNumerica;

      } else {

        hoja[direccion].s =
          estiloCelda;

      }

    }

  }


  for (

    let fila =
      primeraFilaProducto;

    fila <=
      ultimaFilaProducto;

    fila++

  ) {

    if (
      hoja[`F${fila}`]
    ) {

      hoja[`F${fila}`].z =
        "#,##0";

    }


    if (
      hoja[`G${fila}`]
    ) {

      hoja[`G${fila}`].z =
        "#,##0.00";

    }


    if (
      hoja[`H${fila}`]
    ) {

      hoja[`H${fila}`].z =
        "#,##0.00";

    }

  }


  hoja["!autofilter"] = {

    ref:
      `A1:G${ultimaFilaProducto}`,

  };


  hoja["!cols"] = [

    {
      wch:
        31,
    },

    {
      wch:
        18,
    },

    {
      wch:
        16,
    },

    {
      wch:
        56,
    },

    {
      wch:
        18,
    },

    {
      wch:
        14,
    },

    {
      wch:
        18,
    },

    {
      wch:
        18,
    },

  ];


  hoja["!rows"] = [

    {
      hpt:
        35,
    },

  ];


  const libro =
    XLSX.utils.book_new();


  XLSX.utils.book_append_sheet(

    libro,

    hoja,

    "INVENTARIO",

  );


  const nombreArchivo =
    `Valorización ${almacen || "SIN_ALMACEN"}_${fechaFormateada}.xlsx`;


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
      "Valorización",

    almacen:
      almacen,

    fecha:
      fechaFormateada,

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