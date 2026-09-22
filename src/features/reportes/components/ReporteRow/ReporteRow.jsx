import { FiDownload, FiTrash2 } from "react-icons/fi";
import "./ReporteRow.css";

function ReporteRow({
  reporte,
  onEliminar,
  onDescargar,
})  {
  // Función para formatear fecha
  const formatearFecha = (fecha) => {
    if (!fecha) return "-";
    const date = fecha instanceof Date ? fecha : new Date(fecha);
    if (isNaN(date.getTime())) return "-";
    
    return date.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  // Función para formatear hora
  const formatearHora = (fecha) => {
    if (!fecha) return "-";
    const date = fecha instanceof Date ? fecha : new Date(fecha);
    if (isNaN(date.getTime())) return "-";
    
    return date.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <tr className="reporte-fila">
      <td>{reporte.tipo}</td>
      <td>{reporte.almacen}</td>
      <td className="celda-fecha-hora">
        <div className="fecha-linea">{formatearFecha(reporte.createdAt || reporte.fecha)}</div>
        <div className="hora-linea">{formatearHora(reporte.createdAt || reporte.fecha)}</div>
      </td>
      <td>{reporte.nombreArchivo}</td>
      <td className="reporte-acciones">
        <button
  className="reporte-btn descargar"
  onClick={() => onDescargar(reporte)}
  title="Descargar"
>
  <FiDownload />
</button>
        <button
          className="reporte-btn eliminar"
          onClick={() => onEliminar(reporte.id)}
          title="Eliminar"
        >
          <FiTrash2 />
        </button>
      </td>
    </tr>
  );
}

export default ReporteRow;