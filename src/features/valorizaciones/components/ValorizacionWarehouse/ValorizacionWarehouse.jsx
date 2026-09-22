import "./ValorizacionWarehouse.css";

function ValorizacionWarehouse({
  almacen,
  onCambiarAlmacen,
  almacenes,
  bloqueado = false,
}) {

  return (
    <div className="valorizacion-warehouse">

      <div className="valorizacion-warehouse-label">

        <span className="valorizacion-warehouse-icon">
          🏭
        </span>

        <label htmlFor="almacen">
          Almacén
        </label>

      </div>

      <select
        id="almacen"
        value={almacen}
        onChange={(e) =>
          onCambiarAlmacen(
            e.target.value,
          )
        }
        disabled={bloqueado}
      >

        <option value="">
          Seleccione un almacén
        </option>

        {almacenes.map(
          (nombreAlmacen) => (

            <option
              key={
                nombreAlmacen
              }
              value={
                nombreAlmacen
              }
            >
              {nombreAlmacen}
            </option>

          ),
        )}

      </select>

    </div>
  );
}

export default ValorizacionWarehouse;