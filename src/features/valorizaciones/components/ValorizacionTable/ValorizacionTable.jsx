import "./ValorizacionTable.css";
import ValorEditable from "../ValorEditable/ValorEditable";

function ValorizacionTable({ productos, actualizarValor }) {
  if (!productos || productos.length === 0) {
    return (
      <div className="tabla-vacia">
        <h3>No se encontraron productos.</h3>
        <p>No hay productos para valorizar.</p>
      </div>
    );
  }

  return (
    <div className="tabla-container">
      <table className="tabla-valorizacion">
        <thead>
          <tr>
            <th>Código</th>
            <th>Producto</th>
            <th className="centro">Unidad</th>
            <th className="centro">Cantidad</th>
            <th className="derecha">Vlr U.</th>
            <th className="derecha">Total</th>
          </tr>
        </thead>

        <tbody>
          {productos.map((producto) => {
            const total =
              Number(producto.cantidad ?? 0) *
              Number(producto.valorUnitario ?? 0);

            return (
              <tr key={producto.id} className="fila-valorizacion">
                <td>{producto.codigo}</td>

                <td>{producto.nombre}</td>

                <td className="centro">
                  {producto.unidad?.split("_")[0] ?? ""}
                </td>

                <td className="centro">{producto.cantidad}</td>

                <td className="derecha">
                  <div className="contenedor-editable">
                    <ValorEditable
                      producto={producto}
                      actualizarValor={actualizarValor}
                    />
                  </div>
                </td>

                <td className="derecha">
                  <span className="total-celda">
                    {total.toLocaleString("es-CO", {
                      style: "currency",
                      currency: "COP",
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default ValorizacionTable;