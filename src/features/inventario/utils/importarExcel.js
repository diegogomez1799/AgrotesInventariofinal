import * as XLSX from "xlsx";

export function importarInventarioExcel(archivo) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();

    lector.onload = (evento) => {
      try {
        const datos = new Uint8Array(
          evento.target.result,
        );
        

        const workbook = XLSX.read(datos, {
          type: "array",
        });

        const nombreHoja =
          workbook.SheetNames[0];

        const hoja =
          workbook.Sheets[nombreHoja];

        const filas =
          XLSX.utils.sheet_to_json(hoja, {
            defval: "",
          });

        const productos =
          filas.map((fila) => ({
            codigo: String(
              fila["Código"] ?? "",
            ).trim(),

            cantidad: Number(
              fila["Cantidad"] ?? 0,
            ),

            observacion:
              fila["Observación"] ?? "",
          }));

        resolve(productos);
      } catch (error) {
        reject(
          new Error(
            "No fue posible leer el archivo Excel.",
          ),
        );
      }
    };

    lector.onerror = () => {
      reject(
        new Error(
          "No fue posible abrir el archivo.",
        ),
      );
    };

    lector.readAsArrayBuffer(archivo);
  });
}