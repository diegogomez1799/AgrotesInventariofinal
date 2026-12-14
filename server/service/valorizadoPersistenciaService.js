import crypto from "node:crypto";
import { Prisma } from "@prisma/client";

import prisma from "../config/prisma.js";

// ============================================================
// ERROR CONTROLADO:
// IMPORTACIÓN VALORIZADO YA EXISTE
// ============================================================

export class ImportacionValorizadoExistenteError extends Error {
  constructor({ id, anio, mes, nombreArchivo, hashArchivo }) {
    super("Ya existe una importación Valorizado para este período.");

    this.name = "ImportacionValorizadoExistenteError";

    this.statusCode = 409;

    this.detalle = {
      id,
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

function numeroDecimal(valor, nombreCampo = "valor") {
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

// ============================================================
// VALIDAR DATOS PREPARADOS
// ============================================================

function validarDatos(datos) {
  if (!datos) {
    throw new Error("No se recibieron datos para guardar el Valorizado.");
  }

  const archivo = textoObligatorio(datos.archivo, "archivo");

  const anio = Number(datos.anio);

  const mes = Number(datos.mes);

  if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
    throw new Error(`El año del Valorizado no es válido: ${datos.anio}`);
  }

  if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
    throw new Error(`El mes del Valorizado no es válido: ${datos.mes}`);
  }

  if (!Array.isArray(datos.bodegas) || datos.bodegas.length === 0) {
    throw new Error("No existen bodegas para guardar.");
  }

  if (!Array.isArray(datos.productos) || datos.productos.length === 0) {
    throw new Error("No existen productos para guardar.");
  }

  return {
    archivo,

    hashArchivo: textoONull(datos.hashArchivo),

    anio,

    mes,

    bodegas: datos.bodegas,

    productos: datos.productos,
  };
}

// ============================================================
// HASH DEL DETALLE
// ============================================================
//
// Representa el contenido del registro.
//
// No incluye IDs de PostgreSQL ni filaExcel,
// para que el hash sea estable aunque cambie
// la posición del registro en el Excel.
//
// ============================================================

function calcularHashRegistro({
  almacen,
  codigoProducto,
  nombreProducto,
  unidadMedida,
  cantidad,
  valorUnitario,
  valorTotal,
}) {
  const contenido = [
    almacen,
    codigoProducto,
    nombreProducto ?? "",
    unidadMedida ?? "",
    cantidad,
    valorUnitario,
    valorTotal,
  ].join("|");

  return crypto.createHash("sha256").update(contenido).digest("hex");
}

// ============================================================
// PREPARAR PRODUCTOS
// ============================================================
//
// Producto es una tabla global.
//
// Los 566 códigos aparecen en las diferentes bodegas,
// pero cada código debe existir una sola vez en Producto.
//
// ============================================================

async function prepararProductos(tx, productos) {
  const productosPorCodigo = new Map();

  for (const producto of productos) {
    const codigo = textoObligatorio(
      producto.codigoProducto,
      "código del producto",
    );

    const nombre = textoONull(producto.nombreProducto) || codigo;

    const unidadMedida = textoONull(producto.unidadMedida);

    if (!productosPorCodigo.has(codigo)) {
      productosPorCodigo.set(codigo, {
        codigo,
        nombre,
        unidadMedida,
      });
    }
  }

  const codigos = [...productosPorCodigo.keys()];

  // ==========================================================
  // BUSCAR PRODUCTOS EXISTENTES
  // ==========================================================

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

  // ==========================================================
  // PRODUCTOS NUEVOS
  // ==========================================================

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

  // ==========================================================
  // RECUPERAR PRODUCTOS ACTUALES
  // ==========================================================

  const productosActuales =
    productosNuevos.length > 0
      ? await tx.producto.findMany({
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
        })
      : productosExistentes;

  // ==========================================================
  // ACTUALIZAR MAESTRO DE PRODUCTOS EN BLOQUE
  // ==========================================================
  //
  // Evita ejecutar un UPDATE individual por producto.
  // Las actualizaciones se agrupan en lotes para reducir
  // consultas y mantener acotado el número de parámetros.
  //
  // ==========================================================

  const productosPorActualizar = productosActuales
    .map((productoActual) => {
      const productoFuente = productosPorCodigo.get(productoActual.codigo);

      if (!productoFuente) {
        return null;
      }

      const cambioNombre = productoActual.nombre !== productoFuente.nombre;

      const cambioUnidad =
        productoActual.unidadMedida !== productoFuente.unidadMedida;

      if (!cambioNombre && !cambioUnidad) {
        return null;
      }

      return {
        codigo: productoActual.codigo,
        nombre: productoFuente.nombre,
        unidadMedida: productoFuente.unidadMedida,
      };
    })
    .filter(Boolean);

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

    const valores = lote.map((producto) => Prisma.sql`(
      ${producto.codigo},
      ${producto.nombre},
      ${producto.unidadMedida}
    )`);

    await tx.$executeRaw(Prisma.sql`
      UPDATE "productos" AS p
      SET
        "nombre" = v.nombre,
        "unidad_medida" = v.unidad_medida,
        "activo" = TRUE,
        "fecha_actualizacion" = NOW()
      FROM (
        VALUES ${Prisma.join(valores)}
      ) AS v(codigo, nombre, unidad_medida)
      WHERE
        p.codigo = v.codigo
        AND (
          p.nombre IS DISTINCT FROM v.nombre
          OR p.unidad_medida IS DISTINCT FROM v.unidad_medida
          OR p.activo IS DISTINCT FROM TRUE
        )
    `);
  }

  // ==========================================================
  // MAPA FINAL
  // ==========================================================

  const productosFinales = await tx.producto.findMany({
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

  return new Map(
    productosFinales.map((producto) => [producto.codigo, producto.id]),
  );
}

// ============================================================
// PREPARAR BODEGAS
// ============================================================
//
// La bodega proviene SIEMPRE del campo "Almacén"
// del Excel.
//
// Nunca utilizamos el nombre de la hoja.
//
// ============================================================

async function prepararBodegas(tx, bodegas) {
  const nombresBodegas = [
    ...new Set(
      bodegas.map((bodega) => textoONull(bodega?.nombre)).filter(Boolean),
    ),
  ];

  if (nombresBodegas.length === 0) {
    throw new Error("No se encontraron bodegas válidas para guardar.");
  }

  // ==========================================================
  // BUSCAR BODEGAS EXISTENTES
  // ==========================================================

  const bodegasExistentes = await tx.bodegaValorizado.findMany({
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

  // ==========================================================
  // BODEGAS NUEVAS
  // ==========================================================

  const bodegasNuevas = nombresBodegas
    .filter((nombre) => !existentesMap.has(nombre))
    .map((nombre) => ({
      nombre,
      activo: true,
    }));

  if (bodegasNuevas.length > 0) {
    await tx.bodegaValorizado.createMany({
      data: bodegasNuevas,
    });
  }

  // ==========================================================
  // MAPA FINAL
  // ==========================================================

  const bodegasActuales = await tx.bodegaValorizado.findMany({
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

  return new Map(bodegasActuales.map((bodega) => [bodega.nombre, bodega.id]));
}

// ============================================================
// CREAR VALORIZADOS MENSUALES
// ============================================================
//
// Una importación representa el archivo completo.
//
// Cada bodega del archivo obtiene un ValorizadoMensual.
//
// ============================================================

async function prepararValorizadosMensuales({
  tx,
  datos,
  bodegasMap,
  importacionId,
}) {
  const nombresBodegas = [
    ...new Set(
      datos.bodegas.map((bodega) => textoONull(bodega?.nombre)).filter(Boolean),
    ),
  ];

  const registros = nombresBodegas.map((nombre) => {
    const bodegaValorizadoId = bodegasMap.get(nombre);

    if (!bodegaValorizadoId) {
      throw new Error(
        `No se encontró la bodega Valorizado "${nombre}" en PostgreSQL.`,
      );
    }

    return {
      bodegaValorizadoId,

      importacionId,

      anio: datos.anio,

      mes: datos.mes,

      nombreArchivo: datos.archivo,

      estado: "ACTIVO",
    };
  });

  // ==========================================================
  // CREAR EN BLOQUE
  // ==========================================================

  await tx.valorizadoMensual.createMany({
    data: registros,
  });

  // ==========================================================
  // RECUPERAR IDS
  // ==========================================================

  const valorizados = await tx.valorizadoMensual.findMany({
    where: {
      importacionId,

      anio: datos.anio,

      mes: datos.mes,
    },

    select: {
      id: true,

      bodegaValorizadoId: true,

      bodegaValorizado: {
        select: {
          nombre: true,
        },
      },
    },
  });

  return new Map(
    valorizados.map((valorizado) => [
      valorizado.bodegaValorizado.nombre,

      valorizado.id,
    ]),
  );
}

// ============================================================
// PREPARAR DETALLES
// ============================================================

function prepararDetalles({ productos, productosMap, valorizadosMap }) {
  return productos.map((producto, indice) => {
    const codigoProducto = textoObligatorio(
      producto.codigoProducto,
      `código del producto de la fila ${indice + 1}`,
    );

    const almacen = textoObligatorio(
      producto.almacen,
      `almacén del producto ${codigoProducto}`,
    );

    const productoId = productosMap.get(codigoProducto);

    const valorizadoId = valorizadosMap.get(almacen);

    if (!productoId) {
      throw new Error(
        `No se encontró el producto ${codigoProducto} en PostgreSQL.`,
      );
    }

    if (!valorizadoId) {
      throw new Error(
        `No se encontró el Valorizado Mensual de la bodega "${almacen}".`,
      );
    }

    // ======================================================
    // DATOS DEL DETALLE
    // ======================================================

    const nombreProducto = textoONull(producto.nombreProducto);

    const unidadMedida = textoONull(producto.unidadMedida);

    const cantidad = numeroDecimal(
      producto.cantidad,
      `cantidad del producto ${codigoProducto}`,
    );

    const valorUnitario = numeroDecimal(
      producto.valorUnitario,
      `valor unitario del producto ${codigoProducto}`,
    );

    const valorTotal = numeroDecimal(
      producto.valorTotal,
      `valor total del producto ${codigoProducto}`,
    );

    return {
      valorizadoId,

      productoId,

      codigoProducto,

      nombreProducto,

      unidadMedida,

      cantidad,

      valorUnitario,

      valorTotal,

      filaExcel:
        producto.filaExcel !== null && producto.filaExcel !== undefined
          ? Number(producto.filaExcel)
          : null,

      hashRegistro: calcularHashRegistro({
        almacen,

        codigoProducto,

        nombreProducto,

        unidadMedida,

        cantidad,

        valorUnitario,

        valorTotal,
      }),
    };
  });
}

// ============================================================
// GUARDAR IMPORTACIÓN VALORIZADO
// ============================================================

export async function guardarImportacionValorizado(datos, opciones = {}) {
  const datosValidados = validarDatos(datos);

  const reemplazar = Boolean(opciones.reemplazar);

  return await prisma.$transaction(
    async (tx) => {
      // ======================================================
      // BUSCAR IMPORTACIÓN EXISTENTE
      // ======================================================

      const importacionAnterior = await tx.importacionValorizado.findUnique({
        where: {
          anio_mes: {
            anio: datosValidados.anio,

            mes: datosValidados.mes,
          },
        },
      });

      // ======================================================
      // YA EXISTE
      // ======================================================

      if (importacionAnterior) {
        // ====================================================
        // MISMO ARCHIVO
        // ====================================================

        if (
          datosValidados.hashArchivo &&
          importacionAnterior.hashArchivo === datosValidados.hashArchivo
        ) {
          return {
            yaExistia: true,

            mismoArchivo: true,

            reemplazo: false,

            id: importacionAnterior.id,

            anio: importacionAnterior.anio,

            mes: importacionAnterior.mes,

            nombreArchivo: importacionAnterior.nombreArchivo,

            totalFilas: importacionAnterior.totalFilas,

            totalBodegas: null,

            totalProductos: null,

            estado: importacionAnterior.estado,
          };
        }

        // ====================================================
        // DIFERENTE Y SIN AUTORIZACIÓN
        // ====================================================

        if (!reemplazar) {
          throw new ImportacionValorizadoExistenteError({
            id: importacionAnterior.id,

            anio: importacionAnterior.anio,

            mes: importacionAnterior.mes,

            nombreArchivo: importacionAnterior.nombreArchivo,

            hashArchivo: importacionAnterior.hashArchivo,
          });
        }

        // ====================================================
        // REEMPLAZAR SNAPSHOT ANTERIOR
        // ====================================================
        //
        // ImportacionValorizado -> ValorizadoMensual
        // utiliza onDelete: SetNull.
        //
        // Por eso primero eliminamos ValorizadoMensual.
        //
        // ValorizadoMensual -> ValorizadoDetalle
        // utiliza onDelete: Cascade.
        //
        // Por tanto los detalles también desaparecen.
        //
        // ====================================================

        await tx.valorizadoMensual.deleteMany({
          where: {
            importacionId: importacionAnterior.id,
          },
        });

        // ====================================================
        // ELIMINAR IMPORTACIÓN ANTERIOR
        // ====================================================

        await tx.importacionValorizado.delete({
          where: {
            id: importacionAnterior.id,
          },
        });
      }

      // ======================================================
      // CREAR NUEVA IMPORTACIÓN
      // ======================================================

      const importacion = await tx.importacionValorizado.create({
        data: {
          nombreArchivo: datosValidados.archivo,

          hashArchivo: datosValidados.hashArchivo,

          anio: datosValidados.anio,

          mes: datosValidados.mes,

          totalFilas: datosValidados.productos.length,

          filasNuevas: datosValidados.productos.length,

          filasActualizadas: 0,

          filasSinCambios: 0,

          filasError: 0,

          estado: "PROCESANDO",
        },
      });

      // ======================================================
      // PRODUCTOS GLOBALES
      // ======================================================

      const productosMap = await prepararProductos(
        tx,
        datosValidados.productos,
      );

      // ======================================================
      // BODEGAS
      // ======================================================

      const bodegasMap = await prepararBodegas(tx, datosValidados.bodegas);

      // ======================================================
      // VALORIZADOS MENSUALES
      // ======================================================

      const valorizadosMap = await prepararValorizadosMensuales({
        tx,

        datos: datosValidados,

        bodegasMap,

        importacionId: importacion.id,
      });

      // ======================================================
      // DETALLES
      // ======================================================

      const detalles = prepararDetalles({
        productos: datosValidados.productos,

        productosMap,

        valorizadosMap,
      });

      // ======================================================
      // VALIDACIÓN FINAL DE DETALLES
      // ======================================================

      if (detalles.length === 0) {
        throw new Error(
          "No se generaron detalles para la importación Valorizado.",
        );
      }

      // ======================================================
      // GUARDAR DETALLES EN BLOQUE
      // ======================================================

      await tx.valorizadoDetalle.createMany({
        data: detalles,
      });

      // ======================================================
      // MARCAR COMO COMPLETADA
      // ======================================================

      const importacionFinal = await tx.importacionValorizado.update({
        where: {
          id: importacion.id,
        },

        data: {
          estado: "COMPLETADO",
        },
      });

      // ======================================================
      // RESULTADO
      // ======================================================

      return {
        yaExistia: Boolean(importacionAnterior),

        mismoArchivo: false,

        reemplazo: Boolean(importacionAnterior),

        id: importacionFinal.id,

        anio: importacionFinal.anio,

        mes: importacionFinal.mes,

        nombreArchivo: importacionFinal.nombreArchivo,

        totalFilas: detalles.length,

        totalBodegas: bodegasMap.size,

        totalProductos: productosMap.size,

        estado: importacionFinal.estado,
      };
    },
    {
      timeout: 120000,

      maxWait: 10000,
    },
  );
}
