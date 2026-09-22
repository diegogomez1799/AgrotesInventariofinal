import db from "../../../database/db";

export async function obtenerProductos() {
  return await db.productos.toArray();
}

export async function obtenerProductoPorCodigo(codigo) {
  return await db.productos.where("codigo").equals(codigo).first();
}

export async function crearProducto(producto) {
  const existe = await obtenerProductoPorCodigo(producto.codigo);

  if (existe) {
    throw new Error("Ya existe un producto con ese código.");
  }

  return await db.productos.add(producto);
}

export async function actualizarProducto(id, datos) {
  const producto = await db.productos.get(id);

  if (!producto) {
    throw new Error("Producto no encontrado.");
  }

  if (producto.codigo !== datos.codigo) {
    const existe = await obtenerProductoPorCodigo(datos.codigo);

    if (existe) {
      throw new Error("Ya existe un producto con ese código.");
    }
  }

  await db.productos.update(id, {
    ...datos,
    updatedAt: new Date(),
  });
}

export async function eliminarProducto(id) {
  await db.productos.delete(id);
}

export async function importarProductos(productos) {
  const ahora = new Date();

  const existentes = await db.productos.toArray();

  const mapaExistentes = new Map(
    existentes.map((producto) => [
      String(producto.codigo).trim(),
      producto,
    ]),
  );

  const productosProcesados = productos.map((producto) => {
    const codigo = String(producto.codigo).trim();

    const existente = mapaExistentes.get(codigo);

    if (existente) {
      return {
        codigo,
        nombre: producto.nombre,
        familia: producto.familia,
        unidad: producto.unidad,
        cantidad: existente.cantidad ?? 0,
        obsoletos: existente.obsoletos ?? 0,
        observacion: existente.observacion ?? "",
        valorUnitario: existente.valorUnitario ?? 0,
        createdAt: existente.createdAt ?? ahora,
        updatedAt: ahora,
      };
    }

    return {
      codigo,
      nombre: producto.nombre,
      familia: producto.familia,
      unidad: producto.unidad,
      cantidad: 0,
      obsoletos: 0,
      observacion: "",
      valorUnitario: 0,
      createdAt: ahora,
      updatedAt: ahora,
    };
  });

  await db.productos.clear();

  await db.productos.bulkAdd(productosProcesados);

  return {
    total: productosProcesados.length,
  };
}

export async function actualizarCantidad(
  id,
  cantidad,
  obsoletos = 0,
) {
  const ahora = new Date();

  await db.productos.update(id, {
    cantidad,
    obsoletos,
    ultimoInventariadoAt: ahora,
    updatedAt: ahora,
  });
}

export async function reiniciarCantidades() {
  const productos = await db.productos.toArray();

  const ahora = new Date();

  const productosActualizados = productos.map((producto) => ({
    ...producto,
    cantidad: 0,
    obsoletos: 0,
    observacion: "",
    ultimoInventariadoAt: null,
    updatedAt: ahora,
  }));

  await db.productos.bulkPut(productosActualizados);
}

export async function actualizarObservacion(id, observacion) {
  await db.productos.update(id, {
    observacion,
    updatedAt: new Date(),
  });
}

export async function importarValorizaciones(valorizaciones) {
  const productos = await db.productos.toArray();

  const ahora = new Date();

  let encontrados = 0;

  const productosActualizados = productos.map((producto) => {
    const fila = valorizaciones.find(
      (v) =>
        String(v.codigo).trim() ===
        String(producto.codigo).trim(),
    );

    if (!fila) {
      return producto;
    }

    encontrados++;

    return {
      ...producto,
      valorUnitario: Number(fila.valorUnitario),
      updatedAt: ahora,
    };
  });

  console.log(
    "Coincidencias encontradas:",
    encontrados,
  );

  await db.productos.bulkPut(productosActualizados);

  return {
    ok: true,
    total: encontrados,
  };
}

export async function importarInventario(productosImportados) {
  const productos = await db.productos.toArray();

  const mapaImportados = new Map(
    productosImportados.map((producto) => [
      String(producto.codigo).trim(),
      producto,
    ]),
  );

  const ahora = new Date();

  let encontrados = 0;
  let noEncontrados = 0;

  const productosActualizados = productos.map((producto) => {
    const productoImportado =
      mapaImportados.get(
        String(producto.codigo).trim(),
      );

    if (!productoImportado) {
      noEncontrados++;
      return producto;
    }

    encontrados++;

    return {
      ...producto,
      cantidad: Number(productoImportado.cantidad ?? 0),
      obsoletos:
        Number(productoImportado.obsoletos ?? producto.obsoletos ?? 0),
      observacion:
        productoImportado.observacion ?? "",
      updatedAt: ahora,
    };
  });

  await db.productos.bulkPut(productosActualizados);

  return {
    encontrados,
    noEncontrados,
    totalImportados: productosImportados.length,
  };
}

export async function obtenerUltimoProductoInventariado() {
  const productos = await db.productos.toArray();

  const productosInventariados = productos.filter(
    (producto) => producto.ultimoInventariadoAt,
  );

  if (productosInventariados.length === 0) {
    return null;
  }

  return productosInventariados.reduce(
    (ultimo, producto) => {
      return new Date(producto.ultimoInventariadoAt) >
        new Date(ultimo.ultimoInventariadoAt)
        ? producto
        : ultimo;
    },
  );
}