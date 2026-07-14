import * as XLSX from "xlsx";

export function leerExcel(archivo) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (evento) => {
      try {
        const datos = new Uint8Array(evento.target.result);

        const workbook = XLSX.read(datos, {
          type: "array",
        });

        const nombreHoja = workbook.SheetNames[0];

        const hoja = workbook.Sheets[nombreHoja];

        const filas = XLSX.utils.sheet_to_json(hoja, {
          defval: "",
        });

        const productos = filas
          .map((fila) => ({
            codigo: String(fila["Código"]).trim(),
            nombre: String(fila["Nombre"]).trim(),
            unidad: String(fila["UM"]).trim(),
          }))

          .filter(
            (producto) => producto.codigo !== "" && producto.nombre !== "",
          );

        resolve(productos);
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = () => {
      reject(new Error("No fue posible leer el archivo."));
    };

    reader.readAsArrayBuffer(archivo);
  });
}
