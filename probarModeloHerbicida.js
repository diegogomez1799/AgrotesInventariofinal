import prisma from "./server/config/prisma.js";

try {
  console.log("Modelo UsuarioHerbicida:", typeof prisma.usuarioHerbicida);
} catch (error) {
  console.error(error);
} finally {
  await prisma.$disconnect();
}
