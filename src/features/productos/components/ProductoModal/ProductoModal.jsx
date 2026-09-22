import { useEffect, useState } from "react";
import "./ProductoModal.css";
import { UNIDADES_MEDIDA } from "../../../../constants/unidadesMedidas";
import { CATEGORIAS_PRODUCTO } from "../../../../constants/categoriasProducto";

function ProductoModal({
  abierto,
  cerrar,
  guardarProducto,
  editarProducto,
  producto,
}) {
  const [formulario, setFormulario] = useState({
    codigo: "",
    nombre: "",
    familia: "",
    unidad: "",
  });

  useEffect(() => {
    if (producto) {
      setFormulario({
        codigo: producto.codigo,
        nombre: producto.nombre,
        familia: producto.familia || "",
        unidad: producto.unidad,
      });
    } else {
      setFormulario({
        codigo: "",
        nombre: "",
        familia: "",
        unidad: "",
      });
    }
  }, [producto, abierto]);

  if (!abierto) return null;

  function handleChange(e) {
    const { name, value } = e.target;

    setFormulario((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleGuardar() {
    if (
      formulario.codigo.trim() === "" ||
      formulario.nombre.trim() === "" ||
      formulario.familia === "" ||
      formulario.unidad === ""
    ) {
      alert("Complete todos los campos.");
      return;
    }

    const datos = {
      codigo: formulario.codigo.trim(),
      nombre: formulario.nombre.trim(),
      familia: formulario.familia,
      unidad: formulario.unidad,
    };

    let resultado;

    if (producto) {
      resultado = await editarProducto(producto.id, datos);
    } else {
      resultado = await guardarProducto({
        ...datos,
        cantidad: 0,
        valorUnitario: 0,
        observacion: "",
        activo: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    if (!resultado.ok) {
      alert(resultado.mensaje);
      return;
    }

    setFormulario({
      codigo: "",
      nombre: "",
      familia: "",
      unidad: "",
    });

    cerrar();
  }

  return (
    <div className="modal-overlay" onClick={cerrar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{producto ? "Editar producto" : "Nuevo producto"}</h2>

            <p>
              {producto
                ? "Modifique la información del producto."
                : "Complete la información del producto."}
            </p>
          </div>

          <button className="cerrar-modal" onClick={cerrar}>
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="campo">
            <label>Código</label>

            <input
              type="text"
              name="codigo"
              value={formulario.codigo}
              onChange={handleChange}
            />
          </div>

          <div className="campo">
            <label>Nombre</label>

            <input
              type="text"
              name="nombre"
              value={formulario.nombre}
              onChange={handleChange}
            />
          </div>

          <div className="campo">
            <label>Categoría de producto</label>

            <select
              name="familia"
              value={formulario.familia}
              onChange={handleChange}
            >
              <option value="">Seleccione...</option>

              {CATEGORIAS_PRODUCTO.map((categoria) => (
                <option key={categoria} value={categoria}>
                  {categoria}
                </option>
              ))}
            </select>
          </div>

          <div className="campo">
            <label>Unidad de medida</label>

            <select
              name="unidad"
              value={formulario.unidad}
              onChange={handleChange}
            >
              <option value="">Seleccione...</option>

              {UNIDADES_MEDIDA.map((unidad) => (
                <option key={unidad} value={unidad}>
                  {unidad}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="modal-footer">
          <button className="cancelar" onClick={cerrar}>
            Cancelar
          </button>

          <button className="guardar" onClick={handleGuardar}>
            {producto ? "Actualizar" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProductoModal;