import {
  FlaskConical,
  Sprout,
  ClipboardList,
  CalendarDays,
} from "lucide-react";

import "./ResumenConsumo.css";

const FORMATO_NUMERO = new Intl.NumberFormat("es-CO");

function obtenerIndicadores(resumen) {
  return [
    {
      id: "herbicidas",
      titulo: "Herbicidas analizados",
      valor: resumen?.herbicidasAnalizados ?? 0,
      descripcion: "Productos incluidos en el análisis",
      icono: FlaskConical,
    },
    {
      id: "aplicaciones",
      titulo: "Aplicaciones únicas",
      valor: resumen?.aplicacionesUnicas ?? 0,
      descripcion: "Aplicaciones sin duplicar entre productos",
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
}

function TarjetasIndicadores({ resumen, cargando, periodo }) {
  const indicadores = obtenerIndicadores(resumen);

  return (
    <div className="resumen-consumo__periodo">
      <div className="resumen-consumo__periodo-header">
        <div className="resumen-consumo__periodo-icono">
          <CalendarDays size={17} strokeWidth={1.9} />
        </div>

        <div>
          <h4>{periodo}</h4>
          <span>Indicadores del periodo seleccionado</span>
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
                  <Icono size={19} strokeWidth={1.8} />
                </div>
              </div>

              <strong className="resumen-consumo__value">
                {cargando
                  ? "—"
                  : FORMATO_NUMERO.format(Number(indicador.valor) || 0)}
              </strong>

              <span className="resumen-consumo__description">
                {indicador.descripcion}
              </span>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function ResumenConsumo({
  resumen,
  resumenComparativo = null,
  cargando = false,
  periodoActual = "Periodo actual",
  periodoComparativo = "Periodo comparativo",
}) {
  const tieneComparativo =
    resumenComparativo !== null && resumenComparativo !== undefined;

  return (
    <section className="resumen-consumo">
      <div className="resumen-consumo__header">
        <div>
          <span className="resumen-consumo__eyebrow">
            INDICADORES GENERALES
          </span>

          <h3>Resumen de consumo</h3>

          <p>
            Consulta los indicadores generales y compara la actividad registrada
            entre los dos periodos.
          </p>
        </div>

        {tieneComparativo && (
          <span className="resumen-consumo__estado">Comparación activa</span>
        )}
      </div>

      <TarjetasIndicadores
        resumen={resumen}
        cargando={cargando}
        periodo={periodoActual}
      />

      {tieneComparativo && (
        <TarjetasIndicadores
          resumen={resumenComparativo}
          cargando={cargando}
          periodo={periodoComparativo}
        />
      )}
    </section>
  );
}

export default ResumenConsumo;
