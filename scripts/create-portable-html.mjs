import { readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = resolve(projectRoot, "dist");
const indexPath = resolve(distDir, "index.html");
const outputPath = resolve(distDir, "Bloque-Vivo-Portable.html");

function getAttribute(tag, name) {
  const pattern = new RegExp("\\b" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')", "i");
  const match = tag.match(pattern);
  return match ? (match[1] ?? match[2] ?? "") : null;
}

function resolveLocalAsset(url) {
  if (!url || /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(url) || url.startsWith("data:")) {
    throw new Error("Se esperaba un recurso local, recibido: " + (url || "(vacío)"));
  }

  const pathname = decodeURIComponent(new URL(url, "http://localhost/").pathname);
  const relativePath = pathname.replace(/^\/+/, "");
  const fullPath = resolve(distDir, relativePath);
  const rel = relative(distDir, fullPath);

  if (!rel || rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error("Ruta de recurso fuera de dist: " + url);
  }
  return fullPath;
}

let html = await readFile(indexPath, "utf8");
const linkTags = [...html.matchAll(/<link\b[^>]*>/gi)].map((match) => match[0]);

for (const tag of linkTags) {
  const rel = (getAttribute(tag, "rel") || "").toLowerCase().split(/\s+/);
  if (rel.includes("modulepreload") || (rel.includes("preload") && getAttribute(tag, "as") === "script")) {
    html = html.replace(tag, "");
    continue;
  }

  if (rel.includes("stylesheet")) {
    const href = getAttribute(tag, "href");
    if (!href) throw new Error("Se encontró una hoja de estilos sin href.");
    const cssPath = resolveLocalAsset(href);
    const css = await readFile(cssPath, "utf8");
    const safeCss = css.replace(/<\/style/gi, "<\\/style");
    html = html.replace(tag, "<style>\n" + safeCss + "\n</style>");
  }
}

// Process script openings from the end so replacements never invalidate later offsets.
const scriptOpenings = [...html.matchAll(/<script\b[^>]*>/gi)].reverse();
for (const match of scriptOpenings) {
  const openingTag = match[0];
  const src = getAttribute(openingTag, "src");
  if (!src) continue;

  const start = match.index;
  const closingStart = html.indexOf("</script>", start + openingTag.length);
  if (closingStart < 0) throw new Error("Se encontró un script externo sin etiqueta de cierre.");

  const end = closingStart + "</script>".length;
  const scriptPath = resolveLocalAsset(src);
  const js = await readFile(scriptPath, "utf8");
  const type = getAttribute(openingTag, "type") || "module";
  if (type !== "module") {
    throw new Error("Tipo de script no compatible con el empaquetado: " + type);
  }

  const safeJs = js.replace(/<\/script/gi, "<\\/script");
  const replacement = "<script type=\"module\">\n" + safeJs + "\n</script>";
  html = html.slice(0, start) + replacement + html.slice(end);
}

if (/<script\b[^>]*\bsrc\s*=/i.test(html)) {
  const remaining = (html.match(/<script\b[^>]*>/gi) || []).join(" | ");
  throw new Error("Quedan scripts externos sin insertar en el HTML: " + remaining);
}
if (/<link\b(?=[^>]*\brel=["'][^"']*stylesheet)[^>]*>/i.test(html)) {
  throw new Error("Quedan hojas de estilos externas sin insertar en el HTML.");
}
if (!/<script\b[^>]*\btype=["']module["']/i.test(html)) {
  throw new Error("No se encontró el módulo principal del juego.");
}

await writeFile(outputPath, html, "utf8");
const bytes = Buffer.byteLength(html, "utf8");
console.log("HTML portátil creado: " + outputPath + " (" + bytes.toLocaleString("es-ES") + " bytes)");
