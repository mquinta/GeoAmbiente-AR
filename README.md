# GeoAmbiente AR · v0.1

[**Código JavaScript**](GeoAmbiente-AR.js) · [English guide](#english-guide) · [Licencia MIT](LICENSE)

Dos herramientas para explorar cambios en la superficie terrestre en Argentina con Google Earth Engine. GeoFlood-AR identifica posibles inundaciones y GeoFire-AR delimita posibles áreas quemadas. Son estimaciones exploratorias. Una detección requiere contraste con observaciones independientes.

## Primer análisis

1. Abrí [GeoAmbiente-AR.js](GeoAmbiente-AR.js) y copiá el archivo completo con **Copy raw file**.
2. Abrí [Earth Engine Code Editor](https://code.earthengine.google.com/) con una cuenta habilitada y un proyecto registrado. Pegá el código en un script nuevo y pulsá **Run**. No requiere recursos privados del autor.
3. Elegí el módulo y un sector. Cada rectángulo representa una muestra local. Para trabajar con tu área, dibujá un polígono o rectángulo en el mapa y seleccioná **Último dibujo**. Para un límite de tu cuenta, sustituí `null` en `var limite` por `ee.FeatureCollection('ID_DEL_ASSET').geometry()`, ejecutá de nuevo y elegí **Límite de código**.
4. Ingresá dos intervalos sin superposición en formato AAAA-MM-DD. El inicio se incluye y el fin se excluye, en UTC. Usá punto decimal para el umbral. Al cambiar de módulo se restauran sus fechas y umbral de ejemplo.
5. Pulsá **Calcular**. En **Layers**, compará Antes, Después y la capa de cambio. Cian indica posible inundación y naranja posible quema. Si faltan escenas, ampliá ambos intervalos. Si la cobertura es baja, revisá la zona común antes de interpretar el resultado.
6. Pulsá **Crear tareas** y abrí **Tasks**. Iniciá cada tarea con **Run** y confirmá los nombres en Drive. Cambialos si repetís una fecha con distintos sectores.

## Pruebas de reproducción

Ejecutá los dos módulos sin cambiar sus valores iniciales. Los resultados son referencias de ejecución en sectores de ejemplo, no cifras oficiales ni mediciones de exactitud.

| Sector | Antes [inicio, fin) | Después [inicio, fin) | Escenas antes / después | Cobertura común | Superficie candidata |
|---|---|---|---:|---:|---:|
| San Antonio de Areco | 2024-01-01 a 2024-02-15 | 2024-03-12 a 2024-04-06 | 4 / 1, descendente 68 | 100 % | 116,2 ha |
| Capilla del Monte | 2024-08-10 a 2024-09-15 | 2024-10-01 a 2024-10-31 | 28 / 24 | 100 % | 881,5 ha |

La cobertura mide la fracción del área con datos en ambos períodos. Una cobertura completa no acredita exactitud. En Areco solo hubo una escena posterior. Las escenas ópticas pueden corresponder a varias teselas de una misma fecha. Se verificaron el cálculo, la visualización y la creación de tareas. La transferencia a Drive quedó sin probar.

## Método y límites

- **GeoFlood-AR** usa [Sentinel-1 GRD](https://developers.google.com/earth-engine/datasets/catalog/COPERNICUS_S1_GRD) en modo IW. Entre las órbitas comunes elige la que maximiza el menor recuento de escenas de ambos períodos. Compara medianas VV en dB. Exige VV inicial superior a −16 dB, final inferior a −16 dB y caída de al menos 3 dB por defecto. Suelos lisos y sombras pueden generar falsos positivos. La vegetación puede ocultar agua.
- **GeoFire-AR** usa [Sentinel-2 SR Harmonized](https://developers.google.com/earth-engine/datasets/catalog/COPERNICUS_S2_SR_HARMONIZED). Conserva clases SCL 2, 4, 5 y 6. Calcula NBR = (B8A − B12) / (B8A + B12) por escena y resta la mediana posterior de la anterior. Exige NBR previo > 0,2 y dNBR ≥ 0,27 por defecto. Sequía, cosechas y sombras pueden imitar cambios por fuego. No detecta focos activos.
- Ambos excluyen de la detección los píxeles con al menos 10 meses de agua en la banda histórica de estacionalidad de [JRC Global Surface Water v1.4](https://developers.google.com/earth-engine/datasets/catalog/JRC_GSW1_4_GlobalSurfaceWater). La referencia histórica puede diferir del agua habitual en la fecha estudiada.
- Suma de áreas por píxel en hectáreas, EPSG:4326 a escala nominal de 20 m. Para zonas grandes dividí el análisis en sectores. Los polígonos de ejemplo no representan cuencas ni regiones completas.

## Archivos de salida

El GeoTIFF contiene cuatro bandas en orden, `antes`, `despues`, `cambio` y `candidato` (1 cumple los criterios, 0 no los cumple, −9999 sin datos). El CSV resume fechas, sector, sensor u órbita, escenas, umbral, escala, superficie total, válida y candidata, y porcentaje de cobertura. Conservá aparte tu geometría personalizada.

## English guide

Copy [the full script](GeoAmbiente-AR.js) into the [Earth Engine Code Editor](https://code.earthengine.google.com/) with a registered project. Click **Run**. Choose GeoFlood-AR for flood screening or GeoFire-AR for burn mapping. Pick a sample rectangle or draw a polygon and select **Último dibujo**. Set two non-overlapping UTC intervals with exclusive end dates. Click **Calcular** and inspect **Layers**. Click **Crear tareas**, then **Run** in **Tasks** for each Drive export.

Flood candidates (cyan) require a same-track median VV drop of at least 3 dB across −16 dB. Burn candidates (orange) require pre-event NBR above 0.2 and a median NBR decrease of at least 0.27. Both exclude historical water present for at least ten months. The table above reports example runs, not validated event sizes. Coverage measures common valid area, not accuracy. Check field evidence, terrain, crops and seasonal change before interpreting results.

The four GeoTIFF bands are before, after, difference and candidate flag (1/0, no data −9999). The CSV includes dates, thresholds, coverage and hectares. Sample rectangles are not official boundaries.

## Colaboración / Contributing

[Reportá un problema](https://github.com/mquinta/GeoAmbiente-AR/issues) con el módulo, sector, fechas, umbral y resultado esperado. Please include reproducible steps and omit private asset IDs. La licencia MIT cubre el código. Los datos conservan las condiciones de sus proveedores.
