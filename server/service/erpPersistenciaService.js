import prisma from "../config/prisma.js";
import { Prisma } from "@prisma/client";

// ============================================================
// ERROR CONTROLADO: IMPORTACIÓN ERP YA EXISTE
// ============================================================

export class ImportacionERPExistenteError extends Error {
  constructor({ id, organizacion, anio, mes, nombreArchivo, hashArchivo }) {
    super("Ya existe una importación ERP para este período.");

    this.name = "ImportacionERPExistenteError";
    this.statusCode = 409;

    this.detalle = {
      id,
      organizacion,
      anio,
      mes,
      nombreArchivo,
      hashArchivo,
      requiereReemplazo: true,
    };
  }
}

// ============================================================
// NORMALIZADORES
// ============================================================

function textoONull(valor) {
  if (valor === null || valor === undefined) {
    return null;
  }

  const texto = String(valor).trim();

  return texto === "" ? null : texto;
}

function textoObligatorio(valor, nombreCampo) {
  const texto = textoONull(valor);

  if (!texto) {
    throw new Error(`El campo ${nombreCampo} es obligatorio.`);
  }

  return texto;
}

function numeroDecimal(valor, nombreCampo = "cantidad") {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    throw new Error(
      `El campo ${nombreCampo} contiene un valor numérico inválido: ${valor}`,
    );
  }

  return numero;
}

function fechaValida(valor, nombreCampo) {
  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    throw new Error(
      `El campo ${nombreCampo} contiene una fecha inválida: ${valor}`,
    );
  }

  return fecha;
}

// ============================================================
// VALIDAR DATOS
// ============================================================

function validarDatos(datos) {
  if (!datos) {
    throw new Error("No se recibieron datos para guardar la importación ERP.");
  }

  const archivo = textoObligatorio(datos.archivo, "archivo");

  const organizacion = textoObligatorio(datos.organizacion, "organización");

  const anio = Number(datos.anio);
  const mes = Number(datos.mes);

  if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
    throw new Error(`El año ERP no es válido: ${datos.anio}`);
  }

  if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
    throw new Error(`El mes ERP no es válido: ${datos.mes}`);
  }

  if (!Array.isArray(datos.movimientos) || datos.movimientos.length === 0) {
    throw new Error("No existen movimientos para guardar.");
  }

  datos.movimientos.forEach((movimiento, indice) => {
    const posicion = indice + 1;

    if (!textoONull(movimiento.bodega)) {
      throw new Error(`Movimiento ${posicion}: falta la bodega.`);
    }

    if (!textoONull(movimiento.codigoProducto)) {
      throw new Error(`Movimiento ${posicion}: falta el código del producto.`);
    }

    if (!movimiento.fechaMovimiento) {
      throw new Error(`Movimiento ${posicion}: falta la fecha de movimiento.`);
    }

    fechaValida(
      movimiento.fechaMovimiento,
      `fechaMovimiento del movimiento ${posicion}`,
    );

    numeroDecimal(
      movimiento.cantidadInicial,
      `cantidadInicial del movimiento ${posicion}`,
    );

    numeroDecimal(
      movimiento.cantidadEntrada,
      `cantidadEntrada del movimiento ${posicion}`,
    );

    numeroDecimal(
      movimiento.cantidadSalida,
      `cantidadSalida del movimiento ${posicion}`,
    );

    numeroDecimal(
      movimiento.cantidadAcumulada,
      `cantidadAcumulada del movimiento ${posicion}`,
    );
  });

  return {
    archivo,
    hashArchivo: textoONull(datos.hashArchivo),
    organizacion,
    anio,
    mes,

    fechaInicio: datos.fechaInicio
      ? fechaValida(datos.fechaInicio, "fechaInicio")
      : null,

    fechaFin: datos.fechaFin ? fechaValida(datos.fechaFin, "fechaFin") : null,

    movimientos: datos.movimientos,
  };
}

// ============================================================
// PREPARAR PRODUCTOS
// ============================================================
//
// IMPORTANTE:
//
// NO hacemos 565 upserts uno detrás de otro.
//
// Primero consultamos todos los productos existentes.
// Después:
//
//   - existentes → update solamente si corresponde
//   - faltantes   → createMany
//
// ============================================================

async function prepararProductos(tx, movimientos) {
  const productosPorCodigo = new Map();

  for (const movimiento of movimientos) {
    const codigo = textoObligatorio(
      movimiento.codigoProducto,
      "código del producto",
    );

    if (!productosPorCodigo.has(codigo)) {
      productosPorCodigo.set(codigo, {
        codigo,

        nombre: textoONull(movimiento.nombreProducto) || codigo,

        unidadMedida: textoONull(movimiento.unidadMedida),
      });
    }
  }

  const codigos = [...productosPorCodigo.keys()];

  // ----------------------------------------------------------
  // BUSCAR TODOS LOS EXISTENTES
  // ----------------------------------------------------------

  const productosExistentes = await tx.producto.findMany({
    where: {
      codigo: {
        in: codigos,
      },
    },

    select: {
      id: true,
      codigo: true,
      nombre: true,
      unidadMedida: true,
    },
  });

  const existentesMap = new Map(
    productosExistentes.map((producto) => [producto.codigo, producto]),
  );

  // ----------------------------------------------------------
  // CREAR LOS QUE NO EXISTEN
  // ----------------------------------------------------------

  const productosNuevos = codigos
    .filter((codigo) => !existentesMap.has(codigo))
    .map((codigo) => {
      const producto = productosPorCodigo.get(codigo);

      return {
        codigo: producto.codigo,
        nombre: producto.nombre,
        unidadMedida: producto.unidadMedida,
        activo: true,
      };
    });

  if (productosNuevos.length > 0) {
    await tx.producto.createMany({
      data: productosNuevos,
    });
  }

  // ----------------------------------------------------------
  // ACTUALIZAR EXISTENTES EN BLOQUE
  // ----------------------------------------------------------
  //
  // Solo se comparan los productos que ya existían antes
  // de crear los faltantes. Los productos nuevos ya se crean
  // con la información recibida del Excel.
  //
  // Las actualizaciones se agrupan en lotes para evitar una
  // consulta UPDATE individual por cada producto modificado.
  //
  // ----------------------------------------------------------

  const productosPorActualizar = [];

  for (const productoActual of productosExistentes) {
    const productoFuente = productosPorCodigo.get(productoActual.codigo);

    if (!productoFuente) {
      continue;
    }

    const cambioNombre = productoActual.nombre !== productoFuente.nombre;

    const cambioUnidad =
      productoActual.unidadMedida !== productoFuente.unidadMedida;

    if (cambioNombre || cambioUnidad) {
      productosPorActualizar.push({
        codigo: productoActual.codigo,
        nombre: productoFuente.nombre,
        unidadMedida: productoFuente.unidadMedida,
        fechaActualizacion: new Date(),
      });
    }
  }

  const TAMANO_LOTE_ACTUALIZACION = 500;

  for (
    let inicio = 0;
    inicio < productosPorActualizar.length;
    inicio += TAMANO_LOTE_ACTUALIZACION
  ) {
    const lote = productosPorActualizar.slice(
      inicio,
      inicio + TAMANO_LOTE_ACTUALIZACION,
    );

    const valores = lote.map(
      (producto) => Prisma.sql`(
        ${producto.codigo},
        ${producto.nombre},
        ${producto.unidadMedida},
        ${producto.fechaActualizacion}
      )`,
    );

    await tx.$executeRaw(
      Prisma.sql`
        UPDATE "productos" AS p
        SET
          "nombre" = v."nombre",
          "unidad_medida" = v."unidad_medida",
          "activo" = TRUE,
          "fecha_actualizacion" = v."fecha_actualizacion"::timestamptz
        FROM (
          VALUES ${Prisma.join(valores)}
        ) AS v(
          "codigo",
          "nombre",
          "unidad_medida",
          "fecha_actualizacion"
        )
        WHERE p."codigo" = v."codigo"
      `,
    );
  }

  // ----------------------------------------------------------
  // CARGAR MAPA FINAL
  // ----------------------------------------------------------

  const productos = await tx.producto.findMany({
    where: {
      codigo: {
        in: codigos,
      },
    },

    select: {
      id: true,
      codigo: true,
    },
  });

  return new Map(productos.map((producto) => [producto.codigo, producto.id]));
}

// ============================================================
// PREPARAR BODEGAS
// ============================================================
//
// Misma estrategia:
//
// 1. Buscar todas.
// 2. Crear faltantes en bloque.
// 3. Cargar mapa final.
//
// ============================================================

async function prepararBodegas(tx, movimientos) {
  const nombresBodegas = [
    ...new Set(
      movimientos
        .map((movimiento) => textoONull(movimiento.bodega))
        .filter(Boolean),
    ),
  ];

  // ----------------------------------------------------------
  // BUSCAR EXISTENTES
  // ----------------------------------------------------------

  const bodegasExistentes = await tx.bodegaERP.findMany({
    where: {
      nombre: {
        in: nombresBodegas,
      },
    },

    select: {
      id: true,
      nombre: true,
    },
  });

  const existentesMap = new Map(
    bodegasExistentes.map((bodega) => [bodega.nombre, bodega]),
  );

  // ----------------------------------------------------------
  // CREAR FALTANTES
  // ----------------------------------------------------------

  const bodegasNuevas = nombresBodegas
    .filter((nombre) => !existentesMap.has(nombre))
    .map((nombre) => ({
      nombre,
      activo: true,
    }));

  if (bodegasNuevas.length > 0) {
    await tx.bodegaERP.createMany({
      data: bodegasNuevas,
    });
  }

  // ----------------------------------------------------------
  // CARGAR MAPA FINAL
  // ----------------------------------------------------------

  const bodegas = await tx.bodegaERP.findMany({
    where: {
      nombre: {
        in: nombresBodegas,
      },
    },

    select: {
      id: true,
      nombre: true,
    },
  });

  return new Map(bodegas.map((bodega) => [bodega.nombre, bodega.id]));
}

// ============================================================
// PREPARAR MOVIMIENTOS
// ============================================================

function prepararMovimientos({
  movimientos,
  importacionId,
  productosMap,
  bodegasMap,
}) {
  return movimientos.map((movimiento, indice) => {
    const codigoProducto = textoObligatorio(
      movimiento.codigoProducto,
      `código del producto del movimiento ${indice + 1}`,
    );

    const nombreBodega = textoObligatorio(
      movimiento.bodega,
      `bodega del movimiento ${indice + 1}`,
    );

    const productoId = productosMap.get(codigoProducto);

    const bodegaErpId = bodegasMap.get(nombreBodega);

    if (!productoId) {
      throw new Error(
        `No se encontró el producto ${codigoProducto} en PostgreSQL.`,
      );
    }

    if (!bodegaErpId) {
      throw new Error(
        `No se encontró la bodega ${nombreBodega} en PostgreSQL.`,
      );
    }

    return {
      bodegaErpId,

      productoId,

      importacionId,

      fechaMovimiento: fechaValida(
        movimiento.fechaMovimiento,
        `fechaMovimiento del movimiento ${indice + 1}`,
      ),

      socioNegocio: textoONull(movimiento.socioNegocio),

      documento: textoONull(movimiento.documento),

      numeroDocumentoReferencia: textoONull(
        movimiento.numeroDocumentoReferencia,
      ),

      tipoMovimiento: textoONull(movimiento.tipoMovimiento),

      cantidadInicial: numeroDecimal(
        movimiento.cantidadInicial,
        `cantidadInicial del movimiento ${indice + 1}`,
      ),

      entrada: numeroDecimal(
        movimiento.cantidadEntrada,
        `cantidadEntrada del movimiento ${indice + 1}`,
      ),

      salida: numeroDecimal(
        movimiento.cantidadSalida,
        `cantidadSalida del movimiento ${indice + 1}`,
      ),

      // ====================================================
      // CAMPO ACTUAL DEL SCHEMA
      // ====================================================

      cantidadAcumulada: numeroDecimal(
        movimiento.cantidadAcumulada,
        `cantidadAcumulada del movimiento ${indice + 1}`,
      ),

      estadoStock: textoONull(movimiento.estadoStock),

      observacion: textoONull(movimiento.observacion),

      filaExcel:
        movimiento.filaExcel !== null && movimiento.filaExcel !== undefined
          ? Number(movimiento.filaExcel)
          : null,
    };
  });
}

// ============================================================
// GUARDAR SNAPSHOT ERP COMPLETO
// ============================================================
//
// ERP trabaja como SNAPSHOT MENSUAL.
//
// Una organización + año + mes
// solamente puede tener un snapshot.
//
// ============================================================

export async function guardarImportacionERP(datos, opciones = {}) {
  const datosValidados = validarDatos(datos);

  const reemplazar = Boolean(opciones.reemplazar);

  return await prisma.$transaction(
    async (tx) => {
      // ======================================================
      // 1. BUSCAR IMPORTACIÓN ANTERIOR
      // ======================================================

      const importacionAnterior = await tx.importacionERP.findUnique({
        where: {
          organizacion_anio_mes: {
            organizacion: datosValidados.organizacion,

            anio: datosValidados.anio,

            mes: datosValidados.mes,
          },
        },
      });

      // ======================================================
      // 2. SI YA EXISTE
      // ======================================================

      if (importacionAnterior) {
        // ----------------------------------------------------
        // MISMO ARCHIVO
        // ----------------------------------------------------

        if (
          datosValidados.hashArchivo &&
          importacionAnterior.hashArchivo === datosValidados.hashArchivo
        ) {
          return {
            yaExistia: true,

            mismoArchivo: true,

            reemplazo: false,

            id: importacionAnterior.id,

            organizacion: importacionAnterior.organizacion,

            anio: importacionAnterior.anio,

            mes: importacionAnterior.mes,

            nombreArchivo: importacionAnterior.nombreArchivo,

            totalMovimientos: importacionAnterior.totalFilas,

            totalProductos: null,

            totalBodegas: null,

            estado: importacionAnterior.estado,
          };
        }

        // ----------------------------------------------------
        // EXISTE PERO NO AUTORIZÓ REEMPLAZO
        // ----------------------------------------------------

        if (!reemplazar) {
          throw new ImportacionERPExistenteError({
            id: importacionAnterior.id,

            organizacion: importacionAnterior.organizacion,

            anio: importacionAnterior.anio,

            mes: importacionAnterior.mes,

            nombreArchivo: importacionAnterior.nombreArchivo,

            hashArchivo: importacionAnterior.hashArchivo,
          });
        }

        // ----------------------------------------------------
        // REEMPLAZAR SNAPSHOT ANTERIOR
        // ----------------------------------------------------

        await tx.importacionERP.delete({
          where: {
            id: importacionAnterior.id,
          },
        });
      }

      // ======================================================
      // 3. CREAR IMPORTACIÓN
      // ======================================================

      const importacion = await tx.importacionERP.create({
        data: {
          nombreArchivo: datosValidados.archivo,

          hashArchivo: datosValidados.hashArchivo,

          organizacion: datosValidados.organizacion,

          anio: datosValidados.anio,

          mes: datosValidados.mes,

          fechaInicio: datosValidados.fechaInicio,

          fechaFin: datosValidados.fechaFin,

          totalFilas: datosValidados.movimientos.length,

          filasNuevas: datosValidados.movimientos.length,

          filasActualizadas: 0,

          filasSinCambios: 0,

          filasError: 0,

          estado: "PROCESANDO",
        },
      });

      // ======================================================
      // 4. PRODUCTOS
      // ======================================================

      const productosMap = await prepararProductos(
        tx,
        datosValidados.movimientos,
      );

      // ======================================================
      // 5. BODEGAS
      // ======================================================

      const bodegasMap = await prepararBodegas(tx, datosValidados.movimientos);

      // ======================================================
      // 6. PREPARAR MOVIMIENTOS
      // ======================================================

      const movimientosParaGuardar = prepararMovimientos({
        movimientos: datosValidados.movimientos,

        importacionId: importacion.id,

        productosMap,

        bodegasMap,
      });

      // ======================================================
      // 7. INSERTAR MOVIMIENTOS
      // ======================================================

      await tx.movimientoERP.createMany({
        data: movimientosParaGuardar,
      });

      // ======================================================
      // 8. MARCAR COMO COMPLETADA
      // ======================================================

      const importacionFinal = await tx.importacionERP.update({
        where: {
          id: importacion.id,
        },

        data: {
          estado: "COMPLETADO",
        },
      });

      // ======================================================
      // 9. RESULTADO
      // ======================================================

      return {
        yaExistia: Boolean(importacionAnterior),

        mismoArchivo: false,

        reemplazo: Boolean(importacionAnterior),

        id: importacionFinal.id,

        organizacion: importacionFinal.organizacion,

        anio: importacionFinal.anio,

        mes: importacionFinal.mes,

        nombreArchivo: importacionFinal.nombreArchivo,

        totalMovimientos: movimientosParaGuardar.length,

        totalProductos: productosMap.size,

        totalBodegas: bodegasMap.size,

        estado: importacionFinal.estado,
      };
    },
    {
      // ======================================================
      // IMPORTANTE
      // ======================================================
      //
      // El ERP puede contener miles de movimientos.
      //
      // 5 segundos es demasiado poco para una transacción
      // que está insertando todo un snapshot mensual.
      //
      // 60 segundos nos da margen sin dejar una transacción
      // prácticamente indefinida.
      //
      timeout: 60000,
      maxWait: 10000,
    },
  );
}
