import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import { guardarReporte } from "../../reportes/services/reporteService";

function hacerFirmaTransparente(dataURL) {
  return new Promise((resolve) => {
    const imagen = new Image();

    imagen.onload = () => {
      const canvas =
        document.createElement("canvas");

      canvas.width = imagen.width;
      canvas.height = imagen.height;

      const ctx =
        canvas.getContext("2d");

      ctx.drawImage(
        imagen,
        0,
        0,
      );

      const imageData =
        ctx.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );

      const datos =
        imageData.data;

      for (
        let i = 0;
        i < datos.length;
        i += 4
      ) {
        const rojo = datos[i];
        const verde = datos[i + 1];
        const azul = datos[i + 2];

        if (
          rojo > 235 &&
          verde > 235 &&
          azul > 235
        ) {
          datos[i + 3] = 0;
        }
      }

      ctx.putImageData(
        imageData,
        0,
        0,
      );

      resolve(
        canvas.toDataURL(
          "image/png",
        ),
      );
    };

    imagen.src = dataURL;
  });
}

export async function exportarInventarioPDF(
  productos,
  almacen,
  firmas = null,
  horaInicio = null,
  horaFinal = null,
) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
  });

  const ancho =
    doc.internal.pageSize.getWidth();

  const fecha =
    new Date();

  const fechaFormateada =
    `${fecha.getFullYear()}-` +
    `${String(
      fecha.getMonth() + 1,
    ).padStart(2, "0")}-` +
    `${String(
      fecha.getDate(),
    ).padStart(2, "0")}`;

  const fechaPDF =
    `${String(
      fecha.getDate(),
    ).padStart(2, "0")}/` +
    `${String(
      fecha.getMonth() + 1,
    ).padStart(2, "0")}/` +
    `${fecha.getFullYear()}`;

  doc.setFont(
    "helvetica",
    "bold",
  );

  doc.setFontSize(16);

  doc.text(
    "FORMATO INVENTARIO FISICO",
    ancho / 2,
    15,
    {
      align: "center",
    },
  );

  doc.setFont(
    "helvetica",
    "bold",
  );

  doc.setFontSize(10);

  doc.text(
    "FINCA:",
    15,
    28,
  );

  doc.line(
    30,
    29,
    95,
    29,
  );

  const nombreAlmacen =
    almacen || "";

  const nombreAlmacenLargo =
    nombreAlmacen.length > 20;

  doc.setFontSize(
    nombreAlmacenLargo
      ? 10
      : 14,
  );

  doc.text(
    nombreAlmacen,
    nombreAlmacenLargo
      ? 65
      : 62.5,
    28,
    {
      align: "center",
    },
  );

  /*
  =========================================
  LÍNEA INFERIOR DE LA INFORMACIÓN DE FINCA
  =========================================
  */

  

  /*
  =========================================
  FECHA
  =========================================
  */

  doc.setFontSize(10);

  doc.text(
    "FECHA:",
    130,
    28,
  );

  doc.line(
    152,
    29,
    198,
    29,
  );

  doc.text(
    fechaPDF,
    175,
    28,
    {
      align: "center",
    },
  );

  /*
  =========================================
  FIRMAS - LADO IZQUIERDO
  =========================================
  */

  doc.text(
    "Realiza Inventario",
    15,
    51,
  );

  doc.line(
    45,
    52,
    95,
    52,
  );

  doc.text(
    "Acompañante",
    15,
    59,
  );

  doc.line(
    45,
    60,
    95,
    60,
  );

  doc.text(
    "Administrador",
    15,
    67,
  );

  doc.line(
    45,
    68,
    95,
    68,
  );

  /*
  =========================================
  FIRMAS - LADO DERECHO
  =========================================
  */

  doc.text(
    "Responsables Inventario",
    175,
    43,
    {
      align: "center",
    },
  );

  doc.text(
    "Almacén",
    130,
    51,
  );

  doc.line(
    152,
    52,
    198,
    52,
  );

  doc.text(
    "Empacadora",
    130,
    59,
  );

  doc.line(
    152,
    60,
    198,
    60,
  );

  doc.text(
    "Barcadilla",
    130,
    67,
  );

  doc.line(
    152,
    68,
    198,
    68,
  );

  /*
  =========================================
  INSERTAR FIRMAS
  =========================================
  */

  if (firmas) {
    const posicionesFirmas = {
      realizaInventario: {
        x: 65,
        y: 46,
      },

      acompanante: {
        x: 65,
        y: 54,
      },

      administrador: {
        x: 65,
        y: 62,
      },

      almacen: {
        x: 165,
        y: 46,
      },

      empacadora: {
        x: 165,
        y: 54,
      },

      barcadilla: {
        x: 165,
        y: 62,
      },
    };

    for (
      const [
        tipo,
        dataURL,
      ] of Object.entries(firmas)
    ) {
      if (
        dataURL &&
        posicionesFirmas[tipo]
      ) {
        try {
          const pos =
            posicionesFirmas[tipo];

          const firmaTransparente =
            await hacerFirmaTransparente(
              dataURL,
            );

          doc.addImage(
            firmaTransparente,
            "PNG",
            pos.x,
            pos.y,
            25,
            6,
          );
        } catch (error) {
          console.error(
            `Error al insertar firma de ${tipo}:`,
            error,
          );
        }
      }
    }
  }

  /*
  /*
=========================================
HORAS
=========================================
*/

function formatearHora(hora) {
  if (!hora) {
    return "";
  }

  const fechaHora =
    new Date(hora);

  return fechaHora.toLocaleTimeString(
    "es-CO",
    {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    },
  );
}

const horaInicioFormateada =
  formatearHora(horaInicio);

const horaFinalFormateada =
  formatearHora(horaFinal);

doc.setFont(
  "helvetica",
  "bold",
);

doc.setFontSize(9);

doc.text(
  "HORA DE INICIO:",
  15,
  75,
);

doc.line(
  45,
  76,
  75,
  76,
);

doc.text(
  horaInicio || "",
  60,
  75,
  {
    align: "center",
  },
);

doc.text(
  "HORA DE SALIDA:",
  100,
  75,
);

doc.line(
  130,
  76,
  160,
  76,
);

doc.text(
  horaFinal || "",
  145,
  75,
  {
    align: "center",
  },
);

  /*
  =========================================
  DATOS TABLA
  =========================================
  */

  const datosTabla =
    productos.map(
      (producto) => {
        const cantidadTotal =
          Number(
            producto.cantidad ?? 0,
          );

        const bajas =
          Number(
            producto.obsoletos ?? 0,
          );

        const cantidadBruta =
          cantidadTotal + bajas;

        return [
          producto.codigo,

          producto.nombre,

          producto.unidad
            .split("_")[0]
            .trim(),

          cantidadBruta,

          bajas,

          cantidadTotal,

          producto.observacion ??
            "",
        ];
      },
    );

  /*
  =========================================
  TABLA
  =========================================
  */

  autoTable(
    doc,
    {
      startY: 83,

      head: [[
        "COD.",
        "INSUMO",
        "U.C.",
        "CANT. BRUTA",
        "BAJAS",
        "CANT. TOTAL",
        "OBSERVACIÓN",
      ]],

      body: datosTabla,

      theme: "grid",

      styles: {
        font: "helvetica",

        fontSize: 7,

        cellPadding: 1,

        lineWidth: 0.2,

        lineColor: [
          0,
          0,
          0,
        ],

        textColor: [
          0,
          0,
          0,
        ],

        valign: "middle",
      },

      headStyles: {
        fillColor: [
          255,
          255,
          255,
        ],

        textColor: [
          0,
          0,
          0,
        ],

        fontStyle: "bold",

        halign: "center",

        valign: "middle",

        fontSize: 7,
      },

      columnStyles: {
        0: {
          cellWidth: 14,
          halign: "center",
        },

        1: {
          cellWidth: 64,
        },

        2: {
          cellWidth: 10,
          halign: "center",
        },

        3: {
          cellWidth: 18,
          halign: "center",
        },

        4: {
          cellWidth: 14,
          halign: "center",
        },

        5: {
          cellWidth: 18,
          halign: "center",
        },

        6: {
          cellWidth: 54,
        },
      },
    },
  );

  /*
  =========================================
  SEGUNDA PÁGINA - CIRCULAR
  =========================================
  */

  doc.addPage(
    "letter",
    "portrait",
  );

  doc.setFont(
    "helvetica",
    "bold",
  );

  doc.setFontSize(11);

  doc.text(
    "CIRCULAR 001",
    ancho / 2,
    20,
    {
      align: "center",
    },
  );

  doc.setFontSize(10);

  doc.text(
    "FECHA: 2 de enero de 2026",
    20,
    32,
  );

  doc.text(
    "DE: ANALISTA DE INFORMACION",
    20,
    39,
  );

  doc.text(
    "PARA: TODOS LOS QUE INTERVIENEN EN EL INVENTARIO DE CADA MES",
    20,
    50,
  );

  doc.setFont(
    "helvetica",
    "normal",
  );

  const introduccion =
    "Con el fin de ejecutar el proceso de inventario de insumos, implementamos las siguientes políticas Administrativas, las cuales fueron socializadas en las reuniones administrativas; estas se deben cumplir al momento de hacer los inventarios de cada mes.";

  const lineasIntro =
    doc.splitTextToSize(
      introduccion,
      ancho - 40,
    );

  doc.text(
    lineasIntro,
    20,
    58,
  );

  const politicas = [
    "Cumplir con cada uno de los protocolos que tengan las fincas para el ingreso a estas.",

    "Estar a la hora que se les programa empezar el inventario en cada finca.",

    "Asistir todos los responsables de las áreas intervenidas en el inventario.",

    "Al momento de empezar la revisión del inventario, deberán tener listo todos los formatos que se requieren para este.",

    "Para este día no se debe tener nada prestado de otras fincas, es decir, no tener en bodegas nuestras materiales, herramientas e insumos que no sean de nuestra propiedad y a su vez tampoco tener materiales propios en bodegas externas que no sean de cada finca.",

    "Toda herramienta debe estar disponible en bodega para el conteo. Para el momento del inventario no permitir que los trabajadores tengan herramientas en su poder.",

    "Las bodegas deben estar en buenas condiciones de aseo y orden (tener todas las herramientas que sean de la misma referencia o tipo en un solo sitio).",

    "Para este día todo lo que está en bodega debe de haber sido recibido, verificado y rotulado por cada responsable.",

    "Todo lo que está en bodega debe inventariar, es decir, todo lo físico que exista debe ser contado (se recomienda contar en el orden de la bodega, no del listado, si hay obsoletos también se deben contar).",

    "El responsable del inventario debe de colocar todas las observaciones, sugerencias, etc, de lo que se evidencie en el proceso de inventario.",

    "El listado del conteo debe ser firmado por todos los involucrados en el proceso de inventarios.",

    "El listado original del inventario realizado debe ser entregado de inmediato al analista de información. Si el inventario se realizó el día sábado, domingo o lunes festivo, debe ser entregado el día lunes o martes en su defecto a las 7 de la mañana.",

    "El informe (análisis, resultado) del inventario debe ser entregado máximo el siguiente día hábil al analista de información.",

    "Si existen inconsistencias en el análisis del inventario y no se tiene justificación valida, se continúa con el proceso administrativo que se tiene para este.",
  ];

  let posicionY = 75;

  const margenIzquierdoTexto = 28;

  politicas.forEach(
    (
      textoPolitica,
      index,
    ) => {
      const numeroItem =
        `${index + 1}. `;

      doc.setFont(
        "helvetica",
        "bold",
      );

      doc.text(
        numeroItem,
        20,
        posicionY,
      );

      doc.setFont(
        "helvetica",
        "normal",
      );

      const lineasPolitica =
        doc.splitTextToSize(
          textoPolitica,
          ancho -
            margenIzquierdoTexto -
            20,
        );

      doc.text(
        lineasPolitica,
        margenIzquierdoTexto,
        posicionY,
      );

      posicionY +=
        (
          lineasPolitica.length *
          5
        ) + 2;
    },
  );

  posicionY += 6;

  doc.setFont(
    "helvetica",
    "normal",
  );

  doc.text(
    "Atentamente",
    20,
    posicionY,
  );

  posicionY += 10;

  doc.setFont(
    "helvetica",
    "bold",
  );

  doc.text(
    "FRANSHESKOLY GALLEGO VARGAS",
    20,
    posicionY,
  );

  posicionY += 6;

  doc.text(
    "ANALISTA DE INFORMACION",
    20,
    posicionY,
  );

  doc.setFont(
    "helvetica",
    "normal",
  );

  doc.text(
    "ACT.2/01/2026",
    ancho - 48,
    posicionY,
  );

  /*
  =========================================
  GUARDAR REPORTE
  =========================================
  */

  const nombreArchivo =
    `Inventario-fisico-${almacen || "SIN_ALMACEN"}-${fechaFormateada}.pdf`;

  const archivo =
    doc.output("blob");

  await guardarReporte({
    tipo:
      "Inventario físico",

    almacen:
      almacen,

    fecha:
      fechaFormateada,

    nombreArchivo,

    archivo,
  });

  doc.save(
    nombreArchivo,
  );
}