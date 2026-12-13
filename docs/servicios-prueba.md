# Pedidos de servicio en prueba

La prueba permite registrar un pedido como lo haría un gestor. La cuenta de administración que inicia sesión figura como autora. Solo entran cuentas principales activas con rol `admin`, `administrador` o `superadmin`. Logística, mensajería, gestores y subgestores quedan fuera de esta versión.

## Acceso desde el panel de administración

**Servicios · Prueba** abre el catálogo. **Configurar servicios** abre directamente [Ajustes](https://paratuhogar.org/servicios.html#configuracion) con la sesión del panel. Ambos accesos están reservados a administradores. En la web usa datos ficticios, ya que los pedidos de la prueba compartida se guardan en la base del servidor y son visibles para todos los administradores.

- En **Tarifas**, los campos con la indicación «Manual» se pueden dejar vacíos. Mensajería suma solo los conceptos configurados con los datos disponibles (base, peso y recorrido). En climatización la reparación opcional se estima por equipo. El levantamiento y la revisión solar pueden tener una tarifa por visita. Los pedidos anteriores conservan sus precios.
- En **Comisiones**, cada trabajo empieza «Sin definir». Elige un importe fijo en USD o un porcentaje solo cuando se haya acordado. Puedes quitar una regla volviendo a «Sin definir» y guardando. Guardar reglas no calcula comisiones, genera pagos ni modifica los saldos de los gestores.
- Cada pestaña se guarda por separado. Si otra persona ha cambiado la misma configuración, actualiza los datos y revisa los valores antes de repetir el cambio.

## Cómo abrirla en esta Mac

Desde la raíz de esta copia del proyecto, con las dependencias de desarrollo instaladas, ejecuta `node scripts/service-preview.mjs`. Usa Node 22 o posterior. Abre [Servicios en esta Mac](http://127.0.0.1:8080/servicios.html). Si ya está abierta, usa ese enlace directamente.

Entra con tu cuenta habitual de administrador. La contraseña se envía desde el navegador al servicio de acceso de ParaTuHogar por HTTPS. El servidor local verifica la sesión en cada operación. Hace falta conexión y el puerto 8080 se reserva en la interfaz local para el origen que admite la tienda. La sesión del navegador se limita a la pestaña de prueba.

Usa datos ficticios. Los administradores que entren en esta Mac comparten la misma base temporal. Los pedidos, las tarifas y los cambios de estado se conservan al recargar y se eliminan al detener el servidor local con Ctrl+C. Cierra la sesión al terminar. No hay envío de WhatsApp, cobros, comisiones ni cambios en inventario o transporte real.

## Recorrido sugerido

Al entrar verás **Servicios**. Puedes elegir uno de los ocho accesos con foto o tocar **Ver todos** para consultar los once trabajos por categoría. El signo **+** del aire acondicionado abre el montaje de un split. Si ya rellenaste datos y vuelves a la portada, **Continuar pedido** recupera tu borrador.

1. Abre **Nuevo pedido** y elige **Climatización**. Selecciona desmontaje y montaje de un split de 1,5 T. El precio base propuesto es de 45 USD.
2. Completa los datos de un cliente ficticio y pulsa **Crear pedido de prueba**. Guarda el código SER y cambia el estado a **En valoración**. Para pasar a **Presupuestado**, escribe un importe final acordado. Desde allí puedes marcarlo como programado y después como realizado. Programar aquí solo cambia el estado.
3. En **Ajustes → Tarifas**, cambia el precio de montaje de 1,5 T y guarda. Verifica el nuevo importe con otro pedido. En **Pedidos**, busca el código anterior y comprueba que mantiene su estimado original.
4. En **Sistemas solares**, prueba 4 paneles, 20 m de cable y un inversor de 8,5 kW. Con las tarifas iniciales se muestran 350 USD antes de transporte, jornadas y complejidad. Al cambiar a 5 kW, quedan 150 USD calculados y el inversor por valorar.
5. En **Mensajería**, indica la recogida, la mercancía y la entrega. El pedido queda por valorar. El coste de entrega de un producto de la tienda se calcula por separado.

## Decisiones abiertas

- Falta confirmar el coste del levantamiento, revisión posterior, reparaciones, materiales, complejidad, desplazamiento y jornadas. El dictamen se estima por equipo.
- Los tramos de inversor de 5 a 6 kW inclusive, más de 10 hasta 12 kW inclusive, potencia desconocida y varios inversores requieren revisión. No se ha aplicado descuento por un segundo inversor.
- La casilla de mantenimiento periódico solo registra interés. No se activan suscripciones ni renovaciones.
- Mensajería requiere tarifas por peso y recorrido. La prueba admite presupuesto manual.

## Pruebas antes de publicar

Ejecuta `npm run test:services` con las dependencias del proyecto y Chromium de Playwright. Si tienes WebKit instalado, ejecuta también `PTH_PILOT_BROWSER=webkit node --test tests/service-pilot-browser.mjs`. Se usan cuentas ficticias y PostgreSQL aislado. El recorrido de la web comprueba la sesión compartida con el panel, la creación, la consulta al recargar y la revocación de permisos. Intercepta todas las solicitudes y ejecuta localmente el código de `secure-data`.

El servidor local solo sirve la pantalla de servicios. Los borradores se conservan al cambiar de sección dentro del módulo y se pierden al salir o recargar. Las tarifas guardadas se aplican a los pedidos nuevos. Al volver a un pedido anterior puedes ver el estimado original y el presupuesto acordado.

## Publicación de la prueba privada

1. Aplica la migración `supabase/migrations/20261213212150_service_orders_pilot.sql` en la base elegida. Comprueba que `anon` y `authenticated` carecen de acceso a las tablas y de permiso de ejecución sobre `public.pth_service_pilot(uuid,text,jsonb)`. La función se invoca desde el servidor con `service_role`.
2. Despliega `supabase/functions/secure-data` con los módulos de servicios y conserva la configuración de autenticación existente. Comprueba que un administrador puede consultar las tarifas y que una cuenta de gestor recibe una denegación.
3. Publica la interfaz de la misma versión. Incluye `servicios.html`, los cambios del panel, el servicio de caché, los estilos, las fotos de `assets/services/` y los módulos de JavaScript. La página importa `supabase/functions/secure-data/service-model.mjs` como JavaScript. El servidor temporal de esta Mac queda fuera del despliegue.
4. Abre **Servicios · Prueba** desde el panel de administración. Registra un pedido ficticio, recarga y verifica que se conserva. Comprueba el rechazo por enlace directo sin sesión y con una cuenta de gestor, logística o subgestor. Revisa también el cierre de sesión entre pestañas.

En la web, los pedidos de prueba permanecen en tablas independientes. Usa datos ficticios y acuerda cuándo eliminarlos. Para suspender la prueba, desactiva la operación `service_pilot` restaurando la versión anterior de la función y retira la interfaz. Ocultar el enlace por sí solo deja disponible la operación del servidor.
