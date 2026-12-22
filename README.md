# Bloque Vivo — Sandbox 2D

Juego web 2D de exploración y construcción en un mundo de bloques. El objetivo del proyecto es pulir el movimiento, las interacciones y la estabilidad antes de añadir sistemas grandes.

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

### HTML portátil de un solo archivo

```bash
npm run build:portable
npm run verify:portable
```

El resultado es `dist/Bloque-Vivo-Portable.html`: contiene JavaScript y CSS dentro del propio HTML y no requiere servidor, Node.js, npm ni recursos de terceros para cargar. Puedes abrirlo con doble clic en un navegador moderno. La release ofrece ese HTML también como descarga individual, además del ZIP de Windows.

**Guardado:** los navegadores no gestionan de forma idéntica el almacenamiento local de páginas abiertas mediante `file://`. Para una persistencia más fiable, utiliza `Play-Bloque-Vivo.bat`, que abre la versión web mediante un servidor local.

## Compilación y controles

`npm run check` compila el juego, genera el HTML portátil y comprueba que no queden referencias a recursos remotos. GitHub Actions ejecuta estas mismas comprobaciones en cada actualización de rama y Pull Request.

El empaquetador de release comprueba que el ZIP incluya el launcher y sus recursos web, analiza la sintaxis del PowerShell que incluye, verifica que el HTML portátil no dependa de recursos separados y genera sumas SHA-256. La release ofrece el HTML portátil por separado y el ZIP de Windows.

El repositorio usa Dependabot para revisar semanalmente las versiones de npm y de las GitHub Actions. CI también ejecuta `npm audit --audit-level=high` antes de construir el paquete.

## Estado

Preparación de la versión 0.6.0. No se considera publicada hasta que la compilación, la revisión del paquete y la comprobación de la release estén completadas.
