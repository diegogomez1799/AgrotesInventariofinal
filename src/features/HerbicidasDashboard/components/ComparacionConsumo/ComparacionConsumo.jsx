import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import "./ComparacionConsumo.css";

const formatoNumero = (valor) =>
  new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0);

function TooltipConsumo({ active, payload, unidad }) {
  if (!active || !payload?.length) return null;

  const datos = payload[0].payload;

  return (
    <div className="hd-comparacion-tooltip">
      <strong>{datos.nombre}</strong>

      <div>
        <span className="hd-tooltip-dot hd-tooltip-dot--real" />
        Consumo real:
        <b>
          {formatoNumero(datos.real)} {unidad}
        </b>
      </div>

      <div>
        <span className="hd-tooltip-dot hd-tooltip-dot--recomendado" />
        Consumo recomendado:
        <b>
          {formatoNumero(datos.recomendado)} {unidad}
        </b>
      </div>
    </div>
  );
}

export default function ComparacionConsumo({ herbicidas = [] }) {
  const datos = herbicidas
    .filter((item) => {
      return (
        item.tieneMovimientos &&
        item.comparacionCompleta &&
        item.consumoRecomendado !== null &&
        Number.isFinite(Number(item.consumoReal)) &&
        Number.isFinite(Number(item.consumoRecomendado))
      );
    })
    .map((item) => ({
      ...item,
      real: Number(item.consumoReal),
      recomendado: Number(item.consumoRecomendado),
      desviacion: Number(item.desviacionPorcentual),
    }))
    .sort((a, b) => Math.abs(b.desviacion || 0) - Math.abs(a.desviacion || 0));

  if (!datos.length) {
    return (
      <section className="hd-comparacion-panel">
        <div className="hd-comparacion-empty">
          No hay herbicidas con información suficiente para comparar el consumo
          real y recomendado.
        </div>
      </section>
    );
  }

  return (
    <section className="hd-comparacion-panel">
      <div className="hd-comparacion-header">
        <div>
          <span className="hd-section-eyebrow">ANÁLISIS DE CONSUMO</span>

          <h3>Consumo real vs. recomendado</h3>

          <p>
            Comparación del consumo registrado frente a la cantidad recomendada
            para cada herbicida.
          </p>
        </div>

        <div className="hd-comparacion-legend">
          <span>
            <i className="hd-legend-dot hd-legend-dot--real" />
            Real
          </span>

          <span>
            <i className="hd-legend-dot hd-legend-dot--recomendado" />
            Recomendado
          </span>
        </div>
      </div>

      <div className="hd-comparacion-lista">
        {datos.map((item) => {
          const nombre = item.herbicida.nombre;
          const unidad = item.herbicida.unidadMedida || "";

          const desviacion = item.desviacion;
          const tieneDesviacion = Number.isFinite(desviacion);

          const desviacionPositiva = tieneDesviacion && desviacion > 0;

          const desviacionNegativa = tieneDesviacion && desviacion < 0;

          const maximo = Math.max(item.real, item.recomendado, 1);

          return (
            <article className="hd-comparacion-item" key={item.herbicida.id}>
              <div className="hd-comparacion-item-header">
                <div className="hd-comparacion-producto">
                  <h4>{nombre}</h4>

                  <span>Código {item.herbicida.codigo}</span>
                </div>

                {tieneDesviacion && (
                  <span
                    className={`hd-desviacion ${
                      desviacionPositiva
                        ? "hd-desviacion--positiva"
                        : desviacionNegativa
                          ? "hd-desviacion--negativa"
                          : "hd-desviacion--neutral"
                    }`}
                  >
                    {desviacion > 0 ? "+" : ""}
                    {formatoNumero(desviacion)}%
                  </span>
                )}
              </div>

              <div className="hd-comparacion-chart">
                <ResponsiveContainer width="100%" height={76}>
                  <BarChart
                    data={[
                      {
                        nombre,
                        real: item.real,
                        recomendado: item.recomendado,
                      },
                    ]}
                    layout="vertical"
                    margin={{
                      top: 5,
                      right: 12,
                      bottom: 5,
                      left: 0,
                    }}
                    barGap={5}
                  >
                    <XAxis type="number" domain={[0, maximo * 1.25]} hide />

                    <YAxis type="category" dataKey="nombre" hide />

                    <Tooltip
                      cursor={false}
                      content={(props) => (
                        <TooltipConsumo {...props} unidad={unidad} />
                      )}
                    />

                    <Bar
                      dataKey="real"
                      name="Consumo real"
                      fill="#245f2e"
                      barSize={12}
                      radius={[0, 5, 5, 0]}
                      isAnimationActive={true}
                    />

                    <Bar
                      dataKey="recomendado"
                      name="Consumo recomendado"
                      fill="#a9c9ad"
                      barSize={12}
                      radius={[0, 5, 5, 0]}
                      isAnimationActive={true}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="hd-comparacion-valores">
                <div>
                  <span>Real</span>
                  <strong>
                    {formatoNumero(item.real)} <small>{unidad}</small>
                  </strong>
                </div>

                <div>
                  <span>Recomendado</span>
                  <strong>
                    {formatoNumero(item.recomendado)} <small>{unidad}</small>
                  </strong>
                </div>
              </div>

              <div className="hd-comparacion-footer">
                <span>{item.aplicaciones} aplicaciones</span>

                <span>{item.aplicacionesConExceso} con exceso</span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="hd-comparacion-nota">
        <span>
          La comparación utiliza una escala independiente para cada herbicida.
          Los porcentajes corresponden a la desviación calculada por el backend.
        </span>
      </div>
    </section>
  );
}
