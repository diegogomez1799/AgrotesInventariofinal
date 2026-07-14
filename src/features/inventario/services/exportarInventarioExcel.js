import * as XLSX from "xlsx";

export function exportarInventarioExcel(productos) {
  const datos = productos.map((producto) => ({
    Código: producto.codigo,
    "Nombre Producto": producto.nombre,
    UM: producto.unidad,
    Cantidad: producto.cantidad ?? 0,
  }));

  const hoja = XLSX.utils.json_to_sheet(datos);

  const libro = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(libro, hoja, "Inventario");

  XLSX.writeFile(libro, "Inventario.xlsx");
}
