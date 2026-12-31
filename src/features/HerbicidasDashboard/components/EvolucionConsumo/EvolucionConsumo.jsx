import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import "./EvolucionConsumo.css";

const MESES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

const formatoNumero = (valor) =>
  new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 2,
  }).format(Number(valor) || 0);

function TooltipEvolucion({ active, payload, label, unidad, vistaDiaria, nombreMes }) {
  if (!active || !payload?.length) return null;

  const valores = payload.filter(
    (item) => item.value !== null && item.value !== undefined,
  );

  if (!valores.length) return null;

  const fechaEtiqueta = vistaDiaria
    ? `Día ${String(label).slice(8, 10)} · ${nombreMes}`
    : `${MESES[Number(String(label).slice(5, 7)) - 1] || ""} ${String(label).slice(0, 4)}`;

  return (
    <div className="hd-evolucion-tooltip">
      <strong>{fechaEtiqueta}</strong>
      {valores.map((item) => (
        <div className="hd-evolucion-tooltip__item" key={item.dataKey}>
          <span
            className="hd-evolucion-tooltip__dot"
            style={{ background: item.color }}
          />
          <span>{item.name}</span>
          <b>
            {formatoNumero(item.value)} {unidad}
          </b>
        </div>
      ))}
    </div>
  );
}

function SelectorAnio({ label, value, options, onChange }) {
  return (
    <label className="hd-evolucion-control">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      >
        {options.map((anio) => (
          <option key={anio} value={anio}>
            {anio}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function EvolucionConsumo({
  series,
  herbicidas = [],
  fincas = [],
  anio,
  anioComparativo,
  herbicidaId,
  fincaId = "",
  mes = "",
  onMesChange,
  aniosDisponibles = [],
  onAnioChange,
  onAnioComparativoChange,
  onHerbicidaChange,
  onFincaChange,
  cargando = false,
}) {
  const actual = series?.actual || [];
  const comparativo = series?.comparativo || [];
  const unidad = series?.unidadMedida || "";
  const nombreSeleccion = herbicidaId
    ? herbicidas.find((item) => String(item.id) === String(herbicidaId))
        ?.nombre ||
      series?.seleccion?.nombre ||
      "Herbicida seleccionado"
    : "Todos los herbicidas";

  const vistaDiaria = series?.agrupacion === "DIARIA";
  const nombreMes = mes
    ? [
        "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
        "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
      ][Number(mes) - 1]
    : "";

  const datos = vistaDiaria
    ? actual.map((item) => ({
        periodo: item.periodo,
        etiqueta: Number(item.periodo.slice(8, 10)),
        actual: item.consumoReal,
        comparativo: null,
      }))
    : MESES.map((nombre, indice) => ({
        mes: nombre,
        periodo: `${anio}-${String(indice + 1).padStart(2, "0")}`,
        etiqueta: nombre,
        actual: actual[indice]?.consumoReal ?? null,
        comparativo: comparativo[indice]?.consumoReal ?? null,
      }));

  const hayActual = vistaDiaria
    ? Number(series?.resumenGeneral?.registrosConsumo ?? 0) > 0
    : datos.some((item) => item.actual !== null);
  const hayComparativo = !vistaDiaria && datos.some((item) => item.comparativo !== null);

  return (
    <section className="hd-evolucion-panel">
      <header className="hd-evolucion-header">
        <div className="hd-evolucion-header__copy">
          <span className="hd-section-eyebrow">COMPORTAMIENTO HISTÓRICO</span>
          <h3>
            {vistaDiaria
              ? `Consumo diario de ${nombreMes} ${anio}`
              : "Evolución anual del consumo"}
          </h3>
          <p>
            {vistaDiaria
              ? `Consumo diario de ${nombreSeleccion.toLowerCase()} durante ${nombreMes}.`
              : `Consumo mensual de ${nombreSeleccion.toLowerCase()}, comparado entre dos años. La gráfica solo representa meses con movimientos.`}
          </p>
        </div>
        <div className="hd-evolucion-unidad" aria-label="Unidad de medida">
          <span>Unidad</span>
          <strong>{unidad || "—"}</strong>
        </div>
      </header>

      <div className="hd-evolucion-controles">
        <section className="hd-evolucion-grupo hd-evolucion-grupo--generales">
          <div className="hd-evolucion-grupo__encabezado">
            <strong>Filtros generales</strong>
            <span>Delimita la información</span>
          </div>
          <div className="hd-evolucion-grupo__campos">
            <label className="hd-evolucion-control hd-evolucion-control--finca">
              <span>Finca</span>
              <select
                value={fincaId}
                onChange={(event) => onFincaChange(event.target.value)}
              >
                <option value="">Todas las fincas</option>
                {fincas.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label className="hd-evolucion-control hd-evolucion-control--herbicida">
              <span>Herbicida</span>
              <select
                value={herbicidaId}
                onChange={(event) => onHerbicidaChange(event.target.value)}
              >
                <option value="">Todos los herbicidas</option>
                {herbicidas.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="hd-evolucion-grupo hd-evolucion-grupo--periodo">
          <div className="hd-evolucion-grupo__encabezado">
            <strong>Periodo de análisis</strong>
            <span>{vistaDiaria ? "Vista diaria" : "Vista anual comparativa"}</span>
          </div>
          <div className="hd-evolucion-grupo__campos">
            <label className="hd-evolucion-control hd-evolucion-control--mes">
              <span>Mes</span>
              <select
                value={mes}
                onChange={(event) => onMesChange(event.target.value)}
              >
                <option value="">Todos los meses</option>
                {[
                  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
                  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
                ].map((nombre, indice) => (
                  <option key={indice + 1} value={indice + 1}>
                    {nombre}
                  </option>
                ))}
              </select>
            </label>

            <SelectorAnio
              label="Año principal"
              value={anio}
              options={aniosDisponibles}
              onChange={onAnioChange}
            />

            {!vistaDiaria && (
              <SelectorAnio
                label="Comparar con"
                value={anioComparativo}
                options={aniosDisponibles}
                onChange={onAnioComparativoChange}
              />
            )}
          </div>
        </section>
      </div>

      <div className="hd-evolucion-leyenda">
        <span>
          <i className="hd-evolucion-leyenda__actual" />
          {vistaDiaria ? `${nombreMes} ${anio}` : anio}
        </span>
        {!vistaDiaria && (
          <span>
            <i className="hd-evolucion-leyenda__comparativo" /> {anioComparativo}
          </span>
        )}
      </div>

      {cargando ? (
        <div className="hd-evolucion-empty">
          Actualizando evolución del consumo...
        </div>
      ) : !hayActual && !hayComparativo ? (
        <div className="hd-evolucion-empty">
          {vistaDiaria
            ? `No hay movimientos de consumo para ${nombreMes} de ${anio}.`
            : "No hay movimientos de consumo para los años seleccionados."}
        </div>
      ) : (
        <div className="hd-evolucion-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={datos}
              margin={{ top: 15, right: 20, left: 5, bottom: 5 }}
            >
              <CartesianGrid
                stroke="rgba(71, 105, 79, 0.16)"
                strokeDasharray="4 4"
                vertical={false}
              />
              <XAxis
                dataKey="periodo"
                tickFormatter={(_, index) => datos[index]?.etiqueta ?? ""}
                interval={0}
                tick={{ fill: "#718176", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#718176", fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={65}
                tickFormatter={formatoNumero}
                domain={[0, "auto"]}
              />
              <Tooltip
                content={(props) => (
                  <TooltipEvolucion {...props} unidad={unidad} vistaDiaria={vistaDiaria} nombreMes={nombreMes} />
                )}
              />
              <Legend wrapperStyle={{ fontSize: 10, paddingTop: 12 }} />
              {hayActual && (
                <Line
                  type="monotone"
                  dataKey="actual"
                  name={vistaDiaria ? "Consumo diario" : String(anio)}
                  stroke="#287a48"
                  strokeWidth={3}
                  dot={{ r: 3, strokeWidth: 1, fill: "#fff" }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              )}
              {!vistaDiaria && hayComparativo && (
                <Line
                  type="monotone"
                  dataKey="comparativo"
                  name={String(anioComparativo)}
                  stroke="#a97842"
                  strokeWidth={2.5}
                  strokeDasharray="6 5"
                  dot={{ r: 3, strokeWidth: 1, fill: "#fff" }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
