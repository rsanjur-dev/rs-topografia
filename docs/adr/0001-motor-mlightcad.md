# ADR 0001 · Motor de dibujo: núcleo de MLightCAD

Fecha: 2026-11-30 · Estado: aceptado (elegido por Ricardo)

## Contexto

Necesitamos un motor CAD en el navegador que funcione en celulares y sirva para un modo simple y uno avanzado sobre el mismo plano.

## Decisión

Usar el núcleo de MLightCAD sin su interfaz (`@mlightcad/cad-simple-viewer` y `@mlightcad/data-model`, MIT) detrás de un adaptador propio, con una interfaz en Svelte para los dos modos. Aprovechar al máximo lo que ya trae: render, selección por clic y recuadro, índice espacial, polilíneas, grips, deshacer, snaps, capas y exportación.

## Consecuencias

- No reimplementamos un CAD.
- Dependemos de un proyecto con un solo mantenedor principal: el adaptador aísla ese riesgo. Plan B: OpenLayers + Maker.js.
- Hay que medir el rendimiento en un Android de gama baja (spike de F0).
