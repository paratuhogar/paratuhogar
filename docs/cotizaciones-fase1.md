# Cotizaciones interactivas

La vista sigue en Mi tienda y ventas → Cotizar y compartir. Un gestor o subgestor puede calcular el traslado sin publicar el reparto. Solo «Incluir la zona» guarda municipio y localidad en el enlace. Cualquier persona que lo reciba verá esos datos. El título también es público. No incluir información personal. La cotización no reserva existencias ni fija precios.

## Preparar una publicación

1. Aplicar supabase/migrations/20261226154502_quote_zone.sql primero en una copia de la base que tenga las migraciones previas y el tarifario. Comprobar que pth_shop_action coincide con la definición anterior del repositorio. La migración sustituye esa función, conserva sus permisos y amplía private.shop_sets.
2. Actualizar la función sales-hub y después los archivos web, incluidos los dos módulos quote-*.mjs, el programa compilado, la guía y el service worker. Una función antigua puede descartar la zona. Publicar solo tras validar la combinación completa.
3. Probar con gestor y subgestor, enlace nuevo y antiguo, zona optativa y tarifa retirada. Comprobar cantidades, recogida, gratuitos y productos agotados. Verificar contacto del comercial y que no se crea pedido hasta confirmar en el proceso habitual.
4. Si hay que retirar la interfaz, restaurar los recursos anteriores juntos y mantener el campo nullable y la función compatible. No borrar selecciones.

## Límites y siguientes etapas

- quote-estimate.mjs utiliza el cálculo compartido del checkout ordinario y precios de catálogo. Cupones, exprés y comprobación definitiva siguen en el pedido.
- quote-review.mjs trabaja sobre una copia local. Un cambio detectado en los importes del catálogo cargado exige revisar otra vez. Sin sondeo, un cambio remoto puede conocerse solo en la validación del pedido.
- La asociación opcional de la cotización al ticket sigue las filas aceptadas mientras permanezcan en el carrito de esa página. Navegar al catálogo completo no elimina la asociación. Recargar o recuperar un borrador puede perder esa señal. No cambia el propietario de la venta ni la liquidación.
- Las consultas utilizan el contacto verificado y el mensaje editable. No se guardan como solicitudes individuales ni se interpreta una apertura de WhatsApp como envío. Para una futura bandeja de solicitudes, exigir consentimiento y comprobar la propiedad de la selección en el servidor.
- No hay una llamada nueva por fila ni escrituras al modificar la selección. Se reutilizan set, mine y shop. El tarifario se carga si falta y se valida en PostgreSQL al guardar con zona. El consumo real de producción no se midió.

## Reproducir localmente

Con las dependencias del proyecto y Chromium disponibles, ejecutar npm run build:js, npm run check:js, npm run test:shop y npm run test:academy. La tienda de demostración usa npm run preview:shop con datos ficticios.
