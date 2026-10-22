import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

const rl = readline.createInterface({
  input: stdin,
  output: stdout,
});

async function main() {
  try {
    const usuario = (await rl.question("Usuario que deseas actualizar: "))
      .trim()
      .toLowerCase();

    if (!usuario) {
      throw new Error("Debes escribir un nombre de usuario.");
    }

    const existente = await prisma.usuarioHerbicida.findUnique({
      where: { usuario },
      select: {
        id: true,
        nombre: true,
        usuario: true,
        rol: true,
        activo: true,
      },
    });

    if (!existente) {
      throw new Error("El usuario indicado no existe.");
    }

    // Protección: este script solo modifica usuarios ALMACENISTA.
    if (existente.rol !== "ALMACENISTA") {
      throw new Error(
        "Operación cancelada: este script solo modifica usuarios ALMACENISTA.",
      );
    }

    if (!existente.activo) {
      throw new Error(
        "El usuario está inactivo. No se modificó la contraseña.",
      );
    }

    console.log(`\nUsuario encontrado: ${existente.nombre}`);
    console.log(`Rol: ${existente.rol}`);
    console.log("Se actualizará únicamente su contraseña.\n");

    const confirmacion = (
      await rl.question("Escribe CAMBIAR para continuar: ")
    ).trim();

    if (confirmacion !== "CAMBIAR") {
      console.log("Operación cancelada. No se realizaron cambios.");
      return;
    }

    const clave = await rl.question("Nueva contraseña: ");
    const repetir = await rl.question("Repite la contraseña: ");

    if (!clave || clave.length < 8) {
      throw new Error("La contraseña debe tener al menos 8 caracteres.");
    }

    if (clave !== repetir) {
      throw new Error("Las contraseñas no coinciden.");
    }

    const passwordHash = await bcrypt.hash(clave, 12);

    await prisma.usuarioHerbicida.update({
      where: { id: existente.id },
      data: { passwordHash },
    });

    console.log(
      `\nContraseña actualizada correctamente para "${existente.usuario}".`,
    );
    console.log("No se modificaron el rol ni el estado del usuario.");
  } finally {
    rl.close();
  }
}

try {
  await main();
} catch (error) {
  console.error("\nError:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
