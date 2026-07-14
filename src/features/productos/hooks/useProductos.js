import { useEffect, useState } from "react";

import {
  obtenerProductos,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
  importarProductos,
} from "../services/productoService";

function useProductos() {
  const [productos, setProductos] = useState([]);

  async function cargarProductos() {
    const datos = await obtenerProductos();
    setProductos(datos);
  }

  async function guardarProducto(producto) {
    try {
      await crearProducto(producto);

      await cargarProductos();

      return {
        ok: true,
      };
    } catch (error) {
      return {
        ok: false,
        mensaje: error.message,
      };
    }
  }

  async function editarProducto(id, datos) {
    try {
      await actualizarProducto(id, datos);

      await cargarProductos();

      return {
        ok: true,
      };
    } catch (error) {
      return {
        ok: false,
        mensaje: error.message,
      };
    }
  }

  async function borrarProducto(id) {
    try {
      await eliminarProducto(id);

      await cargarProductos();

      return {
        ok: true,
      };
    } catch (error) {
      return {
        ok: false,
        mensaje: error.message,
      };
    }
  }
  async function importarCatalogo(productos) {
    try {
      const resultado = await importarProductos(productos);

      await cargarProductos();

      return {
        ok: true,
        total: resultado.total,
      };
    } catch (error) {
      return {
        ok: false,
        mensaje: error.message,
      };
    }
  }
  useEffect(() => {
    cargarProductos();
  }, []);

  return {
    productos,
    guardarProducto,
    editarProducto,
    borrarProducto,
    importarCatalogo,
    cargarProductos,
  };
}

export default useProductos;
