import { useEffect, useState } from "react";

import {
  obtenerProductos,
  actualizarProducto,
  importarValorizaciones,
} from "../../productos/services/productoService";

function useValorizaciones() {
  const [productos, setProductos] = useState([]);

  async function cargarProductos() {
    const datos = await obtenerProductos();
    setProductos(datos);
  }

  useEffect(() => {
    cargarProductos();
  }, []);

  async function actualizarValorUnitario(id, valorUnitario) {
    const producto = productos.find((p) => p.id === id);

    if (!producto) {
      return {
        ok: false,
        mensaje: "Producto no encontrado.",
      };
    }

    await actualizarProducto(id, {
      ...producto,
      valorUnitario,
    });

    await cargarProductos();

    return {
      ok: true,
    };
  }

  async function importarArchivoValorizacion(productosExcel) {
    await importarValorizaciones(productosExcel);

    await cargarProductos();

    return {
      ok: true,
      mensaje: "Valorizaciones importadas correctamente.",
      total: productosExcel.length,
    };
  } // <-- ESTA LLAVE FALTABA

  return {
    productos,
    actualizarValorUnitario,
    importarArchivoValorizacion,
    cargarProductos,
  };
}

export default useValorizaciones;