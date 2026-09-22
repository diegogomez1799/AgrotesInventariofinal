import "./QRTable.css";

function QRTable({
  productos,
  seleccionarProducto,
  productosSeleccionados,
  seleccionarParaImprimir,
}) {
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
        <th></th>
        <th>Código</th>
        <th>Producto</th>
        <th>Unidad</th>
        <th>Acción</th>
      </tr>
    </thead>

    <tbody>
      {productos.map((producto) => (
        <tr
  key={producto.id}
  className={
    productosSeleccionados.includes(producto.id)
      ? "fila-seleccionada"
      : ""
  }
  onClick={() => seleccionarParaImprimir(producto.id)}
>
          <td>
            <input
  type="checkbox"
  checked={productosSeleccionados.includes(producto.id)}
  onClick={(e) => e.stopPropagation()}
  onChange={() => seleccionarParaImprimir(producto.id)}
/>
          </td>

          <td>{producto.codigo}</td>

          <td>
  <span className="nombre-producto">
    {producto.nombre}
  </span>
</td>

          <td>{producto.unidad.split("_")[0].trim()}</td>

          <td>
            <button
  className="btn-generar"
  onClick={(e) => {
    e.stopPropagation();
    seleccionarProducto(producto);
  }}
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
