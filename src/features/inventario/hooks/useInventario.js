import { useEffect, useRef, useState } from "react";

import {
  importarInventarioExcel,
} from "../utils/importarExcel";

import {
  obtenerProductos,
  obtenerProductoPorCodigo,
  reiniciarCantidades,
  importarInventario as importarInventarioService,
} from "../../productos/services/productoService";

import {
  guardarProductoTemporal,
} from "../services/inventarioTemporalService";

import {
  obtenerInventarioTemporal,
} from "../services/inventarioTemporalService";

function useInventario() {
  const importandoInventario = useRef(false);

  const [productos, setProductos] = useState([]);

  const [
    productosInventariados,
    setProductosInventariados,
  ] = useState([]);

  function ordenarProductosInventariados(
    productos,
  ) {
    return productos
      .filter(
        (producto) =>
          producto.ultimoInventariadoAt,
      )
      .sort(
        (a, b) =>
          new Date(
            b.ultimoInventariadoAt,
          ) -
          new Date(
            a.ultimoInventariadoAt,
          ),
      );
  }

  async function cargarProductos() {
    const datos =
      await obtenerProductos();

    const productosLimpios =
      datos.map((producto) => ({
        ...producto,
        cantidad: 0,
        obsoletos: 0,
        observacion: "",
        ultimoInventariadoAt: null,
      }));

    setProductos(
      productosLimpios,
    );

    setProductosInventariados(
      [],
    );
  }

  async function guardarInventario(
    id,
    cantidadEncontrada,
    obsoletos,
    observacion,
  ) {
    const cantidadReal =
      Math.max(
        Number(cantidadEncontrada) -
          Number(obsoletos),
        0,
      );

    const ahora =
      new Date();

    const sesionId =
      Number(
        localStorage.getItem(
          "sesionInventarioId",
        ),
      );

    if (sesionId) {
      await guardarProductoTemporal({
        sesionId,
        productoId: id,
        cantidad: cantidadReal,
        observacion,
        obsoletos,
      });
    }

    setProductos(
      (productosActuales) => {
        const productosActualizados =
          productosActuales.map(
            (producto) =>
              producto.id === id
                ? {
                    ...producto,

                    cantidad:
                      cantidadReal,

                    obsoletos,

                    observacion,

                    ultimoInventariadoAt:
                      ahora,
                  }
                : producto,
          );

        const inventariados =
          ordenarProductosInventariados(
            productosActualizados,
          );

        setProductosInventariados(
          inventariados,
        );

        return productosActualizados;
      },
    );
  }

  async function cargarInventarioTemporal(
    sesionId,
  ) {
    const productosTemporales =
      await obtenerInventarioTemporal(
        sesionId,
      );

    if (
      productosTemporales.length === 0
    ) {
      return;
    }

    setProductos(
      (productosActuales) => {
        const productosActualizados =
          productosActuales.map(
            (producto) => {
              const temporal =
                productosTemporales.find(
                  (registro) =>
                    registro.productoId ===
                    producto.id,
                );

              if (!temporal) {
                return producto;
              }

              return {
                ...producto,

                cantidad:
                  temporal.cantidad,

                observacion:
                  temporal.observacion,

                obsoletos:
                  temporal.obsoletos,

                ultimoInventariadoAt:
                  temporal.updatedAt ??
                  temporal.createdAt,
              };
            },
          );

        const inventariados =
          ordenarProductosInventariados(
            productosActualizados,
          );

        setProductosInventariados(
          inventariados,
        );

        return productosActualizados;
      },
    );
  }

  async function buscarProducto(
    codigo,
  ) {
    return await obtenerProductoPorCodigo(
      codigo,
    );
  }

  async function reiniciarInventario() {
    await reiniciarCantidades();

    await cargarProductos();
  }

  async function importarArchivoInventario(
    archivo,
  ) {
    if (
      importandoInventario.current
    ) {
      return {
        ok: false,
        mensaje:
          "Ya hay una importación en proceso.",
      };
    }

    importandoInventario.current =
      true;

    try {
      const productosImportados =
        await importarInventarioExcel(
          archivo,
        );

      const resultado =
        await importarInventarioService(
          productosImportados,
        );

      /*
       * IMPORTANTE:
       * No llamamos cargarProductos()
       * aquí porque esa función pone
       * nuevamente todas las cantidades
       * en 0.
       */

      const datosActuales =
        await obtenerProductos();

      const productosActualizados =
        datosActuales.map(
          (producto) => {
            const importado =
              productosImportados.find(
                (item) =>
                  String(
                    item.codigo,
                  ).trim() ===
                  String(
                    producto.codigo,
                  ).trim(),
              );

            if (!importado) {
              return {
                ...producto,
                cantidad: 0,
                obsoletos: 0,
                observacion: "",
                ultimoInventariadoAt:
                  null,
              };
            }

            const cantidad =
              Number(
                importado.cantidad,
              ) || 0;

            return {
              ...producto,

              cantidad,

              obsoletos:
                Number(
                  importado.obsoletos ??
                    0,
                ) || 0,

              observacion:
                importado.observacion ??
                "",

              ultimoInventariadoAt:
                new Date(),
            };
          },
        );

      setProductos(
        productosActualizados,
      );

      setProductosInventariados(
        ordenarProductosInventariados(
          productosActualizados,
        ),
      );

      return {
        ok: true,

        ...resultado,
      };
    } catch (error) {
      return {
        ok: false,

        mensaje:
          error.message,
      };
    } finally {
      importandoInventario.current =
        false;
    }
  }

  useEffect(() => {
    cargarProductos();
  }, []);

  return {
    productos,

    productosInventariados,

    cargarProductos,

    guardarInventario,

    reiniciarInventario,

    buscarProducto,

    importarArchivoInventario,

    cargarInventarioTemporal,
  };
}

export default useInventario;