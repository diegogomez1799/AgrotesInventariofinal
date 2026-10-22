import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

async function preguntar(mensaje) {
  const rl = readline.createInterface({
    input: stdin,
    output: stdout,
  });

  try {
    return (await rl.question(mensaje)).trim();
  } finally {
    rl.close();
  }
}

async function preguntarContrasena() {
  // Oculta la contraseña en terminales interactivas.
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    console.log("Advertencia: esta terminal no permite ocultar la contraseña.");
    return preguntar("Contraseña: ");
  }

  stdout.write("Contraseña: ");

  return new Promise((resolve, reject) => {
    let contrasena = "";

    function finalizar() {
      stdin.removeListener("data", procesarTecla);
      stdin.setRawMode(false);
      stdin.pause();
    }

    function procesarTecla(datos) {
      for (const caracter of datos.toString()) {
        if (caracter === "\u0003") {
          finalizar();
          reject(new Error("Operación cancelada."));
          return;
        }

        if (caracter === "\r" || caracter === "\n") {
          finalizar();
          stdout.write("\n");
          resolve(contrasena);
          return;
        }

        if (caracter === "\u007f" || caracter === "\b") {
          contrasena = contrasena.slice(0, -1);
          continue;
        }

        if (caracter >= " " && caracter !== "\u007f") {
          contrasena += caracter;
        }
      }
    }

    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", procesarTecla);
  });
}

async function main() {
  console.log("\n=== Crear usuario del módulo Herbicidas ===\n");

  const nombre = await preguntar("Nombre completo: ");
  const usuario = (await preguntar("Nombre de usuario: ")).toLowerCase();
  const contrasena = await preguntarContrasena();

  if (!nombre || !usuario || !contrasena) {
    throw new Error("Todos los campos son obligatorios.");
  }

  if (contrasena.length < 8) {
    throw new Error("La contraseña debe tener al menos 8 caracteres.");
  }

  const existente = await prisma.usuarioHerbicida.findUnique({
    where: { usuario },
    select: { id: true, usuario: true },
  });

  if (existente) {
    throw new Error(
      `El usuario "${usuario}" ya existe. No se realizaron cambios.`,
    );
  }

  const passwordHash = await bcrypt.hash(contrasena, 12);

  const nuevoUsuario = await prisma.usuarioHerbicida.create({
    data: {
      nombre,
      usuario,
      passwordHash,
      rol: "ALMACENISTA",
      activo: true,
    },
    select: {
      id: true,
      nombre: true,
      usuario: true,
      rol: true,
      activo: true,
    },
  });

  console.log("\nUsuario creado correctamente:");
  console.table(nuevoUsuario);
  console.log("Ya puedes probar el inicio de sesión de Herbicidas.");
}

try {
  await main();
} catch (error) {
  console.error("\nNo se pudo crear el usuario:");
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
