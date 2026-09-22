import { useEffect, useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";

const FirmaDigital = ({
  onSave,
  onClear,
  onOmit,
  label = "Firma",
  width = 500,
  height = 200,
  firmaGuardada = null,
}) => {
  const sigCanvas = useRef(null);
  const contenedorRef = useRef(null);

  const [anchoCanvas, setAnchoCanvas] = useState(width);
  const [guardada, setGuardada] = useState(false);

  const proporcion = height / width;

  /*
  =========================================
  AJUSTAR CANVAS AL TAMAÑO REAL
  =========================================
  */

  useEffect(() => {
    const actualizarTamano = () => {
      if (!contenedorRef.current) {
        return;
      }

      const ancho =
        contenedorRef.current.clientWidth;

      if (ancho > 0) {
        setAnchoCanvas(ancho);
      }
    };

    actualizarTamano();

    const observer = new ResizeObserver(
      actualizarTamano
    );

    observer.observe(
      contenedorRef.current
    );

    return () => {
      observer.disconnect();
    };
  }, []);

  const esCelular =
    typeof window !== "undefined" &&
    window.innerWidth <= 768;

  const altoCanvas = esCelular
    ? 260
    : Math.round(
        anchoCanvas * proporcion
      );

  /*
  =========================================
  CARGAR FIRMA GUARDADA
  =========================================

  IMPORTANTE:

  La firma viene desde el padre mediante
  firmaGuardada.

  No dependemos de "oculta" para cargarla.
  Así ocultar/mostrar no destruye la firma.
  */

  useEffect(() => {
    if (
      !firmaGuardada ||
      !sigCanvas.current
    ) {
      return;
    }

    const canvas = sigCanvas.current;

    /*
    Si el canvas ya tiene algo dibujado,
    no lo volvemos a cargar.
    */

    if (!canvas.isEmpty()) {
      setGuardada(true);
      return;
    }

    canvas.fromDataURL(firmaGuardada);

    setGuardada(true);
  }, [firmaGuardada]);

  /*
  =========================================
  LIMPIAR FIRMA
  =========================================
  */

  const handleClear = () => {
    if (!sigCanvas.current) {
      return;
    }

    sigCanvas.current.clear();

    setGuardada(false);

    if (onClear) {
      onClear();
    }
  };

  /*
  =========================================
  GUARDAR FIRMA
  =========================================
  */

  const handleSave = () => {
    if (!sigCanvas.current) {
      return;
    }

    if (sigCanvas.current.isEmpty()) {
      alert(
        "Por favor, firme antes de guardar"
      );

      return;
    }

    const dataURL =
      sigCanvas.current.toDataURL(
        "image/png"
      );

    setGuardada(true);

    if (onSave) {
      onSave(dataURL);
    }
  };

  /*
  =========================================
  OMITIR FIRMA
  =========================================
  */

  const handleOmit = () => {
    if (onOmit) {
      onOmit();
    }
  };

  /*
  =========================================
  RENDER
  =========================================
  */

  return (
    <div
      style={{
        border: "1px solid #ddd",
        borderRadius: "8px",
        padding: "15px",
        marginBottom: "15px",
        background: "white",
      }}
    >
      <h4
        style={{
          margin: "0 0 10px 0",
          fontSize: "14px",
        }}
      >
        {label}
      </h4>

      {firmaGuardada && (
        <div
          style={{
            marginBottom: "10px",
            padding: "8px",
            background: "#f8f9fa",
            borderRadius: "4px",
            fontSize: "12px",
            color: "#28a745",
          }}
        >
          ✅ Esta firma ya está guardada.
          Puede modificarla si lo necesita.
        </div>
      )}

      <div
        ref={contenedorRef}
        style={{
          width: "100%",
          border: "1px solid #eee",
          borderRadius: "4px",
          background: "white",
          overflow: "hidden",
          touchAction: "none",
        }}
      >
        <SignatureCanvas
          ref={sigCanvas}
          canvasProps={{
            width: anchoCanvas,
            height: altoCanvas,
            className: "sigCanvas",
            style: {
              display: "block",
              width: "100%",
              height: "auto",
              touchAction: "none",
              cursor: "crosshair",
            },
          }}
          backgroundColor="white"
          penColor="black"
          strokeWidth={3}
          clearOnResize={false}
        />
      </div>

      <div
        style={{
          marginTop: "10px",
          display: "flex",
          gap: "10px",
          justifyContent: "flex-end",
          flexWrap: "wrap",
        }}
      >
        {/* ================================
            GUARDAR
        ================================= */}

        <button
          type="button"
          onClick={handleSave}
          style={{
            padding: "6px 16px",
            background: "#28a745",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "12px",
          }}
        >
          {guardada
            ? "✓ Firma guardada"
            : "Guardar Firma"}
        </button>

        {/* ================================
            LIMPIAR
        ================================= */}

        <button
          type="button"
          onClick={handleClear}
          style={{
            padding: "6px 16px",
            background: "#dc3545",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "12px",
          }}
        >
          Limpiar
        </button>

        {/* ================================
            ÚNICO OMITIR
        ================================= */}

        <button
          type="button"
          onClick={handleOmit}
          style={{
            padding: "6px 16px",
            background: "#6c757d",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "12px",
          }}
        >
          Omitir
        </button>
      </div>
    </div>
  );
};

export default FirmaDigital;