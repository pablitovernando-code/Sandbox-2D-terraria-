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

La partida se guarda en el almacenamiento local del navegador. Los datos no se sincronizan automáticamente entre navegadores ni dispositivos. Usa **Guardar** antes de cerrar si quieres forzar un guardado en ese momento.

## Ejecutar en local

Requiere Node.js 20.19 o posterior.

```bash
npm install
npm run dev
```

Para compilar: `npm run build`.

## Estado

Prototipo 0.5 en desarrollo. Los cambios de mejora se preparan en ramas y Pull Requests para poder revisarlos antes de integrarlos en `main`.


## Integración continua

GitHub Actions ejecuta automáticamente la compilación de producción al actualizar las ramas de trabajo y al abrir o actualizar Pull Requests hacia `main`. La comprobación instala las dependencias con Node.js 22 y ejecuta `npm run build` (TypeScript y Vite). El resultado aparece en la pestaña **Actions** del repositorio y en la Pull Request.
