import { useEffect, useState } from "react";

import { obtenerProductos } from "../../productos/services/productoService";

function useQR() {
  const [productos, setProductos] = useState([]);

  async function cargarProductos() {
    const datos = await obtenerProductos();

    setProductos(datos);
  }

  useEffect(() => {
    cargarProductos();
  }, []);

  return {
    productos,
  };
}

export default useQR;
