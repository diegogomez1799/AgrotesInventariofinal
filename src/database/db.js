import Dexie from "dexie";

const db = new Dexie("InventarioQR");

db.version(1).stores({
  productos:
    "++id,codigo,nombre,unidad,cantidad,createdAt,updatedAt,familia,valorUnitario",
});

db.version(2)
  .stores({
    productos:
      "++id,codigo,nombre,unidad,cantidad,observacion,createdAt,updatedAt",
  })
  .upgrade(async (tx) => {
    await tx
      .table("productos")
      .toCollection()
      .modify((producto) => {
        if (producto.observacion === undefined) {
          producto.observacion = "";
        }
      });
  });

db.version(3)
  .stores({
    productos:
      "++id,codigo,nombre,familia,unidad,cantidad,observacion,valorUnitario,activo,createdAt,updatedAt",
  })
  .upgrade(async (tx) => {
    await tx
      .table("productos")
      .toCollection()
      .modify((producto) => {
        if (producto.familia === undefined) {
          producto.familia = "";
        }

        if (producto.valorUnitario === undefined) {
          producto.valorUnitario = 0;
        }

        if (producto.activo === undefined) {
          producto.activo = true;
        }
      });
  });

db.version(4).stores({
  productos:
    "++id,codigo,nombre,familia,unidad,cantidad,observacion,valorUnitario,activo,createdAt,updatedAt",

  reportes:
    "++id,tipo,almacen,fecha,nombreArchivo",
});

db.version(5).stores({
  productos:
    "++id,codigo,nombre,familia,unidad,cantidad,observacion,valorUnitario,activo,createdAt,updatedAt",

  reportes:
    "++id,tipo,almacen,fecha,nombreArchivo,tipoMime,createdAt",
});

db.version(6)
  .stores({
    productos:
      "++id,codigo,nombre,familia,unidad,cantidad,obsoletos,observacion,valorUnitario,activo,createdAt,updatedAt",

    reportes:
      "++id,tipo,almacen,fecha,nombreArchivo,tipoMime,createdAt",
  })
  .upgrade(async (tx) => {
    await tx
      .table("productos")
      .toCollection()
      .modify((producto) => {
        if (producto.obsoletos === undefined) {
          producto.obsoletos = 0;
        }
      });
  });

db.version(7).stores({
  productos:
    "++id,codigo,nombre,familia,unidad,cantidad,obsoletos,observacion,valorUnitario,activo,createdAt,updatedAt",

  reportes:
    "++id,tipo,almacen,fecha,nombreArchivo,tipoMime,createdAt",

  sesionesInventario:
    "++id,almacen,activa",
});

db.version(8).stores({
  productos:
    "++id,codigo,nombre,familia,unidad,cantidad,obsoletos,observacion,valorUnitario,activo,createdAt,updatedAt",

  reportes:
    "++id,tipo,almacen,fecha,nombreArchivo,tipoMime,createdAt",

  sesionesInventario:
    "++id,almacen,activa",

  inventarioTemporal:
    "++id,sesionId,productoId",
});

export default db;