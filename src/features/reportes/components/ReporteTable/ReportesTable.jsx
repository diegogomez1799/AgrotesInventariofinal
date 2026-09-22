import ReporteRow from "../ReporteRow/ReporteRow";

import "./ReporteTable.css";

function ReportesTable({
  reportes,
  onEliminar,
  onDescargar,
}) {
  if (reportes.length === 0) {
    return (
      <div className="reportes-tabla-vacia">
        <h3>
          No hay reportes
        </h3>

        <p>
          Los documentos generados aparecerán aquí.
        </p>
      </div>
    );
  }

  return (
    <div className="reportes-tabla-contenedor">
      <table className="reportes-tabla">
        <thead>
          <tr>
            <th>
              Tipo
            </th>

            <th>
              Almacén
            </th>

            <th>
              Fecha
            </th>

            <th>
              Nombre del archivo
            </th>

            <th>
              Acción
            </th>
          </tr>
        </thead>

        <tbody>
          {reportes.map((reporte) => (
            <ReporteRow
  key={reporte.id}
  reporte={reporte}
  onEliminar={onEliminar}
  onDescargar={onDescargar}
/>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ReportesTable;