import { FlaskConical, Sprout, ClipboardList } from "lucide-react";

import "./ResumenConsumo.css";

function ResumenConsumo({ resumen, cargando = false }) {
  const indicadores = [
    {
      id: "herbicidas",
      titulo: "Herbicidas analizados",
      valor: resumen?.herbicidasAnalizados ?? 0,
      descripcion: "Productos incluidos en el análisis",
      icono: FlaskConical,
    },
    {
      id: "aplicaciones",
      titulo: "Aplicaciones realizadas",
      valor: resumen?.aplicacionesUnicas ?? 0,
      descripcion: "Aplicaciones únicas registradas",
      icono: Sprout,
    },
    {
      id: "registros",
      titulo: "Registros de consumo",
      valor: resumen?.registrosConsumo ?? 0,
      descripcion: "Movimientos asociados al consumo",
      icono: ClipboardList,
    },
  ];

  const formatoNumero = new Intl.NumberFormat("es-CO");

  return (
    <section className="resumen-consumo">
      <div className="resumen-consumo__header">
        <div>
          <span className="resumen-consumo__eyebrow">
            INDICADORES GENERALES
          </span>

          <h3>Resumen de consumo</h3>

          <p>
            Vista general del comportamiento de los herbicidas registrados en el
            sistema.
          </p>
        </div>
      </div>

      <div className="resumen-consumo__grid">
        {indicadores.map((indicador) => {
          const Icono = indicador.icono;

          return (
            <article className="resumen-consumo__card" key={indicador.id}>
              <div className="resumen-consumo__card-top">
                <span className="resumen-consumo__label">
                  {indicador.titulo}
                </span>

                <div className="resumen-consumo__icon">
                  <Icono size={20} strokeWidth={1.8} />
                </div>
              </div>

              <strong className="resumen-consumo__value">
                {cargando
                  ? "—"
                  : formatoNumero.format(Number(indicador.valor) || 0)}
              </strong>

              <span className="resumen-consumo__description">
                {indicador.descripcion}
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default ResumenConsumo;
