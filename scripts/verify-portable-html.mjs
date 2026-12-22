import { readFile, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const portablePath = resolve(projectRoot, "dist", "Bloque-Vivo-Portable.html");
const html = await readFile(portablePath, "utf8");
const fileInfo = await stat(portablePath);

const failures = [];
if (!/^\\s*<!doctype html>/i.test(html)) failures.push("falta la declaración HTML5");
if (!/<script\\b[^>]*\\btype=["']module["'][^>]*>/i.test(html)) failures.push("no hay JavaScript principal incrustado");
if (/<script\\b[^>]*\\bsrc\\s*=/i.test(html)) failures.push("hay scripts externos");
if (/<link\\b(?=[^>]*\\brel=["'][^"']*stylesheet)[^>]*>/i.test(html)) failures.push("hay CSS externo");
if (/<link\\b(?=[^>]*\\brel=["'][^"']*modulepreload)[^>]*>/i.test(html)) failures.push("hay precargas de módulos externos");
if (!/<style\\b/i.test(html)) failures.push("no hay estilos incrustados");
if (fileInfo.size < 20_000) failures.push("el archivo es demasiado pequeño para contener el juego");

if (failures.length) {
  console.error("La verificación del HTML portátil ha fallado:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`HTML portátil verificado: ${fileInfo.size.toLocaleString("es-ES")} bytes, sin JS ni CSS externos.`);
}
