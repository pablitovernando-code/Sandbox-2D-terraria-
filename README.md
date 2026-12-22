# Bloque Vivo — Sandbox 2D

Prototipo web original de exploración y construcción en un mundo de bloques. El objetivo es pulir primero el movimiento, las interacciones y la estabilidad antes de añadir sistemas grandes.

## Qué incluye

- Mundo procedural con terreno, cuevas, pequeños bosques y vetas de cristal de eco.
- Movimiento lateral con aceleración, salto, gravedad y cámara suave.
- Simulación física a pasos fijos para mantener un comportamiento más consistente con distintas tasas de fotogramas.
- Minería y colocación de bloques dentro del alcance del jugador.
- Inventario, seis ranuras rápidas y selección con teclado o pantalla táctil.
- Ciclo visual de día y noche.
- Controles táctiles y modo de pantalla completa.
- Guardado local automático y guardado manual en el navegador.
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

## Guardado

La partida se guarda en el almacenamiento local del navegador. Los datos no se sincronizan automáticamente entre navegadores ni dispositivos. Usa **Guardar** antes de cerrar si quieres forzar un guardado en ese momento. Desde **Inventario** puedes exportar una copia JSON de tu mundo e importarla en otro navegador o en la versión portátil. La importación valida el archivo antes de sustituir la partida actual.

## Ejecutar en local

Requiere Node.js 20.19 o posterior.

```bash
npm install
npm run dev
```

Para compilar la versión web normal: `npm run build`.

### HTML portátil de un solo archivo

También se puede generar una versión autocontenida:

```bash
npm run build:portable
npm run verify:portable
```

El resultado es `dist/Bloque-Vivo-Portable.html`: contiene el JavaScript y CSS del juego dentro del propio HTML y no necesita Node.js, npm ni un servidor para abrirse. Puedes abrirlo con doble clic en un navegador moderno.

**Nota sobre el guardado:** los navegadores no gestionan de forma idéntica el almacenamiento local de páginas abiertas mediante `file://`. Para la opción más fiable de guardado automático, utiliza `Play-Bloque-Vivo.bat`, que abre la versión web mediante un servidor local.

## Estado

Prototipo 0.5 en desarrollo. Los cambios de mejora se preparan en ramas y Pull Requests para poder revisarlos antes de integrarlos en `main`.

## Integración continua

GitHub Actions ejecuta la compilación de producción con Node.js 22. También genera y comprueba el HTML portátil para detectar si quedan referencias a JavaScript o CSS externos. El resultado aparece en la pestaña **Actions** del repositorio y en la Pull Request.
