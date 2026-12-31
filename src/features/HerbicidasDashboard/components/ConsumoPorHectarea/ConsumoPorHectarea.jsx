import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";

import "./ConsumoPorHectarea.css";

const formatoNumero = (valor, decimales = 2) =>
  new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: decimales,
  }).format(Number(valor) || 0);

function TooltipConsumoHectarea({ active, payload }) {
  if (!active || !payload?.length) return null;

  const dato = payload[0]?.payload;
  if (!dato) return null;

  return (
    <div className="hd-hectarea-tooltip">
      <strong>{dato.nombreCompleto}</strong>
      <div className="hd-hectarea-tooltip__item">
        <span>Gasto por hectárea</span>
        <b>
          {formatoNumero(dato.consumoPorHectarea, 3)} {dato.unidad}/ha
        </b>
      </div>
      <div className="hd-hectarea-tooltip__item">
        <span>Consumo total</span>
        <b>
          {formatoNumero(dato.consumoReal)} {dato.unidad}
        </b>
      </div>
      <div className="hd-hectarea-tooltip__item">
        <span>Superficie aplicada</span>
        <b>{formatoNumero(dato.hectareasAplicadas)} ha</b>
      </div>
      <div className="hd-hectarea-tooltip__item">
        <span>Aplicaciones</span>
        <b>{formatoNumero(dato.aplicaciones, 0)}</b>
      </div>
    </div>
  );
}

export default function ConsumoPorHectarea({ herbicidas = [] }) {
  const datos = herbicidas
    .filter((item) => {
      const porHa = Number(item.consumoPorHectarea);
      const hectareas = Number(
        item.hectareasProducto ?? item.hectareasAplicadas,
      );
      return (
        item.tieneMovimientos &&
        Number.isFinite(porHa) &&
        porHa > 0 &&
        Number.isFinite(hectareas) &&
        hectareas > 0
      );
    })
    .map((item) => {
      const herbicida = item.herbicida || {};
      const nombre = herbicida.nombre || "Sin nombre";
      return {
        id: herbicida.id ?? nombre,
        nombreCorto:
          nombre.length > 18 ? `${nombre.slice(0, 17).trim()}…` : nombre,
        nombreCompleto: nombre,
        codigo: herbicida.codigo || "",
        unidad: herbicida.unidadMedida || "",
        consumoPorHectarea: Number(item.consumoPorHectarea),
        consumoReal: Number(item.consumoReal),
        hectareasAplicadas: Number(
          item.hectareasProducto ?? item.hectareasAplicadas,
        ),
        aplicaciones: Number(item.aplicaciones) || 0,
      };
    })
    .sort((a, b) => b.consumoPorHectarea - a.consumoPorHectarea);

  if (!datos.length) {
    return (
      <section className="hd-hectarea-panel">
        <div className="hd-hectarea-empty">
          <span className="hd-hectarea-empty__icon">—</span>
          <h4>Sin datos por hectárea</h4>
          <p>
            No hay registros con superficie aplicada suficiente para calcular el
            gasto por hectárea con los filtros actuales.
          </p>
        </div>
      </section>
    );
  }

  // Ajusta la altura dinámica si hay muchos productos para que no se aprieten las barras
  const alturaGrafica = Math.max(320, datos.length * 46);

  return (
    <section className="hd-hectarea-panel">
      <header className="hd-hectarea-header">
        <div className="hd-hectarea-heading">
          <span className="hd-section-eyebrow">RENDIMIENTO POR ÁREA</span>
          <h3>Gasto por hectárea por producto</h3>
          <p>
            Relación entre la cantidad total utilizada y las hectáreas aplicadas
            de cada herbicida.
          </p>
        </div>

        <div className="hd-hectarea-resumen">
          <span>Productos</span>
          <strong>{datos.length}</strong>
        </div>
      </header>

      <div className="hd-hectarea-leyenda">
        <span className="hd-hectarea-leyenda__item">
          <i className="hd-hectarea-punto hd-hectarea-punto--mayor" />
          Mayor gasto / ha
        </span>
        <span className="hd-hectarea-leyenda__item">
          <i className="hd-hectarea-punto hd-hectarea-punto--base" />
          Resto de productos
        </span>
      </div>

      <div
        className="hd-hectarea-chart"
        style={{ height: `${alturaGrafica}px` }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={datos}
            layout="vertical"
            margin={{ top: 6, right: 24, left: 6, bottom: 6 }}
            barCategoryGap="24%"
          >
            <CartesianGrid
              stroke="rgba(71, 105, 79, 0.16)"
              strokeDasharray="4 4"
              horizontal={false}
            />
            <XAxis
              type="number"
              tick={{ fill: "#718176", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(val) => formatoNumero(val, 2)}
            />
            <YAxis
              type="category"
              dataKey="nombreCorto"
              width={118}
              tick={{ fill: "#203329", fontSize: 11, fontWeight: 700 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "rgba(207, 229, 213, 0.35)" }}
              content={<TooltipConsumoHectarea />}
            />
            <Bar
              dataKey="consumoPorHectarea"
              radius={[0, 7, 7, 0]}
              maxBarSize={24}
              isAnimationActive={false}
            >
              {datos.map((entry, index) => (
                <Cell
                  key={`cell-${entry.id}`}
                  fill={index === 0 ? "#a97842" : "#287a48"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <footer className="hd-hectarea-nota">
        <span>
          El cálculo divide el consumo real total entre la superficie aplicada
          (unidad/ha) según los filtros seleccionados arriba.
        </span>
      </footer>
    </section>
  );
}
