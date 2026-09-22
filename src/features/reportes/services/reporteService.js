import db from "../../../database/db";

export async function guardarReporte(
reporte,
) {
return await db.reportes.add({
tipo: reporte.tipo,
almacen: reporte.almacen,
fecha: reporte.fecha,
nombreArchivo: reporte.nombreArchivo,
archivo: reporte.archivo,
tipoMime:
reporte.tipoMime ||
"application/octet-stream",
createdAt: new Date(),
});
}

export async function obtenerReportes() {
return await db.reportes
.orderBy("createdAt")
.reverse()
.toArray();
}

export async function obtenerReportePorId(
id,
) {
return await db.reportes.get(id);
}

export async function eliminarReporte(
id,
) {
return await db.reportes.delete(id);
}

export async function descargarReporte(
reporte,
) {
if (
!reporte ||
!reporte.archivo
) {
throw new Error(
"El archivo del reporte no existe.",
);
}

const blob =
reporte.archivo instanceof Blob
? reporte.archivo
: new Blob(
[reporte.archivo],
{
type:
reporte.tipoMime ||
"application/octet-stream",
},
);

const url =
URL.createObjectURL(
blob,
);

const enlace =
document.createElement(
"a",
);

enlace.href = url;

enlace.download =
reporte.nombreArchivo;

document.body.appendChild(
enlace,
);

enlace.click();

document.body.removeChild(
enlace,
);

URL.revokeObjectURL(
url,
);
}
