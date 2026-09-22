import * as XLSX from "xlsx";

function convertirNumero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  if (typeof valor === "number") {
    return Number.isFinite(valor) ? valor : 0;
  }

  let texto = String(valor).trim();

  if (!texto) {
    return 0;
  }

  texto = texto
    .replace(/\s/g, "")
    .replace(/\$/g, "")
    .replace(/%/g, "");

  let negativo = false;

  if (texto.startsWith("(") && texto.endsWith(")")) {
    negativo = true;
    texto = texto.slice(1, -1);
  }

  texto = texto.replace(/[^\d.,-]/g, "");

  if (!texto) {
    return 0;
  }

  const tienePunto = texto.includes(".");
  const tieneComa = texto.includes(",");

  // Ejemplo: 1.234,56
  if (tienePunto && tieneComa) {
    const ultimaPosicionPunto = texto.lastIndexOf(".");
    const ultimaPosicionComa = texto.lastIndexOf(",");

    if (ultimaPosicionComa > ultimaPosicionPunto) {
      texto = texto
        .replace(/\./g, "")
        .replace(",", ".");
    } else {
      // Ejemplo: 1,234.56
      texto = texto.replace(/,/g, "");
    }
  }

  // Ejemplo: 1234,56
  else if (tieneComa) {
    const partes = texto.split(",");

    if (partes.length === 2 && partes[1].length <= 2) {
      texto = texto.replace(",", ".");
    } else {
      texto = texto.replace(/,/g, "");
    }
  }

  // Ejemplo: 317.68
  else if (tienePunto) {
    const partes = texto.split(".");

    if (partes.length > 2) {
      texto = texto.replace(/\./g, "");
    }
  }

  let numero = Number(texto);

  if (!Number.isFinite(numero)) {
    return 0;
  }

  if (negativo) {
    numero *= -1;
  }

  return numero;
}

export function leerExcelValorizacion(archivo) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (evento) => {
      try {
        const datos = new Uint8Array(evento.target.result);

        const workbook = XLSX.read(datos, {
          type: "array",
          raw: true,
        });

        const productos = [];

        workbook.SheetNames.forEach((nombreHoja) => {
          // No leer la hoja RESUMEN
          if (
            nombreHoja.trim().toUpperCase() === "RESUMEN"
          ) {
            return;
          }

          const hoja = workbook.Sheets[nombreHoja];

          if (!hoja) {
            return;
          }

          const filas = XLSX.utils.sheet_to_json(hoja, {
            header: 1,
            defval: "",
            raw: true,
          });

          /*
           * Estructura:
           *
           * A = Familia
           * B = Almacén
           * C = Código Producto
           * D = Producto
           * E = Unidad de Medida
           * F = Saldo Stock
           * G = VALOR UNITARIO
           * H = VALOR TOTAL
           *
           * Los productos empiezan en la fila 9.
           * Índice 8 en JavaScript.
           */

          for (let i = 8; i < filas.length; i++) {
            const fila = filas[i];

            if (!Array.isArray(fila) || fila.length === 0) {
              continue;
            }

            // Código del producto - columna C
            const codigo = String(fila[2] ?? "").trim();

            if (!codigo) {
              continue;
            }

            // Ignorar filas de totales
            if (codigo.toUpperCase().includes("TOTAL")) {
              continue;
            }

            // Valor unitario - columna G
            const valorUnitario = convertirNumero(fila[6]);

            productos.push({
              codigo,
              valorUnitario: Number.isFinite(valorUnitario)
                ? valorUnitario
                : 0,
            });
          }
        });

        resolve(productos);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(
        new Error("No fue posible leer el archivo.")
      );
    };

    reader.readAsArrayBuffer(archivo);
  });
}