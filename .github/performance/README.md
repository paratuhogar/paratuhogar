# Velocidad móvil

En GitHub, abre **Actions → Velocidad móvil** y elige la actualización. El resumen muestra las medianas y los objetivos. Para repetir una medición usa **Run workflow**. Los cambios automáticos de fichas y miniaturas ejecutan la misma prueba dentro de su flujo cuando publican un commit. El resumen identifica la revisión medida.

El archivo descargable `velocidad-movil-…` se conserva 14 días. Descomprímelo y abre `sitespeed/index.html` o los tres archivos `lighthouse-*.report.html`. `resumen.json` contiene las medianas y el resultado de cada comprobación.

El servidor de pruebas sirve los archivos de la revisión con gzip y redirige las consultas a una réplica local con 134 productos sintéticos y fotos del repositorio. Cada perfil hace tres cargas independientes. La medición de laboratorio excluye el alojamiento público y los tiempos reales de Supabase y del operador móvil.

- Sitespeed.io aplica a la pestaña de Chrome 256 kb/s de bajada, 128 kb/s de subida, 450 ms de latencia y ahorro de datos. Exige que el buscador, los precios confirmados y todas las miniaturas visibles de la primera pantalla aparezcan en 5 segundos o menos. Solo cuenta fotos decodificadas. Excluye los datos guardados y comprueba que la transferencia estuvo limitada.
- Lighthouse usa su perfil móvil simulado, con fotos. Se comprueba que aparezca una ficha en cada carga, además de revisar puntuación, LCP, CLS, bloqueo y peso total.

Los límites iniciales están en `summary.mjs`. La comprobación falla si falta una muestra, si no se renderiza el catálogo o si la mediana queda fuera de un objetivo. No modifica la publicación de GitHub Pages. No se instala código de medición en los teléfonos de los visitantes.

Para ejecutar las pruebas del lector basta con Node 24 y `node --test .github/performance/summary.test.mjs`. Para repetir la medición completa, prepara las versiones fijadas en `../workflows/mobile-performance.yml` y coloca ambos ejecutables en PATH. Define CHROME_PATH y CHROMEDRIVER_PATH con rutas a versiones compatibles. Desde una copia limpia de la raíz ejecuta `node .github/performance/run.mjs` y luego `node .github/performance/summary.mjs`.
