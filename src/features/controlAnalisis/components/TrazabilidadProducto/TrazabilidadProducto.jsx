// ============================================================
// TrazabilidadProducto.jsx
// ============================================================
//
// TRAZABILIDAD DE UN PRODUCTO
//
// Este componente es independiente de RankingProductos.
// Puede abrirse desde cualquier parte del sistema.
//
// ============================================================

import { useEffect, useMemo, useState } from "react";

import {
  obtenerProductosParaTrazabilidad,
  obtenerTrazabilidadProducto,
} from "../../services/trazabilidadProductoService.js";

import "./TrazabilidadProducto.css";

// ============================================================
// FORMATEADORES
// ============================================================

function formatearNumero(valor, decimales = 2) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return "0";
  }

  return numero.toLocaleString("es-CO", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

function formatearMoneda(valor) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return "$0";
  }

  return numero.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function formatearFecha(valor) {
  if (!valor) {
    return "—";
  }

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return "—";
  }

  return fecha.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// ============================================================
// COMPONENTE
// ============================================================

export default function TrazabilidadProducto({
  abierto,
  onCerrar,
  codigoProductoInicial = "",
  anio,
  mes,
  bodegaId = "",
}) {
  // ==========================================================
  // BÚSQUEDA
  // ==========================================================

  const [textoBusqueda, setTextoBusqueda] = useState(
    String(codigoProductoInicial ?? ""),
  );

  const [productoSeleccionado, setProductoSeleccionado] = useState(null);

  const [productos, setProductos] = useState([]);

  const [cargandoProductos, setCargandoProductos] = useState(false);

  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);

  // ==========================================================
  // DATOS
  // ==========================================================

  const [datos, setDatos] = useState(null);

  const [cargando, setCargando] = useState(false);

  const [error, setError] = useState("");

  // ==========================================================
  // PAGINACIÓN
  // ==========================================================

  const [pagina, setPagina] = useState(1);

  const limite = 20;

  // ==========================================================
  // ACTUALIZAR CÓDIGO AL ABRIR
  // ==========================================================

  useEffect(() => {
    if (!abierto) {
      return;
    }

    const codigoInicial = String(codigoProductoInicial ?? "").trim();

    setTextoBusqueda(codigoInicial);
    setProductoSeleccionado(null);
    setMostrarSugerencias(false);

    setPagina(1);
    setError("");
  }, [abierto, codigoProductoInicial]);

  // ==========================================================
  // CARGAR TRAZABILIDAD
  // ==========================================================

  async function cargarTrazabilidad(
    codigo = productoSeleccionado?.codigo,
    paginaSolicitada = pagina,
  ) {
    const codigoLimpio = String(codigo ?? "").trim();

    if (!codigoLimpio) {
      setError("Selecciona un producto de la lista de resultados.");
      setDatos(null);
      return;
    }

    try {
      setCargando(true);
      setError("");

      const resultado = await obtenerTrazabilidadProducto({
        codigoProducto: codigoLimpio,
        anio,
        mes,
        bodegaId,
        pagina: paginaSolicitada,
        limite,
      });

      setDatos(resultado);
    } catch (err) {
      console.error("ERROR CARGANDO TRAZABILIDAD:", err);

      setDatos(null);

      setError(err.message || "No fue posible cargar la trazabilidad.");
    } finally {
      setCargando(false);
    }
  }

  // ==========================================================
  // CARGAR CATÁLOGO DE PRODUCTOS AL ABRIR
  // ==========================================================

  useEffect(() => {
    if (!abierto) {
      return;
    }

    let cancelado = false;

    async function cargarProductos() {
      try {
        setCargandoProductos(true);

        const resultado = await obtenerProductosParaTrazabilidad();

        if (!cancelado) {
          setProductos(resultado);
        }
      } catch (err) {
        console.error("ERROR CARGANDO PRODUCTOS:", err);

        if (!cancelado) {
          setProductos([]);
          setError(
            err.message || "No fue posible cargar el catálogo de productos.",
          );
        }
      } finally {
        if (!cancelado) {
          setCargandoProductos(false);
        }
      }
    }

    cargarProductos();

    return () => {
      cancelado = true;
    };
  }, [abierto]);

  // ==========================================================
  // SELECCIONAR PRODUCTO INICIAL
  // ==========================================================

  useEffect(() => {
    if (!abierto || !codigoProductoInicial || productos.length === 0) {
      return;
    }

    const codigoInicial = String(codigoProductoInicial).trim();

    const encontrado = productos.find(
      (producto) => String(producto.codigo).trim() === codigoInicial,
    );

    if (!encontrado) {
      return;
    }

    setProductoSeleccionado(encontrado);
    setTextoBusqueda(encontrado.codigo);
    setPagina(1);
    cargarTrazabilidad(encontrado.codigo, 1);

    // Solo se ejecuta cuando el catálogo ya está disponible.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, codigoProductoInicial, productos, anio, mes, bodegaId]);

  // ==========================================================
  // SUGERENCIAS
  // ==========================================================

  const sugerencias = useMemo(() => {
    const termino = String(textoBusqueda ?? "")
      .trim()
      .toLowerCase();

    if (!termino) {
      return [];
    }

    return productos
      .filter((producto) => {
        const codigo = String(producto.codigo ?? "").toLowerCase();
        const nombre = String(producto.nombre ?? "").toLowerCase();

        return codigo.includes(termino) || nombre.includes(termino);
      })
      .sort((a, b) => {
        const terminoA = String(a.codigo ?? "").toLowerCase();
        const terminoB = String(b.codigo ?? "").toLowerCase();

        const codigoA = terminoA.startsWith(termino) ? 0 : 1;
        const codigoB = terminoB.startsWith(termino) ? 0 : 1;

        if (codigoA !== codigoB) {
          return codigoA - codigoB;
        }

        return String(a.nombre ?? "").localeCompare(
          String(b.nombre ?? ""),
          "es",
        );
      })
      .slice(0, 10);
  }, [productos, textoBusqueda]);

  // ==========================================================
  // SELECCIONAR SUGERENCIA
  // ==========================================================

  async function manejarSeleccionProducto(producto) {
    setProductoSeleccionado(producto);
    setTextoBusqueda(String(producto.codigo ?? ""));
    setMostrarSugerencias(false);
    setPagina(1);
    setError("");

    await cargarTrazabilidad(producto.codigo, 1);
  }

  // ==========================================================
  // EVOLUCIÓN
  // ==========================================================

  const evolucion = useMemo(() => {
    if (!Array.isArray(datos?.evolucion)) {
      return [];
    }

    return datos.evolucion;
  }, [datos]);

  const maxValorEvolucion = useMemo(() => {
    if (evolucion.length === 0) {
      return 0;
    }

    return Math.max(
      ...evolucion.map((item) =>
        Math.max(Number(item.valorErp) || 0, Number(item.valorValorizado) || 0),
      ),
      1,
    );
  }, [evolucion]);

  // ==========================================================
  // DATOS DE BODEGAS
  // ==========================================================

  const bodegas = useMemo(() => {
    if (!Array.isArray(datos?.bodegas)) {
      return [];
    }

    return datos.bodegas;
  }, [datos]);

  // ==========================================================
  // MOVIMIENTOS
  // ==========================================================

  const movimientos = datos?.movimientos?.items ?? [];

  const paginacion = datos?.movimientos?.paginacion ?? null;

  const totalPaginas = Number(paginacion?.totalPaginas ?? 1);

  const paginaActual = Number(paginacion?.pagina ?? pagina);

  // ==========================================================
  // CAMBIAR PÁGINA
  // ==========================================================

  async function manejarPagina(nuevaPagina) {
    if (cargando || nuevaPagina < 1 || nuevaPagina > totalPaginas) {
      return;
    }

    setPagina(nuevaPagina);

    await cargarTrazabilidad(productoSeleccionado?.codigo, nuevaPagina);
  }

  // ==========================================================
  // BUSCAR
  // ==========================================================

  async function manejarBusqueda(evento) {
    evento.preventDefault();

    if (!productoSeleccionado) {
      setError("Selecciona un producto de la lista de resultados.");
      setDatos(null);
      setMostrarSugerencias(sugerencias.length > 0);
      return;
    }

    setPagina(1);

    await cargarTrazabilidad(productoSeleccionado.codigo, 1);
  }

  // ==========================================================
  // CERRAR CON ESCAPE
  // ==========================================================

  useEffect(() => {
    if (!abierto) {
      return undefined;
    }

    function manejarTecla(evento) {
      if (evento.key === "Escape") {
        onCerrar?.();
      }
    }

    window.addEventListener("keydown", manejarTecla);

    return () => {
      window.removeEventListener("keydown", manejarTecla);
    };
  }, [abierto, onCerrar]);

  // ==========================================================
  // NO RENDERIZAR
  // ==========================================================

  if (!abierto) {
    return null;
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div
      className="trazabilidad-producto"
      role="dialog"
      aria-modal="true"
      aria-label="Trazabilidad de producto"
    >
      <button
        type="button"
        className="trazabilidad-producto__overlay"
        onClick={onCerrar}
        aria-label="Cerrar trazabilidad"
      />

      <section className="trazabilidad-producto__panel">
        {/* ==================================================
            CABECERA
        ================================================== */}

        <header className="trazabilidad-producto__header">
          <div>
            <span className="trazabilidad-producto__eyebrow">
              CONTROL Y ANÁLISIS
            </span>

            <h2 className="trazabilidad-producto__title">
              Trazabilidad de producto
            </h2>

            <p className="trazabilidad-producto__subtitle">
              Evolución, existencias y movimientos aprobados del producto
              seleccionado.
            </p>
          </div>

          <button
            type="button"
            className="trazabilidad-producto__close"
            onClick={onCerrar}
            aria-label="Cerrar"
          >
            ×
          </button>
        </header>

        {/* ==================================================
            BÚSQUEDA
        ================================================== */}

        <form
          className="trazabilidad-producto__search"
          onSubmit={manejarBusqueda}
        >
          <div className="trazabilidad-producto__search-field">
            <label htmlFor="trazabilidad-codigo">Buscar producto</label>

            <input
              id="trazabilidad-codigo"
              type="text"
              value={textoBusqueda}
              onChange={(evento) => {
                setTextoBusqueda(evento.target.value);
                setProductoSeleccionado(null);
                setDatos(null);
                setError("");
                setMostrarSugerencias(true);
              }}
              onFocus={() => {
                if (sugerencias.length > 0) {
                  setMostrarSugerencias(true);
                }
              }}
              onBlur={() => {
                window.setTimeout(() => setMostrarSugerencias(false), 150);
              }}
              placeholder="Busca por código o nombre del producto"
              autoComplete="off"
              disabled={cargandoProductos}
            />

            {mostrarSugerencias && textoBusqueda.trim() && (
              <div className="trazabilidad-producto__suggestions">
                {sugerencias.length > 0 ? (
                  sugerencias.map((producto) => (
                    <button
                      key={String(producto.id ?? producto.codigo)}
                      type="button"
                      className="trazabilidad-producto__suggestion"
                      onMouseDown={(evento) => evento.preventDefault()}
                      onClick={() => manejarSeleccionProducto(producto)}
                    >
                      <span className="trazabilidad-producto__suggestion-code">
                        {producto.codigo}
                      </span>

                      <span className="trazabilidad-producto__suggestion-name">
                        {producto.nombre}
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="trazabilidad-producto__suggestions-empty">
                    No se encontraron productos.
                  </div>
                )}
              </div>
            )}

            {productoSeleccionado && (
              <div className="trazabilidad-producto__selected">
                Producto seleccionado:{" "}
                <strong>{productoSeleccionado.codigo}</strong> —{" "}
                {productoSeleccionado.nombre}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="trazabilidad-producto__search-button"
            disabled={cargando}
          >
            {cargando ? "Consultando..." : "Consultar"}
          </button>
        </form>

        {/* ==================================================
            ERROR
        ================================================== */}

        {error && <div className="trazabilidad-producto__error">{error}</div>}

        {/* ==================================================
            CARGANDO
        ================================================== */}

        {cargando && !datos && (
          <div className="trazabilidad-producto__loading">
            <div className="trazabilidad-producto__spinner" />

            <span>Consultando trazabilidad...</span>
          </div>
        )}

        {/* ==================================================
            DATOS
        ================================================== */}

        {datos && !cargando && (
          <div className="trazabilidad-producto__content">
            {/* ==============================================
                IDENTIFICACIÓN
            ============================================== */}

            <section className="trazabilidad-producto__product">
              <div>
                <span>CÓDIGO</span>

                <strong>{datos.producto?.codigo ?? "—"}</strong>
              </div>

              <div className="trazabilidad-producto__product-name">
                <span>PRODUCTO</span>

                <strong>{datos.producto?.nombre ?? "—"}</strong>
              </div>

              <div>
                <span>PERÍODO</span>

                <strong>{datos.periodo?.etiqueta ?? "—"}</strong>
              </div>

              <div>
                <span>BODEGA</span>

                <strong>
                  {datos.filtros?.bodegaId
                    ? (bodegas[0]?.bodegaValorizado?.nombre ?? "Seleccionada")
                    : "Todas"}
                </strong>
              </div>
            </section>

            {/* ==============================================
                RESUMEN
            ============================================== */}

            <section className="trazabilidad-producto__summary">
              <article className="trazabilidad-producto__kpi">
                <span>STOCK ERP</span>

                <strong>{formatearNumero(datos.resumen?.cantidadErp)}</strong>
              </article>

              <article className="trazabilidad-producto__kpi">
                <span>STOCK VALORIZADO</span>

                <strong>
                  {formatearNumero(datos.resumen?.cantidadValorizado)}
                </strong>
              </article>

              <article className="trazabilidad-producto__kpi">
                <span>DIFERENCIA</span>

                <strong
                  className={
                    Number(datos.resumen?.diferencia) === 0
                      ? "trazabilidad-producto__value--ok"
                      : "trazabilidad-producto__value--difference"
                  }
                >
                  {formatearNumero(datos.resumen?.diferencia)}
                </strong>
              </article>

              <article className="trazabilidad-producto__kpi">
                <span>VALOR ERP</span>

                <strong>{formatearMoneda(datos.resumen?.valorErp)}</strong>
              </article>

              <article className="trazabilidad-producto__kpi">
                <span>VALOR VALORIZADO</span>

                <strong>
                  {formatearMoneda(datos.resumen?.valorValorizado)}
                </strong>
              </article>

              <article className="trazabilidad-producto__kpi">
                <span>DIFERENCIA VALOR</span>

                <strong
                  className={
                    Number(datos.resumen?.diferencia) === 0
                      ? "trazabilidad-producto__value--ok"
                      : "trazabilidad-producto__value--difference"
                  }
                >
                  {formatearMoneda(datos.resumen?.diferencia)}
                </strong>
              </article>
            </section>

            {/* ==============================================
                MOVIMIENTO DEL PERÍODO
            ============================================== */}

            <section className="trazabilidad-producto__flow">
              <div>
                <span>ENTRADAS</span>

                <strong>{formatearNumero(datos.resumen?.entradas)}</strong>
              </div>

              <div>
                <span>SALIDAS</span>

                <strong>{formatearNumero(datos.resumen?.salidas)}</strong>
              </div>

              <div>
                <span>NETO</span>

                <strong>{formatearNumero(datos.resumen?.neto)}</strong>
              </div>

              <div>
                <span>MOVIMIENTOS APROBADOS</span>

                <strong>
                  {formatearNumero(datos.resumen?.movimientosAprobados, 0)}
                </strong>
              </div>

              <div>
                <span>BODEGAS</span>

                <strong>{formatearNumero(datos.resumen?.bodegas, 0)}</strong>
              </div>
            </section>

            {/* ==============================================
                EVOLUCIÓN
            ============================================== */}

            <section className="trazabilidad-producto__section">
              <div className="trazabilidad-producto__section-header">
                <div>
                  <span className="trazabilidad-producto__section-eyebrow">
                    HISTÓRICO
                  </span>

                  <h3>Evolución mensual</h3>
                </div>
              </div>

              {evolucion.length === 0 ? (
                <div className="trazabilidad-producto__empty">
                  No hay evolución disponible para este producto.
                </div>
              ) : (
                <div className="trazabilidad-producto__evolution">
                  {evolucion.map((item) => {
                    const valorErp = Number(item.valorErp) || 0;

                    const valorValorizado = Number(item.valorValorizado) || 0;

                    const anchoErp = (valorErp / maxValorEvolucion) * 100;

                    const anchoValorizado =
                      (valorValorizado / maxValorEvolucion) * 100;

                    return (
                      <article
                        key={item.periodo}
                        className="trazabilidad-producto__evolution-row"
                      >
                        <div className="trazabilidad-producto__evolution-label">
                          <strong>{item.etiqueta ?? item.periodo}</strong>

                          <span>Dif. {formatearMoneda(item.diferencia)}</span>
                        </div>

                        <div className="trazabilidad-producto__bar-group">
                          <div className="trazabilidad-producto__bar-line">
                            <span>ERP</span>

                            <div className="trazabilidad-producto__bar">
                              <div
                                className="trazabilidad-producto__bar-fill trazabilidad-producto__bar-fill--erp"
                                style={{
                                  width: `${anchoErp}%`,
                                }}
                              />
                            </div>

                            <strong>{formatearMoneda(valorErp)}</strong>
                          </div>

                          <div className="trazabilidad-producto__bar-line">
                            <span>Valorizado</span>

                            <div className="trazabilidad-producto__bar">
                              <div
                                className="trazabilidad-producto__bar-fill trazabilidad-producto__bar-fill--valorizado"
                                style={{
                                  width: `${anchoValorizado}%`,
                                }}
                              />
                            </div>

                            <strong>{formatearMoneda(valorValorizado)}</strong>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ==============================================
                BODEGAS
            ============================================== */}

            <section className="trazabilidad-producto__section">
              <div className="trazabilidad-producto__section-header">
                <div>
                  <span className="trazabilidad-producto__section-eyebrow">
                    DISTRIBUCIÓN
                  </span>

                  <h3>Existencia por bodega</h3>
                </div>

                <span>
                  {bodegas.length} bodega
                  {bodegas.length === 1 ? "" : "s"}
                </span>
              </div>

              {bodegas.length === 0 ? (
                <div className="trazabilidad-producto__empty">
                  No hay información por bodega.
                </div>
              ) : (
                <div className="trazabilidad-producto__table-wrapper">
                  <table className="trazabilidad-producto__table">
                    <thead>
                      <tr>
                        <th>Bodega</th>
                        <th className="numeric">ERP</th>
                        <th className="numeric">Valorizado</th>
                        <th className="numeric">Diferencia</th>
                        <th className="numeric">Valor ERP</th>
                        <th>Último movimiento</th>
                      </tr>
                    </thead>

                    <tbody>
                      {bodegas.map((item) => (
                        <tr
                          key={item.bodegaValorizado?.id ?? item.bodegaErp?.id}
                        >
                          <td>
                            <strong>
                              {item.bodegaValorizado?.nombre ?? "—"}
                            </strong>

                            <small>ERP: {item.bodegaErp?.nombre ?? "—"}</small>
                          </td>

                          <td className="numeric">
                            {formatearNumero(item.cantidadErp)}
                          </td>

                          <td className="numeric">
                            {formatearNumero(item.cantidadValorizado)}
                          </td>

                          <td
                            className={`numeric ${
                              Number(item.diferencia) === 0
                                ? "trazabilidad-producto__difference--ok"
                                : "trazabilidad-producto__difference"
                            }`}
                          >
                            {formatearNumero(item.diferencia)}
                          </td>

                          <td className="numeric">
                            {formatearMoneda(item.valorErp)}
                          </td>

                          <td>
                            <strong>
                              {formatearFecha(item.ultimoMovimientoErp?.fecha)}
                            </strong>

                            <small>
                              {item.ultimoMovimientoErp?.documento ?? "—"}
                            </small>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* ==============================================
                MOVIMIENTOS
            ============================================== */}

            <section className="trazabilidad-producto__section">
              <div className="trazabilidad-producto__section-header">
                <div>
                  <span className="trazabilidad-producto__section-eyebrow">
                    ERP
                  </span>

                  <h3>Movimientos aprobados</h3>
                </div>

                {paginacion && (
                  <span>{formatearNumero(paginacion.total, 0)} registros</span>
                )}
              </div>

              {movimientos.length === 0 ? (
                <div className="trazabilidad-producto__empty">
                  No hay movimientos aprobados para mostrar.
                </div>
              ) : (
                <>
                  <div className="trazabilidad-producto__table-wrapper">
                    <table className="trazabilidad-producto__table">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Bodega</th>
                          <th>Documento</th>
                          <th>Socio / referencia</th>
                          <th className="numeric">Entrada</th>
                          <th className="numeric">Salida</th>
                          <th className="numeric">Acumulado</th>
                        </tr>
                      </thead>

                      <tbody>
                        {movimientos.map((movimiento) => (
                          <tr key={movimiento.id}>
                            <td>{formatearFecha(movimiento.fecha)}</td>

                            <td>{movimiento.bodega?.nombre ?? "—"}</td>

                            <td>
                              <strong>{movimiento.documento ?? "—"}</strong>

                              <small>
                                {movimiento.numeroDocumentoReferencia ??
                                  "Sin referencia"}
                              </small>
                            </td>

                            <td>
                              <strong>{movimiento.socioNegocio ?? "—"}</strong>

                              <small>{movimiento.observacion ?? ""}</small>
                            </td>

                            <td className="numeric">
                              {formatearNumero(movimiento.entrada)}
                            </td>

                            <td className="numeric">
                              {formatearNumero(movimiento.salida)}
                            </td>

                            <td className="numeric">
                              {formatearNumero(movimiento.cantidadAcumulada)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* ========================================
                      PAGINACIÓN
                  ======================================== */}

                  {totalPaginas > 1 && (
                    <div className="trazabilidad-producto__pagination">
                      <button
                        type="button"
                        onClick={() => manejarPagina(paginaActual - 1)}
                        disabled={cargando || paginaActual <= 1}
                      >
                        Anterior
                      </button>

                      <span>
                        Página <strong>{paginaActual}</strong> de{" "}
                        <strong>{totalPaginas}</strong>
                      </span>

                      <button
                        type="button"
                        onClick={() => manejarPagina(paginaActual + 1)}
                        disabled={cargando || paginaActual >= totalPaginas}
                      >
                        Siguiente
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* ==============================================
                REGLAS
            ============================================== */}

            {Array.isArray(datos.reglas) && datos.reglas.length > 0 && (
              <section className="trazabilidad-producto__rules">
                <strong>Criterio del análisis</strong>

                {datos.reglas.map((regla, indice) => (
                  <span key={indice}>{regla}</span>
                ))}
              </section>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
