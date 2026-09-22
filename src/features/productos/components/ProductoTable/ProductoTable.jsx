import "./ProductoTable.css";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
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

      <th>Familia</th>

      <th>Unidad</th>

      <th>Acciones</th>
    </tr>
  </thead>

  <tbody>
    {productos.map((producto) => (
      <tr key={producto.id}>
        <td>{producto.codigo}</td>

        <td>{producto.nombre}</td>

        <td>{producto.familia}</td>

        <td>{producto.unidad.split("_")[0].trim()}</td>

        <td className="acciones">
          <button
            className="btn-icono editar"
            onClick={() => onEditar(producto)}
            title="Editar"
          >
            <FiEdit2 />
          </button>

          <button
            className="btn-icono eliminar"
            onClick={() => onEliminar(producto)}
            title="Eliminar"
          >
            <FiTrash2 />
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
