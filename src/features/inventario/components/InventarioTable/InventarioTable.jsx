import "./InventarioTable.css";
import CantidadEditable from "../CantidadEditable/CantidadEditable";

function InventarioTable({
  productos,
  guardarCantidad,
  abrirCantidad,
}) {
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
    <th>Cantidad</th>
    <th>Unidad</th>
    <th>Observación</th>
  </tr>
</thead>

        <tbody>
          {productos.map((producto) => (
            <tr
              key={producto.id}
              className="fila-inventario"
            >
              <td>{producto.codigo}</td>

              <td>
  <span
    className="nombre-producto"
    onClick={() => abrirCantidad(producto)}
  >
    {producto.nombre}
  </span>
</td>

              <td>
                <CantidadEditable
                  producto={producto}
                  guardarCantidad={guardarCantidad}
                />
              </td>
<td>{String(producto.unidad ?? "").split("_")[0].trim()}</td>


<td>
  {producto.observacion || "-"}
</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default InventarioTable;