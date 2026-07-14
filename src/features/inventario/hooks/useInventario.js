import { useEffect, useState } from "react";

import {
  obtenerProductos,
  actualizarCantidad,
  reiniciarCantidades,
  obtenerProductoPorCodigo,
} from "../../productos/services/productoService";

function useInventario() {
  const [productos, setProductos] = useState([]);

  async function cargarProductos() {
    const datos = await obtenerProductos();

    setProductos(datos);
  }

  async function guardarCantidad(id, cantidad) {
    await actualizarCantidad(id, cantidad);

    await cargarProductos();
  }
  async function buscarProducto(codigo) {
    return await obtenerProductoPorCodigo(codigo);
  }

  async function reiniciarInventario() {
    await reiniciarCantidades();

    await cargarProductos();
  }

  useEffect(() => {
    cargarProductos();
  }, []);

  return {
    productos,
    cargarProductos,
    guardarCantidad,
    reiniciarInventario,
    buscarProducto,
  };
}

export default useInventario;
