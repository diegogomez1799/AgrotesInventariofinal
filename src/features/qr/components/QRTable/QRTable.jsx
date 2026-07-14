import "./QRTable.css";

function QRTable({ productos, seleccionarProducto }) {
  if (productos.length === 0) {
    return (
      <div className="tabla-vacia">
        <h3>No hay productos</h3>

        <p>No se encontraron productos.</p>
      </div>
    );
  }

  return (
    <div className="tabla-container">
      <table className="tabla-qr">
        <thead>
          <tr>
            <th>Código</th>
            <th>Producto</th>
            <th>Unidad</th>
            <th>Acción</th>
          </tr>
        </thead>

        <tbody>
          {productos.map((producto) => (
            <tr key={producto.id}>
              <td>{producto.codigo}</td>

              <td>{producto.nombre}</td>

              <td>{producto.unidad}</td>

              <td>
                <button
                  className="btn-generar"
                  onClick={() => seleccionarProducto(producto)}
                >
                  Generar QR
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default QRTable;
