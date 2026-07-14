export function validarExcel(productos) {
  const errores = [];

  const codigos = new Set();

  productos.forEach((producto, index) => {
    const fila = index + 2;

    if (!producto.codigo) {
      errores.push(`Fila ${fila}: Código vacío.`);
    }

    if (!producto.nombre) {
      errores.push(`Fila ${fila}: Nombre vacío.`);
    }

    if (!producto.unidad) {
      errores.push(`Fila ${fila}: Unidad de medida vacía.`);
    }

    if (codigos.has(producto.codigo)) {
      errores.push(`Fila ${fila}: Código ${producto.codigo} duplicado.`);
    }

    codigos.add(producto.codigo);
  });

  return {
    valido: errores.length === 0,
    errores,
    total: productos.length,
  };
}
