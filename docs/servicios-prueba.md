# Servicios de ParaTuHogar

## Accesos

- **Cliente directo**. En la portada de la tienda, **[Solicitar servicios](https://paratuhogar.org/servicios.html#cliente)** muestra los trabajos publicados sin exigir una cuenta. El cliente confirma el envío, obtiene una referencia SRV y puede avisar a Eli por WhatsApp. En Logística aparece como **Cliente directo**. El mensaje y el comprobante omiten los datos internos. Estos pedidos no generan comisión ni dan acceso al historial.
- **Administrador en modo de ventas**. En **Vender como gestor → [Solicitar servicios](https://paratuhogar.org/servicios.html#gestion) → Nuevo pedido**, usa tu sesión habitual. El pedido queda a tu nombre, con la comisión publicada. **Mis pedidos** muestra solo tus ventas y tu saldo. Para operar sobre todos los pedidos vuelve al panel de administración y abre **Logística → Servicios**.
- **Gestor**. Abre **Solicitar servicios → Nuevo pedido** en la barra del catálogo.

Los gestores principales activos entran por el botón rojo **Servicios en construcción**, junto a **Catálogo**. Antes del lanzamiento pueden explorar los once trabajos, abrir **Simular pedido**, probar el formulario con datos de ejemplo y calcular el estimado con las tarifas guardadas. La simulación se queda en la pestaña. El envío está bloqueado tanto en pantalla como en el servidor. Los pedidos anteriores se mantienen en **Mis pedidos**. Cuando se publique al menos un trabajo, el acceso se llamará **Solicitar servicios**. Los subgestores no participan en este flujo.

## Configuración y lanzamiento

En administración, **[Configurar servicios](https://paratuhogar.org/servicios.html#configuracion)** reúne las tres pestañas siguientes.

1. En **Tarifas**, comprueba los precios en USD. Los campos opcionales vacíos quedan para valoración manual. En mensajería se suman la base y los conceptos disponibles de peso y distancia. Guardar aplica los nuevos precios a las siguientes solicitudes.
2. En **Comisiones**, elige un importe fijo en USD por pedido o un porcentaje del importe final cobrado por el servicio. Deja los demás trabajos «Sin definir». Guarda las reglas para preparar el lanzamiento. Este paso no abre los pedidos.
3. En **Lanzamiento**, compara las reglas guardadas con las vigentes. Un superadministrador puede pulsar **Lanzar servicios** y confirmar. Solo se abre el envío de trabajos con comisión publicada. Los demás siguen disponibles para simular. Un formulario abierto comprueba los cambios al volver a la pestaña y cada minuto mientras está visible. El gestor debe confirmar el envío de cada pedido real. Para cambiar o quitar comisiones, guarda las reglas y vuelve a **Lanzamiento → Publicar cambios**. Para cerrar todas las nuevas solicitudes usa **Pausar servicios**. Los pedidos ya enviados conservan su estimado y su comisión.

## Refrigeración y climatización

Al solicitar mantenimiento, dictamen o reparación, elige **Tipo de equipo**. Los splits conservan la tarifa por toneladas. Para neveras, refrigeradores, congeladores y otros equipos de refrigeración indica la cantidad y, si la conoces, la marca y el modelo. En **Tarifas** hay un precio independiente de mantenimiento por equipo de refrigeración. Si se deja vacío, se confirma con el técnico. El montaje y desmontaje siguen siendo para splits.

## Instalación solar

- En **Tarifas → Instalación de baterías**, escribe el límite superior en kWh y el suplemento en USD por batería. Usa **Añadir tramo** para incorporar hasta ocho límites crecientes. Se aplica el primer límite que cubra la capacidad individual. Si una batería queda fuera de los tramos, se muestra **Por valorar**. El número de baterías multiplica el precio unitario. Los importes de los pedidos existentes se conservan.
- En **Duración y transporte** se ajusta cuántos paneles, inversores y baterías se instalan por jornada. La previsión inicial es de nueve paneles al día y una jornada compartida por un inversor y una batería. Se redondean los días de paneles hacia arriba y se suma el mayor de los tiempos de inversores y baterías. Así, 18 paneles, un inversor y una batería requieren unos tres días. El cliente y el gestor ven el plazo calculado.
- En **Datos del cliente**, elige el **Municipio** y después el **Reparto** de la lista de la tienda. Si cambias el municipio, vuelve a elegir el reparto. Cada jornada suma el precio vigente de mensajería de un **equipo mediano** para ese reparto. Si falta la tarifa, el estimado queda pendiente de valoración. El cliente ve el total con el traslado incluido. El gestor y Logística pueden consultar el desglose.
- En las solicitudes solares se omite la fecha preferida. La duración es aproximada y el instalador coordina la fecha según su disponibilidad. Los pedidos anteriores conservan sus datos.
- En el simulador local aislado no hay conexión con la tabla de mensajería de la tienda. Las pruebas de integración utilizan tarifas de ejemplo.

## Operación y cobro

1. El gestor elige un trabajo, revisa el estimado y la comisión, completa los datos del cliente y pulsa **Solicitar servicio → Enviar solicitud**. La web registra la solicitud con un código SRV. Una vez confirmada, se abre el chat de Eli en el WhatsApp de la tienda con el código, los datos del cliente, los detalles técnicos, el importe y la comisión. Si es porcentual, el monto estimado depende del presupuesto y se indica cuando hay una base de cálculo.
2. El gestor pulsa **Enviar** en WhatsApp. Si se cerró o bloqueó el chat, puede volver a **Mis pedidos**, abrir la solicitud y pulsar **Abrir WhatsApp de Eli**. El mensaje se prepara de nuevo con las condiciones del mismo pedido mientras siga abierto. La web conserva el pedido aunque no se envíe el mensaje.
3. Las cuentas de administración abren **Logística → Servicios**. **Equipos** conserva la lista de productos y sus filtros. **Servicios** permite buscar por código, cliente, teléfono, municipio, reparto o gestor y filtrar por servicio y estado. **Actualizar** trae las solicitudes recientes. Se puede seguir trabajando durante una pausa. El rol restringido de logística conserva su acceso a equipos. Los pedidos de clientes directos se presupuestan, programan y cierran con el mismo procedimiento. Se identifican en la columna **Origen y comisión**.
4. Abre la solicitud para ver los datos del trabajo, registrar el presupuesto acordado y marcarlo como programado. Para corregir el presupuesto vuelve a **En valoración** antes de programar de nuevo.
5. Cuando el servicio se haya realizado y el cliente haya pagado, confirma **Realizado y cobrado** por el importe presupuestado. En ventas de gestores, incluidos administradores que venden desde su propia sesión, se acredita la comisión sobre el importe cobrado o la cuantía fija publicada. Cancelar antes de terminar no genera comisión.
6. El gestor abre **Mis pedidos**, selecciona un trabajo con comisión disponible, elige efectivo en USD o transferencia en CUP y pulsa **Solicitar cobro**. Se admite una solicitud por trabajo de miércoles a lunes, hora de La Habana. Si se rechaza, puede volver a pedirla. El saldo de servicios se muestra separado del de productos.
7. La solicitud entra en **Solicitudes de cobro** con referencia SRV y se liquida mediante el procedimiento habitual, incluidos los ajustes de nómina. La pausa de nuevas solicitudes de servicio no interrumpe estos cobros.

## Entorno de prueba local

### Cómo abrir la prueba en esta Mac

Desde la raíz de esta copia del proyecto, con las dependencias de desarrollo instaladas, ejecuta `node scripts/service-preview.mjs`. Usa Node 22 o posterior. Abre [Servicios en esta Mac](http://127.0.0.1:8080/servicios.html). Si ya está abierta, usa ese enlace directamente.

Entra con tu cuenta habitual de administrador. La contraseña se envía desde el navegador al servicio de acceso de ParaTuHogar por HTTPS. El servidor local verifica la sesión en cada operación. Hace falta conexión y el puerto 8080 se reserva en la interfaz local para el origen que admite la tienda. La sesión del navegador se limita a la pestaña de prueba.

Usa datos ficticios. Los administradores que entren en esta Mac comparten la misma base temporal. Los pedidos, las tarifas y los cambios de estado se conservan al recargar y se eliminan al detener el servidor local con Ctrl+C. Cierra la sesión al terminar. No hay envío de WhatsApp, cobros, comisiones ni cambios en inventario o transporte real.

### Recorrido local sugerido

Al entrar verás **Servicios**. Puedes elegir uno de los ocho accesos con foto o tocar **Ver todos** para consultar los once trabajos por categoría. El signo **+** del aire acondicionado abre el montaje de un split. Si ya rellenaste datos y vuelves a la portada, **Continuar pedido** recupera tu borrador.

1. Abre **Nuevo pedido** y elige **Refrigeración y climatización**. Selecciona desmontaje y montaje de un split de 1,5 T. El precio base propuesto es de 45 USD.
2. Completa los datos de un cliente ficticio y pulsa **Crear pedido de prueba**. Guarda el código SER y cambia el estado a **En valoración**. Para pasar a **Presupuestado**, escribe un importe final acordado. Desde allí puedes marcarlo como programado y después como realizado. Programar aquí solo cambia el estado.
3. En **Ajustes → Tarifas**, cambia el precio de montaje de 1,5 T y guarda. Verifica el nuevo importe con otro pedido. En **Pedidos**, busca el código anterior y comprueba que mantiene su estimado original.
4. En **Sistemas solares**, comprueba el suplemento en **Tarifas → Instalación del inversor**. Con los valores iniciales, cuatro paneles a 35 USD y un inversor de 3 kW a 150 USD suman 290 USD. Al elegir dos inversores se añaden 50 USD y el total pasa a 340 USD, antes del cable y otros extras. También puedes probar 4 paneles, 20 m de cable y un inversor de 8,5 kW. Con las tarifas iniciales se muestran 350 USD antes de transporte, jornadas y complejidad. Al cambiar a 5 kW, quedan 150 USD calculados y el inversor por valorar.
5. En **Mensajería**, indica la recogida, la mercancía y la entrega. El pedido queda por valorar. El coste de entrega de un producto de la tienda se calcula por separado.

## Decisiones abiertas

- Falta confirmar el coste del levantamiento, revisión posterior, reparaciones, materiales y complejidad. La tarifa de transporte solar se calcula automáticamente con la tabla de mensajería. El dictamen se estima por equipo.
- Los tramos de 5 a 6 kW inclusive y más de 10 hasta 12 kW inclusive quedan por valorar hasta guardar su tarifa en **Configuración**. Cuando falta la potencia, el resumen muestra el inversor pendiente y suma únicamente los conceptos conocidos.
- La casilla de mantenimiento periódico solo registra interés. No se activan suscripciones ni renovaciones.
- Mensajería requiere tarifas por peso y recorrido. La prueba admite presupuesto manual.

## Pruebas antes de publicar

Ejecuta `npm run test:services` con las dependencias del proyecto y Chromium de Playwright. Si tienes WebKit instalado, ejecuta también `PTH_PILOT_BROWSER=webkit node --test tests/service-pilot-browser.mjs`. Se usan cuentas ficticias y PostgreSQL aislado. El recorrido de la web comprueba sesión, permisos, publicación, pausa, solicitudes, acreditación y cobro. Intercepta el WhatsApp de la tienda sin enviar mensajes y comprueba la recuperación de ventanas bloqueadas, el acceso a Logística y el cambio de estados. Ejecuta localmente el código de `secure-data`.

El servidor local solo sirve la pantalla de servicios. Los borradores se conservan al cambiar de sección dentro del módulo y se pierden al salir o recargar. Las tarifas guardadas se aplican a los pedidos nuevos. Al volver a un pedido anterior puedes ver el estimado original y el presupuesto acordado.

## Despliegue técnico

Aplica las migraciones de nómina y después `20261213212150_service_orders_pilot.sql`, `20261213220811_service_launch.sql`, `20261213234636_service_preview_rates.sql` y `20261214093800_service_direct_requests.sql`. Despliega `secure-data` manteniendo la autenticación de la tienda y actualiza juntos los archivos de interfaz y caché. Comprueba que las funciones `pth_service_pilot` y `pth_services` solo se ejecutan desde el servidor. Los roles `anon` y `authenticated` carecen de acceso directo. La actualización conserva las comisiones y la publicación existentes. El catálogo público omite las reglas y los precios de trabajos inactivos. El servidor limita las solicitudes directas en diez minutos a cinco por teléfono y veinticinco por red de origen. Los reintentos del mismo pedido conservan su código.

Los pedidos antiguos de prueba permanecen en `pth_service_pilot.orders`. Las solicitudes reales usan `pth_service_pilot.requests`. El despliegue técnico no publica comisiones. El lanzamiento comercial se hace desde el panel.
