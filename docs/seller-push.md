# Avisos opcionales para gestores

En **Mi perfil → Avisos** se eligen los temas de este navegador. Al pulsar **Activar avisos** se pide el permiso del sistema. **Probar aviso** es una prueba explícita incluso durante el horario de silencio. El navegador puede bloquear o retrasar la entrega. Cuando el permiso ya está concedido, la cuenta igualmente debe activar el dispositivo.

- Las ventas llegan por el identificador de la cuenta registrado en la compra. Se agrupan las partes de un pedido dividido entre proveedores. No se usan nombres para asignar ventas o comisiones.
- Las entregas y sus comisiones se comprueban al constar la entrega. Para indicar disponibilidad se excluyen los pagos realizados y las solicitudes pendientes o en proceso. También hay avisos de solicitudes pagadas.
- El inventario se resume a la hora en punto y a la media hora, solo cuando hay novedades. Se usa el estado más reciente por producto para altas, reposiciones, bajas, reducciones de precio y aumentos de comisión. En una reposición, el aviso de interesados sustituye al general cuando hay coincidencia del producto en los seguimientos y el nombre de la cuenta es único.
- Las ventas y los cobros se revisan cada minuto y tienen prioridad alta. Si coinciden con un resumen, se envía un solo aviso encabezado por la venta. Un resumen de catálogo reemplaza al anterior en la bandeja del mismo navegador. El historial sigue disponible en el perfil.
- El silencio se aplica por defecto de 22 a 8 en America/Havana. La consulta periódica recoge cambios de las últimas 24 horas posteriores a la activación. Modificar la selección de temas descarta envíos pendientes y reinicia esa fecha.
- El aviso contiene categorías fijas y una referencia aleatoria. Al tocarlo se abre el perfil. El historial muestra los últimos 12 grupos enviados en los siete días anteriores para la sesión. Desactivar el dispositivo elimina sus datos e historial. La baja de la sesión elimina la suscripción del servidor. El servicio vuelve a verificar el acceso antes de enviar.

## Operación

La función seller-push utiliza la misma configuración de Web Push que la administrativa. Autentica la sesión opaca de la tienda con un resumen SHA-256, y exige la credencial privada del programador para el despacho. No registrar cabeceras, claves, suscripciones ni cuerpos de las solicitudes. La operación health sin Origin solo devuelve la disponibilidad. La configuración pública para el navegador exige una sesión válida.

Las migraciones seller_push, seller_push_schedule y seller_push_catalog_digest se aplican en ese orden, con la función instalada y configurada antes de programar el despacho. El proceso pth-seller-push-dispatch revisa la cola cada minuto fuera del flujo de pedidos. No hace solicitudes HTTP sin trabajo. Se retiran suscripciones caducadas por 404 o 410 y se reintentan fallos temporales hasta seis intentos, durante dos horas. Para pausar solo estos avisos se puede desactivar este trabajo desde Cron en Supabase. No se debe cambiar la configuración compartida con administración.

## Verificación local

Usar el entorno de pruebas del proyecto con Playwright y PostgreSQL aislado.

```sh
node --test tests/seller-push.test.mjs tests/seller-push-db.cjs tests/seller-push-browser.cjs
npm run test:checkout:unit
npm run test:checkout:browser
node --test tests/pagespeed-followthrough-browser.cjs
node tests/seller-connectivity-browser.cjs
```

Las pruebas sustituyen el proveedor y los permisos. Para confirmar la entrega real en un dispositivo, su titular debe activarlo y pulsar **Probar aviso**.
