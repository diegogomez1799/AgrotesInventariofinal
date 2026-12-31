import "./ComparacionConsumo.css";

const formatoNumero = (valor) =>
  new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0);

const formatoPorcentaje = (valor) =>
  `${valor > 0 ? "+" : ""}${formatoNumero(valor)}%`;

export default function ComparacionConsumo({ herbicidas = [] }) {
  const datos = herbicidas
    .filter((item) => {
      const real = Number(item.consumoReal);
      const recomendado = Number(item.consumoRecomendado);
      const desviacion = Number(item.desviacionPorcentual);

      return (
        item.tieneMovimientos &&
        item.comparacionCompleta &&
        Number.isFinite(real) &&
        Number.isFinite(recomendado) &&
        recomendado > 0 &&
        Number.isFinite(desviacion)
      );
    })
    .map((item) => ({
      ...item,
      real: Number(item.consumoReal),
      recomendado: Number(item.consumoRecomendado),
      desviacion: Number(item.desviacionPorcentual),
    }))
    .sort((a, b) => b.desviacion - a.desviacion);

  if (!datos.length) {
    return (
      <section className="hd-comparacion-panel">
        <div className="hd-comparacion-empty">
          <span className="hd-comparacion-empty__icon">—</span>
          <h4>Sin información para comparar</h4>
          <p>
            No hay herbicidas con consumo real y recomendado suficiente para
            construir el ranking.
          </p>
        </div>
      </section>
    );
  }

  const maxDesviacion = Math.max(
    10,
    ...datos.map((item) => Math.abs(item.desviacion)),
  );

  return (
    <section className="hd-comparacion-panel">
      <header className="hd-comparacion-header">
        <div className="hd-comparacion-heading">
          <span className="hd-section-eyebrow">CONTROL DE CONSUMO</span>

          <h3>Desviación del consumo recomendado</h3>

          <p>
            Ranking de herbicidas según la diferencia porcentual entre el
            consumo real y el consumo recomendado.
          </p>
        </div>

        <div className="hd-comparacion-resumen">
          <span>Herbicidas analizados</span>
          <strong>{datos.length}</strong>
        </div>
      </header>

      <div className="hd-comparacion-leyenda">
        <span className="hd-comparacion-leyenda__item">
          <i className="hd-comparacion-punto hd-comparacion-punto--inferior" />
          Por debajo de lo recomendado
        </span>

        <span className="hd-comparacion-leyenda__item">
          <i className="hd-comparacion-punto hd-comparacion-punto--exceso" />
          Por encima de lo recomendado
        </span>
      </div>

      <div className="hd-comparacion-eje">
        <span>Menor consumo</span>
        <strong>0% · Recomendado</strong>
        <span>Mayor consumo</span>
      </div>

      <div className="hd-comparacion-lista">
        {datos.map((item, index) => {
          const herbicida = item.herbicida || {};
          const nombre = herbicida.nombre || "Herbicida sin nombre";
          const codigo = herbicida.codigo || "Sin código";
          const unidad = herbicida.unidadMedida || "";

          const desviacion = item.desviacion;
          const esExceso = desviacion > 0;
          const esInferior = desviacion < 0;

          const ancho = Math.min(
            (Math.abs(desviacion) / maxDesviacion) * 50,
            50,
          );

          return (
            <article
              className="hd-comparacion-item"
              key={herbicida.id ?? `${nombre}-${index}`}
            >
              <div className="hd-comparacion-identidad">
                <span className="hd-comparacion-posicion">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div className="hd-comparacion-nombre">
                  <h4>{nombre}</h4>
                  <span>{codigo}</span>
                </div>

                <span
                  className={`hd-comparacion-porcentaje ${
                    esExceso
                      ? "hd-comparacion-porcentaje--exceso"
                      : esInferior
                        ? "hd-comparacion-porcentaje--inferior"
                        : "hd-comparacion-porcentaje--neutral"
                  }`}
                >
                  {formatoPorcentaje(desviacion)}
                </span>
              </div>

              <div
                className="hd-comparacion-escala"
                role="img"
                aria-label={`${nombre}: desviación de ${formatoPorcentaje(desviacion)}`}
              >
                <div className="hd-comparacion-mitad hd-comparacion-mitad--izquierda">
                  {esInferior && (
                    <div
                      className="hd-comparacion-barra hd-comparacion-barra--inferior"
                      style={{ width: `${ancho * 2}%` }}
                    />
                  )}
                </div>

                <div className="hd-comparacion-cero">
                  <span />
                </div>

                <div className="hd-comparacion-mitad hd-comparacion-mitad--derecha">
                  {esExceso && (
                    <div
                      className="hd-comparacion-barra hd-comparacion-barra--exceso"
                      style={{ width: `${ancho * 2}%` }}
                    />
                  )}
                </div>
              </div>

              <div className="hd-comparacion-metricas">
                <div>
                  <span>Consumo real</span>
                  <strong>
                    {formatoNumero(item.real)}
                    <small>{unidad}</small>
                  </strong>
                </div>

                <div>
                  <span>Consumo recomendado</span>
                  <strong>
                    {formatoNumero(item.recomendado)}
                    <small>{unidad}</small>
                  </strong>
                </div>

                <div>
                  <span>Aplicaciones</span>
                  <strong>{formatoNumero(item.aplicaciones)}</strong>
                </div>

                <div>
                  <span>Con exceso</span>
                  <strong
                    className={
                      Number(item.aplicacionesConExceso) > 0
                        ? "hd-comparacion-dato--alerta"
                        : ""
                    }
                  >
                    {formatoNumero(item.aplicacionesConExceso)}
                  </strong>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <footer className="hd-comparacion-nota">
        <span>
          La línea central representa el consumo recomendado (0% de desviación).
          Las barras muestran la diferencia porcentual calculada por el backend.
        </span>
      </footer>
    </section>
  );
}
