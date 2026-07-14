import "./InventarioTable.css";

function InventarioTable({ productos, abrirCantidad }) {
  if (productos.length === 0) {
    return (
      <div className="tabla-vacia">
        <h3>No hay productos</h3>
        <p>Importe primero un catálogo.</p>
      </div>
    );
  }

  return (
    <div className="tabla-container">
      <table className="tabla-inventario">
        <thead>
          <tr>
            <th>Código</th>
            <th>Producto</th>
            <th>Unidad</th>
            <th>Cantidad</th>
          </tr>
        </thead>

        <tbody>
          {productos.map((producto) => (
            <tr
              key={producto.id}
              onClick={() => abrirCantidad(producto)}
              className="fila-inventario"
            >
              <td>{producto.codigo}</td>

              <td>{producto.nombre}</td>

              <td>{producto.unidad}</td>

              <td>{producto.cantidad ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default InventarioTable;
