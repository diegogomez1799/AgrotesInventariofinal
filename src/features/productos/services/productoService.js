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
    existentes.map((producto) => [producto.codigo, producto]),
  );

  const productosProcesados = productos.map((producto) => {
    const existente = mapaExistentes.get(producto.codigo);

    if (existente) {
      return {
        ...existente,
        nombre: producto.nombre,
        unidad: producto.unidad,
        updatedAt: ahora,
      };
    }

    return {
      codigo: producto.codigo,
      nombre: producto.nombre,
      unidad: producto.unidad,
      cantidad: 0,
      createdAt: ahora,
      updatedAt: ahora,
    };
  });

  await db.productos.bulkPut(productosProcesados);

  return {
    total: productosProcesados.length,
  };
}
export async function actualizarCantidad(id, cantidad) {
  await db.productos.update(id, {
    cantidad,
    updatedAt: new Date(),
  });
}
export async function reiniciarCantidades() {
  const productos = await db.productos.toArray();

  const ahora = new Date();

  const productosActualizados = productos.map((producto) => ({
    ...producto,
    cantidad: 0,
    updatedAt: ahora,
  }));

  await db.productos.bulkPut(productosActualizados);
}
