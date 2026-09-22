import { useState } from "react";
import FirmaDigital from "../FirmaDigital/FirmaDigital";

const TIPOS_FIRMA = [
  {
    key: "realizaInventario",
    label: "Firma de Realiza Inventario",
    nombre: "Realiza Inventario",
  },
  {
    key: "acompanante",
    label: "Firma del Acompañante",
    nombre: "Acompañante",
  },
  {
    key: "administrador",
    label: "Firma del Administrador",
    nombre: "Administrador",
  },
  {
    key: "almacen",
    label: "Firma del Almacén",
    nombre: "Almacén",
  },
  {
    key: "empacadora",
    label: "Firma de la Empacadora",
    nombre: "Empacadora",
  },
  {
    key: "barcadilla",
    label: "Firma de la Barcadilla",
    nombre: "Barcadilla",
  },
];

const estadoInicial = {
  realizaInventario: false,
  acompanante: false,
  administrador: false,
  almacen: false,
  empacadora: false,
  barcadilla: false,
};

const firmasIniciales = {
  realizaInventario: null,
  acompanante: null,
  administrador: null,
  almacen: null,
  empacadora: null,
  barcadilla: null,
};

const omitidasIniciales = {
  realizaInventario: false,
  acompanante: false,
  administrador: false,
  almacen: false,
  empacadora: false,
  barcadilla: false,
};

const ocultasIniciales = {
  realizaInventario: false,
  acompanante: false,
  administrador: false,
  almacen: false,
  empacadora: false,
  barcadilla: false,
};

const FirmasMultiples = ({
  onFirmasListas,
}) => {
  const [firmas, setFirmas] = useState(
    firmasIniciales
  );

  const [estadoFirmas, setEstadoFirmas] =
    useState(estadoInicial);

  const [firmasOmitidas, setFirmasOmitidas] =
    useState(omitidasIniciales);

  const [firmasOcultas, setFirmasOcultas] =
    useState(ocultasIniciales);

  /*
  =========================================
  VERIFICAR FIRMAS COMPLETAS
  =========================================
  */

  const verificarFirmasCompletas = (
    nuevoEstado,
    nuevasOmitidas,
    nuevasFirmas
  ) => {
    const todasCompletas =
      Object.keys(nuevoEstado).every(
        (key) =>
          nuevoEstado[key] ||
          nuevasOmitidas[key]
      );

    if (
      todasCompletas &&
      onFirmasListas
    ) {
      onFirmasListas(nuevasFirmas);
    }
  };

  /*
  =========================================
  GUARDAR FIRMA
  =========================================

  Guarda el DATA URL y automáticamente
  contrae esa firma.
  */

  const handleFirmaSave = (
    tipo,
    dataURL
  ) => {
    const nuevasFirmas = {
      ...firmas,
      [tipo]: dataURL,
    };

    const nuevoEstado = {
      ...estadoFirmas,
      [tipo]: true,
    };

    const nuevasOmitidas = {
      ...firmasOmitidas,
      [tipo]: false,
    };

    const nuevasOcultas = {
      ...firmasOcultas,
      [tipo]: true,
    };

    setFirmas(nuevasFirmas);
    setEstadoFirmas(nuevoEstado);
    setFirmasOmitidas(nuevasOmitidas);
    setFirmasOcultas(nuevasOcultas);

    verificarFirmasCompletas(
      nuevoEstado,
      nuevasOmitidas,
      nuevasFirmas
    );
  };

  /*
  =========================================
  OMITIR FIRMA
  =========================================

  También contrae automáticamente.
  */

  const handleFirmaOmitir = (
    tipo
  ) => {
    const nuevasFirmas = {
      ...firmas,

      /*
      Una firma omitida no tiene firma.
      */
      [tipo]: null,
    };

    const nuevoEstado = {
      ...estadoFirmas,
      [tipo]: false,
    };

    const nuevasOmitidas = {
      ...firmasOmitidas,
      [tipo]: true,
    };

    const nuevasOcultas = {
      ...firmasOcultas,
      [tipo]: true,
    };

    setFirmas(nuevasFirmas);
    setEstadoFirmas(nuevoEstado);
    setFirmasOmitidas(nuevasOmitidas);
    setFirmasOcultas(nuevasOcultas);

    verificarFirmasCompletas(
      nuevoEstado,
      nuevasOmitidas,
      nuevasFirmas
    );
  };

  /*
  =========================================
  LIMPIAR FIRMA
  =========================================

  Limpiar sí elimina la firma guardada.
  */

  const handleFirmaClear = (
    tipo
  ) => {
    const nuevasFirmas = {
      ...firmas,
      [tipo]: null,
    };

    const nuevoEstado = {
      ...estadoFirmas,
      [tipo]: false,
    };

    const nuevasOmitidas = {
      ...firmasOmitidas,
      [tipo]: false,
    };

    const nuevasOcultas = {
      ...firmasOcultas,
      [tipo]: false,
    };

    setFirmas(nuevasFirmas);
    setEstadoFirmas(nuevoEstado);
    setFirmasOmitidas(nuevasOmitidas);
    setFirmasOcultas(nuevasOcultas);
  };

  /*
  =========================================
  MOSTRAR / OCULTAR UNA FIRMA
  =========================================
  */

  const alternarFirma = (
    tipo
  ) => {
    setFirmasOcultas(
      (actuales) => ({
        ...actuales,
        [tipo]: !actuales[tipo],
      })
    );
  };

  /*
  =========================================
  OCULTAR / MOSTRAR TODAS
  =========================================

  MUY IMPORTANTE:

  Esta función SOLO modifica
  firmasOcultas.

  NO modifica:
  - firmas
  - estadoFirmas
  - firmasOmitidas

  Por eso las firmas no se borran.
  */

  const alternarTodasLasFirmas = () => {
    const todasOcultas =
      TIPOS_FIRMA.every(
        (firma) =>
          firmasOcultas[firma.key]
      );

    const nuevoEstado = {};

    TIPOS_FIRMA.forEach(
      (firma) => {
        nuevoEstado[firma.key] =
          !todasOcultas;
      }
    );

    setFirmasOcultas(
      nuevoEstado
    );
  };

  /*
  =========================================
  ¿TODAS ESTÁN OCULTAS?
  =========================================
  */

  const todasLasFirmasOcultas =
    TIPOS_FIRMA.every(
      (firma) =>
        firmasOcultas[firma.key]
    );

  /*
  =========================================
  RENDER FIRMA
  =========================================
  */

  const renderFirma = (
    tipo,
    label
  ) => {
    const estaFirmada =
      estadoFirmas[tipo];

    const estaOmitida =
      firmasOmitidas[tipo];

    const estaOculta =
      firmasOcultas[tipo];

    return (
      <div
        key={tipo}
        style={{
          border:
            "1px solid #dee2e6",
          borderRadius: "8px",
          padding: "15px",
          marginBottom: "15px",
          background: "white",
        }}
      >
        {/* =================================
            ENCABEZADO
        ================================= */}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent:
              "space-between",
            gap: "10px",
            marginBottom:
              estaOculta
                ? "0"
                : "10px",
          }}
        >
          <div>
            <strong
              style={{
                fontSize: "14px",
              }}
            >
              {label}
            </strong>

            <div
              style={{
                marginTop: "4px",
                fontSize: "12px",
                color:
                  estaFirmada
                    ? "#28a745"
                    : estaOmitida
                      ? "#856404"
                      : "#6c757d",
              }}
            >
              {estaFirmada
                ? "✓ Firma guardada"
                : estaOmitida
                  ? "⚠ Firma omitida"
                  : "Firma pendiente"}
            </div>
          </div>

          {/* ===============================
              BOTÓN INDIVIDUAL
          =============================== */}

          {(estaFirmada ||
            estaOmitida) && (
            <button
              type="button"
              onClick={() =>
                alternarFirma(tipo)
              }
              style={{
                padding:
                  "6px 14px",
                background:
                  "#6c757d",
                color: "white",
                border: "none",
                borderRadius:
                  "4px",
                cursor:
                  "pointer",
                fontSize:
                  "12px",
              }}
            >
              {estaOculta
                ? "Volver a mostrar"
                : "Ocultar"}
            </button>
          )}
        </div>

        {/* =================================
            FIRMA DIGITAL

            NUNCA se desmonta.

            Solo se oculta visualmente.
        ================================= */}

        <div
          style={{
            display:
              estaOculta
                ? "none"
                : "block",
          }}
        >
          <FirmaDigital
            label={label}

            /*
            ESTA ES LA PARTE QUE FALTABA
            */

            firmaGuardada={
              firmas[tipo]
            }

            onSave={(data) =>
              handleFirmaSave(
                tipo,
                data
              )
            }

            onClear={() =>
              handleFirmaClear(
                tipo
              )
            }

            onOmit={() =>
              handleFirmaOmitir(
                tipo
              )
            }
          />
        </div>
      </div>
    );
  };

  /*
  =========================================
  RENDER
  =========================================
  */

  return (
    <div
      style={{
        background:
          "#f8f9fa",
        borderRadius:
          "8px",
        padding:
          "20px",
        margin:
          "20px 0",
        border:
          "1px solid #dee2e6",
      }}
    >
      {/* =================================
          CABECERA
      ================================= */}

      <div
        style={{
          display:
            "flex",
          justifyContent:
            "space-between",
          alignItems:
            "center",
          gap: "15px",
          marginBottom:
            "20px",
          flexWrap:
            "wrap",
        }}
      >
        <div>
          <h3
            style={{
              margin:
                "0 0 5px 0",
              fontSize:
                "18px",
            }}
          >
            Firmas Digitales
          </h3>

          <p
            style={{
              margin: 0,
              color:
                "#666",
              fontSize:
                "14px",
            }}
          >
            Complete las firmas
            requeridas o utilice
            "Omitir" cuando
            corresponda.
          </p>
        </div>

        {/* =================================
            BOTÓN GENERAL
        ================================= */}

        
      </div>

      {/* =================================
          FIRMAS
      ================================= */}

      {TIPOS_FIRMA.map(
        (firma) =>
          renderFirma(
            firma.key,
            firma.label
          )
      )}

      {/* =================================
          ESTADO DE FIRMAS
      ================================= */}

      <div
        style={{
          marginTop:
            "20px",
          padding:
            "15px",
          background:
            "white",
          borderRadius:
            "4px",
          border:
            "1px solid #e0e0e0",
        }}
      >
        <h4
          style={{
            margin:
              "0 0 10px 0",
            fontSize:
              "14px",
          }}
        >
          Estado de Firmas:
        </h4>

        <ul
          style={{
            listStyle:
              "none",
            padding:
              0,
            margin:
              0,
          }}
        >
          {TIPOS_FIRMA.map(
            (firma) => {
              const firmado =
                estadoFirmas[
                  firma.key
                ];

              const omitido =
                firmasOmitidas[
                  firma.key
                ];

              return (
                <li
                  key={
                    firma.key
                  }
                  style={{
                    fontSize:
                      "13px",
                    padding:
                      "4px 0",
                    color:
                      firmado
                        ? "#28a745"
                        : omitido
                          ? "#856404"
                          : "#dc3545",
                  }}
                >
                  {firma.nombre}:{" "}
                  {firmado
                    ? "✅ Firmado"
                    : omitido
                      ? "⚠️ Omitido"
                      : "❌ Pendiente"}
                </li>
              );
            }
          )}
        </ul>
      </div>
    </div>
  );
};

export default FirmasMultiples;