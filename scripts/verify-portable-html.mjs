import { readFile, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const portablePath = resolve(projectRoot, "dist", "Bloque-Vivo-Portable.html");
const html = await readFile(portablePath, "utf8");
const fileInfo = await stat(portablePath);

const failures = [];
const styleBlocks = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]);

function getAttribute(tag, name) {
  const pattern = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i");
  const match = tag.match(pattern);
  return match ? (match[1] ?? match[2] ?? "") : null;
}

function isEmbeddedReference(value) {
  const normalized = value.trim();
  return normalized === "" || /^(?:data:|blob:|#)/i.test(normalized);
}

if (!/^\s*<!doctype html>/i.test(html)) failures.push("falta la declaración HTML5");

const moduleScripts = [...html.matchAll(/<script\b[^>]*>/gi)]
  .map((match) => match[0])
  .filter((tag) => (getAttribute(tag, "type") || "").toLowerCase() === "module");

if (moduleScripts.length !== 1) failures.push("debe existir exactamente un módulo JavaScript incrustado");

const resourceTags = [
  ["script", ["src"]],
  ["link", ["href"]],
  ["img", ["src", "srcset"]],
  ["audio", ["src"]],
  ["video", ["src", "poster"]],
  ["source", ["src", "srcset"]],
  ["track", ["src"]],
  ["iframe", ["src"]],
  ["embed", ["src"]],
  ["object", ["data"]],
  ["image", ["href", "xlink:href"]],
];

for (const [tagName, attributes] of resourceTags) {
  const tagPattern = new RegExp("<" + tagName + "\\b[^>]*>", "gi");
  for (const match of html.matchAll(tagPattern)) {
    for (const attribute of attributes) {
      const value = getAttribute(match[0], attribute);
      if (value === null || isEmbeddedReference(value)) continue;

      if (attribute === "srcset") {
        const sources = value.split(",").map((entry) => entry.trim().split(/\s+/, 1)[0]);
        if (sources.every(isEmbeddedReference)) continue;
      }

      failures.push("hay un recurso separado del HTML en <" + tagName + "> (" + attribute + "=\"" + value + "\")");
    }
  }
}

if (/<link\b(?=[^>]*\brel=["'][^"']*modulepreload)[^>]*>/i.test(html)) {
  failures.push("quedan precargas de módulos externos");
}

if (styleBlocks.some((css) => /@import\b/i.test(css))) {
  failures.push("el CSS contiene @import, que puede cargar otra hoja de estilos");
}

for (const [index, css] of styleBlocks.entries()) {
  const urls = [...css.matchAll(/url\(\s*(?:(["'])(.*?)\1|([^)]*))\s*\)/gi)];
  for (const match of urls) {
    const value = (match[2] ?? match[3] ?? "").trim();
    if (!isEmbeddedReference(value)) {
      failures.push("el bloque CSS " + (index + 1) + " referencia un recurso separado: " + value);
    }
  }
}

const moduleText = moduleScripts
  .map((tag) => {
    const start = html.indexOf(tag);
    const contentStart = start + tag.length;
    const end = html.indexOf("</script>", contentStart);
    return end >= 0 ? html.slice(contentStart, end) : "";
  })
  .join("\n");

if (/\bimport\s*\(/.test(moduleText)) {
  failures.push("el JavaScript usa import() dinámico y puede necesitar otros archivos");
}
if (/\bnew\s+(?:Shared)?Worker\s*\(/.test(moduleText)) {
  failures.push("el JavaScript crea un Worker que podría requerir otro archivo");
}
if (!styleBlocks.length) failures.push("no hay estilos incrustados");
if (fileInfo.size < 20_000) failures.push("el archivo es demasiado pequeño para contener el juego");

if (failures.length) {
  console.error("La verificación del HTML portátil ha fallado:");
  for (const failure of [...new Set(failures)]) console.error("- " + failure);
  process.exitCode = 1;
} else {
  console.log("HTML portátil verificado: " + fileInfo.size.toLocaleString("es-ES") + " bytes; sin recursos separados de HTML, CSS ni módulos.");
}
