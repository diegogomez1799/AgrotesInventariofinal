import "dotenv/config";
import prisma from "./server/config/prisma.js";

try {
  const usuario = await prisma.usuarioHerbicida.findUnique({
    where: { usuario: "administrador" },
    include: {
      finca: {
        select: { id: true, nombre: true, activo: true },
      },
      fincasAsignadas: {
        where: { activo: true },
        select: { id: true, nombre: true },
      },
    },
  });

  console.log(
    "CONSULTA LOGIN OK:",
    usuario
      ? {
          usuario: usuario.usuario,
          rol: usuario.rol,
          tieneFinca: Boolean(usuario.finca),
          fincasAsignadas: usuario.fincasAsignadas.length,
        }
      : "Usuario no encontrado",
  );
} catch (error) {
  console.error("ERROR:", error.code, error.message);
} finally {
  await prisma.$disconnect();
}
