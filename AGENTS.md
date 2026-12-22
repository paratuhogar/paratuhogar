# Academia Para Tu Hogar

Al añadir, cambiar o retirar una función de venta, revisa la experiencia del gestor y del subgestor en la misma entrega. Comprueba los permisos, rótulos, pasos, resultados y posibles errores. Actualiza las lecciones correspondientes de `js/academy-lessons.mjs` y añade una nueva cuando corresponda. Usa el enlace de la cuenta activa. Mantén las prácticas aisladas del carrito, los envíos y los datos reales.

Ejecuta `npm run check:academy`. El informe relaciona archivos con temas que conviene comprobar. Tras revisar los cambios, genera el PDF con `npm run academy:build` y registra solo los archivos comprobados con `npm run academy:review -- ruta/archivo`. La compilación avisa si queda algo pendiente. Comprueba `npm run build:js`, `npm run check:js` y `npm run test:academy`. Incluye la guía, el manifiesto y la revisión en la misma entrega. Consulta [la documentación](docs/guia-gestores/README.md) para más detalles.

## Consumo de Supabase

En cada cambio considera el efecto en tráfico, caché, Edge Functions, archivos y consultas. Para la Academia, sirve archivos estáticos desde la web, conserva el progreso por cuenta en el dispositivo, no precargues vídeos y evita telemetría, sondeos y consultas por cada paso. Las vistas ya existentes pueden realizar sus lecturas habituales. Si se añaden llamadas o datos, indica su coste esperado, cómo se limita y cómo se comprobó. Para informar del consumo real consulta el ciclo activo de la organización en Usage y separa tráfico servido desde caché, transferencia ordinaria, almacenamiento de archivos y disco de PostgreSQL.
