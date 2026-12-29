# Venta exitosa y atención posventa

El aviso aparece una vez por cuenta y pedido cuando la entrega está confirmada y la comisión de esa cuenta es positiva. Un pedido en espera de recogida no activa el aviso. Se usa la asignación confirmada en el pedido. El principal puede ver su importe por una venta del equipo, pero el contacto pertenece a la cuenta que hizo la venta. El importe sigue el criterio de Mis comisiones.

## Operación

* La presentación de Posventa aparece una vez por cuenta en el navegador, cuando el catálogo está libre. Está disponible para gestores, subgestores y todos los administradores en «Vender como gestor». Con el rol `administrador`, Mi tienda y ventas abre directamente la presentación de Posventa sin consultar pedidos. Los avisos de venta tienen prioridad.
* Para repetirla, abre Mi tienda y ventas → Posventa → Ver presentación. Volver a Posventa conserva el filtro y los pedidos visibles. Repetir la presentación no consulta Supabase ni modifica el recorrido de la primera venta.
* El aviso agrupa ventas. Al cerrar queda disponible el trabajo sin atender. También se entra por Mi tienda y ventas → Posventa junto a Copiar enlace, desde Hoy o desde Testimonios.
* La invitación usa el enlace corto de la cuenta activa. Solo atención sirve para resolver dudas, sin solicitud de difusión. Abrir WhatsApp no demuestra envío. La respuesta se registra al volver. Recordar mañana vence en 24 horas y Aún no responde en 48 horas. Las tareas vencidas vuelven al contador y a Por atender.
* Hay un problema pausa las invitaciones al mismo teléfono y permite reportar una garantía. Se reanudan al marcar resuelta la incidencia. No desea mensajes excluye el número en la agenda de la cuenta.
* Las opiniones y fotos pasan por el formulario de autorización y revisión. Los testimonios registrados requieren coincidencia entre el producto entregado y el catálogo. Revisar también el texto visible de las fotos antes de aprobarlas.
* La tarjeta se dibuja en el dispositivo y solo contiene información de contacto pública y el QR de la tienda. WhatsApp y el menú del sistema dejan el envío final en manos de la persona.

## Despliegue

1. En el proyecto de la tienda, comprobar que existen la agenda v2, el registro de asignaciones confirmadas, la tienda comercial y las capturas de puntos. Aplicar la migración `supabase/migrations/20261229135031_aftercare.sql`. Solo registra entregas o primeras comisiones positivas posteriores a su instalación con asignación verificada. No crea avisos de ventas anteriores.
2. Desplegar las versiones correspondientes de `secure-data` y `sales-hub` conservando la configuración y los secretos del entorno. Confirmar que la captura de ventas por enlace está activa tanto en la función como en la base. La campaña es solo analítica y no cambia el cálculo de puntos o comisiones.
3. Publicar la web con los recursos compilados, el servicio de caché, el manifiesto y la guía. Sin permisos de notificaciones se comprueba al cargar y actualizar el historial. Con avisos de entrega activos, un aviso recibido en primer plano solicita una actualización en la pestaña enfocada.
4. Validar con cuentas de prueba una entrega propia, una recogida del equipo, una corrección y una exclusión. Verificar que el texto de WhatsApp no contiene datos internos. No enviar a teléfonos reales en una prueba.

## Coste e interpretación de las métricas

* Sin temporizador de red, suscripción adicional a Realtime ni nueva Edge Function. El disparador guarda como máximo dos filas por pedido con comisión, sin duplicar la ficha del cliente. Los registros vistos se conservan para evitar repeticiones.
* Con entregas elegibles se consulta una bandeja compacta por sesión y cuando cambia el conjunto de pedidos entregados con comisión positiva. El aviso se confirma mediante una petición por grupo de hasta 500 pedidos, con actualización condicional para varios dispositivos. Los nombres, importes y equipos se toman del historial privado ya leído. Una señal de entrega en primer plano puede provocar una actualización ordinaria de pedidos y saldo.
* Abrir la lista o actualizarla cuesta una consulta con los indicadores. Registrar un resultado cuesta una escritura y solo se solicita sincronización de la agenda si cambió. Los filtros y el cambio de página se resuelven en memoria. La creación del enlace usa el acortador existente, que reutiliza enlaces por destino y cuenta. No se suben tarjetas a Storage.
* La fuente de posventa se registra dentro del evento de visita ya existente. Se añade un incremento diario en la base. Los pedidos se cuentan por captura de venta atribuida al enlace, incluidas las solicitudes pendientes. Los entregados se calculan con el estado actual de esos pedidos. Una compra dividida por proveedor puede producir varios pedidos. Las visitas no equivalen a visitantes únicos ni prueban que el mensaje se reenvió. Los enlaces identifican la tienda y la campaña, nunca al comprador que comparte.
* Las pruebas usan datos locales. Las cifras de consumo son operaciones previstas por el diseño, no mediciones de facturación.

## Comprobaciones locales

```sh
node --test tests/aftercare.test.mjs tests/points-wallet-gateway.test.mjs tests/seller-push.test.mjs
node tests/aftercare-browser.cjs
node tests/gestor-balance-browser.cjs
node tests/personal-qr-browser.cjs
node tests/short-link-checkout-browser.cjs
npm run test:checkout:unit
npm run test:shop
npm run build:js
npm run check:js
npm run test:academy
```
