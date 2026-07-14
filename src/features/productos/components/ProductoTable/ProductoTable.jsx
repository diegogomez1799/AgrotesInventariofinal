import "./ProductoTable.css";

function ProductoTable({ productos, onEditar, onEliminar }) {
  if (productos.length === 0) {
    return (
      <div className="tabla-vacia">
        <h3>No se encontraron productos.</h3>
        <p>Intenta con otro código o nombre.</p>
      </div>
    );
  }

  return (
    <div className="tabla-container">
      <table className="tabla-productos">
        <thead>
          <tr>
            <th>Código</th>

            <th>Nombre</th>

            <th>Unidad</th>

            <th>Acciones</th>
          </tr>
        </thead>

        <tbody>
          {productos.map((producto) => (
            <tr key={producto.id}>
              <td>{producto.codigo}</td>

              <td>{producto.nombre}</td>

              <td>{producto.unidad}</td>

              <td className="acciones">
                <button
                  className="btn-editar"
                  onClick={() => onEditar(producto)}
                >
                  Editar
                </button>

                <button
                  className="btn-eliminar"
                  onClick={() => onEliminar(producto)}
                >
                  Eliminar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ProductoTable;
