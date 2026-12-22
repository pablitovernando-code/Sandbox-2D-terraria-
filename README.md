# Bloque Vivo — Sandbox 2D

Juego web 2D de exploración y construcción en un mundo de bloques. El objetivo del proyecto es pulir el movimiento, las interacciones y la estabilidad antes de añadir sistemas grandes.

## Versiones publicadas

Las releases oficiales disponibles están ordenadas de la más reciente a la más antigua:

| Versión | Estado | Descarga |
|---|---|---|
| **0.7.0** | Última versión · configuración avanzada | [ZIP Windows](https://github.com/pablitovernando-code/Sandbox-2D-terraria-/releases/download/v0.7.0/Bloque-Vivo-v0.7.0-Windows.zip) |
| **0.6.0** | Archivo histórico · versión anterior a 0.7.0 | [ZIP Windows](https://github.com/pablitovernando-code/Sandbox-2D-terraria-/releases/download/v0.6.0/Bloque-Vivo-v0.6.0-Windows.zip) |
| **0.5.0** | Primera release archivada | [ZIP Windows](https://github.com/pablitovernando-code/Sandbox-2D-terraria-/releases/download/v0.5.0/Bloque-Vivo-v0.5.0-Windows.zip) |

[Ver todas las releases y sus comprobaciones SHA-256](https://github.com/pablitovernando-code/Sandbox-2D-terraria-/releases).

Las versiones 0.1.0–0.4.0 no tienen tags ni paquetes oficiales conservados en este repositorio, así que no se han inventado releases para ellas.

## Qué incluye

- Mundo procedural con terreno, cuevas, pequeños bosques y vetas de cristal de eco.
- Movimiento lateral con aceleración, salto, gravedad y cámara suave.
- Simulación física a pasos fijos.
- Minería y colocación de bloques dentro del alcance del jugador.
- Inventario, seis ranuras rápidas y selección con teclado o pantalla táctil.
- Ciclo visual de día y noche.
- Controles táctiles y modo de pantalla completa.
- Guardado local automático y manual.
- Exportación e importación de copias JSON de las partidas.
- Renderizado Canvas 2D sin dependencias gráficas externas.
- Menú de configuración con controles de físicas, gráficos, interfaz, accesibilidad y guardado automático.

## Controles

| Acción | Control |
|---|---|
| Moverse | A / D o flechas |
| Saltar | Espacio o W |
| Excavar | Clic izquierdo |
| Colocar bloque | Clic derecho |
| Seleccionar ranura | 1–6 |
| Inventario | E |
| Pausa | Esc |
| Pantalla completa | Botón de la interfaz |

En dispositivos táctiles, usa los controles que aparecen sobre el mundo. El botón de acción alterna entre excavar y colocar; selecciona antes el bloque que quieres colocar.

## Partidas y copias de seguridad

La partida se guarda en el almacenamiento local del navegador. Los datos no se sincronizan automáticamente entre navegadores ni dispositivos. Usa **Guardar** para forzar un guardado. Desde **Inventario** puedes exportar una copia JSON e importarla en otro navegador o en la versión portátil. La importación valida el archivo antes de sustituir la partida actual.

## Ejecutar en local

Para desarrollo se recomienda Node.js 26 LTS (mínimo compatible con Vite: Node.js 22.12 o posterior).

```bash
npm ci
npm run dev
```

Para compilar la versión web normal: `npm run build`.

### Descargar y jugar en Windows

La sección **Releases** publica el paquete ZIP de Windows. Extrae su contenido y ejecuta `Play-Bloque-Vivo.bat`. No necesitas instalar Node.js, npm ni Python, y no hacen falta permisos de administrador. El lanzador abre el juego con un servidor local para que el guardado del navegador sea más consistente.

El proyecto conserva una comprobación interna del HTML de producción en CI, pero la descarga oficial para jugar se distribuye como **ZIP de Windows**, no como HTML individual.

## Compilación y controles

`npm run check` compila el juego, genera el HTML portátil y comprueba que no queden referencias a recursos remotos. GitHub Actions ejecuta estas mismas comprobaciones en cada actualización de rama y Pull Request.

El empaquetador de release comprueba que el ZIP incluya el launcher y todos los recursos web, analiza la sintaxis del PowerShell que incluye y genera sumas SHA-256. La release pública ofrece el ZIP de Windows y el manifiesto de comprobación; el HTML independiente no se publica como descarga.

El repositorio usa Dependabot para revisar semanalmente las versiones de npm y de las GitHub Actions. CI también ejecuta `npm audit --audit-level=high` antes de construir el paquete.

## Estado

Versión 0.7.0: menú de configuración avanzada, controles y físicas personalizables, perfiles gráficos, opciones de interfaz y accesibilidad, preferencias persistentes y paquete ZIP de Windows.
