import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

const nombre = "Administrador Herbicidas";
const usuario = "adminherbicidas";
const password = process.env.HERBICIDAS_ADMIN_PASSWORD;
const rol = "SUPERADMIN";

async function main() {
  if (!password || password.length < 11) {
    throw new Error("La contraseña debe tener mínimo 11 caracteres.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.usuarioHerbicida.upsert({
    where: { usuario },
    update: {
      passwordHash,
      activo: true,
      rol,
    },
    create: {
      nombre,
      usuario,
      passwordHash,
      rol,
      activo: true,
    },
  });

  console.log("SUPERADMIN listo para iniciar sesión.");
  console.log("Usuario:", admin.usuario);
  console.log("Rol:", admin.rol);
}

main()
  .catch((error) => {
    console.error("Error:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
