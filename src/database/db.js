import Dexie from "dexie";

const db = new Dexie("InventarioQR");

db.version(1).stores({
  productos: "++id,codigo,nombre,unidad,cantidad,createdAt,updatedAt",
});

export default db;
