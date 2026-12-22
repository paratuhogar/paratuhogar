# Comprobación de la Academia y la guía descargable

- Comprueba los cambios con el gestor, el subgestor y la vista del cliente. Usa sesiones ficticias. Verifica las funciones restringidas, las comisiones, las referencias de venta y la recuperación ante cortes.
- Sigue el [procedimiento de actualización](README.md). Incluye cualquier guía nueva, el registro de revisión y los recursos generados en la entrega.
- Ejecuta `npm run build:js`, `npm run check:js`, `npm run check:css`, `npm run check:guide`, `npm run test:academy`, `node --test tests/*.test.mjs tests/*.test.cjs` y `git diff --check`. Comprueba la descarga local, la bienvenida y el cambio de cuenta. Repite con WebKit mediante `PTH_WEBKIT=1 node tests/academy-browser.cjs`.
- Revisa el índice del PDF, los enlaces de vuelta, el contenido y la legibilidad de cada página renderizada. Solo se permite material didáctico público sin datos privados. Comprueba que la versión en `guias/gestores.json` identifica los bytes reales del PDF y que no supera 5 MB.
- Publica la aplicación y los archivos de la Academia en la misma entrega autorizada. Verifica el sitio, la versión y el archivo servido. Para revertir, recupera la entrega anterior completa. Para retirar la guía, marca `published` como `false`, cambia `status` a `pending` y retira el PDF de la ruta pública.
