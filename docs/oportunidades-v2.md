# Mis oportunidades

## Activación coordinada

1. Probar primero en una copia de Supabase. Verificar que la función es_admin_boveda(uuid,text) existe y que las cuentas piloto tienen estado activo y credenciales de sesión vigentes. El acceso comprueba el token de sesión, su vigencia y la cuenta. Revisar por separado la exposición de credenciales en gestores y las sesiones que guarda el navegador.
2. Guardar copia de la tabla seguimientos_clientes. Antes del cambio, sincronizar o exportar los cambios locales de la antigua agenda. La nueva caché se separa por identificador y no importa automáticamente datos locales por nombre.
3. Preparar juntos index.html, master.html, js/client-followup.js, js/opportunities-admin.js css/client-followup.css, css/work-support.css, js/internal-assets.js y service-worker.js. En la misma ventana de mantenimiento ejecutar supabase/opportunities-v2.sql y desplegar los cinco archivos. La migración retira el acceso directo de la aplicación anterior. No ejecutar de nuevo el instalador antiguo.
4. Comprobar la cartera con dos cuentas, una venta de prueba y un administrador de Bóveda. Mantener la tabla anterior como archivo. Para identificar las filas sin propietario inequívoco ejecutar en una sesión administrativa la consulta siguiente. Verificar cada identidad antes de asignar manualmente por UUID.

```sql
select s.id, s.gestor
from public.seguimientos_clientes s
where not exists (select 1 from public.pth_op_cards c where c.id=s.id);
```

En caso de fallo suspender nuevas escrituras, conservar fichas y eventos de la versión nueva y reconciliar cambios antes de restaurar una copia. La aplicación antigua no lee los cambios de la nueva. Evitar restablecer las políticas anónimas.

## Uso diario

Entrar en Mis oportunidades y pulsar Empezar a vender. Revisar el mensaje en WhatsApp. Al volver, registrar el resultado o elegir No envié el mensaje. El segundo intento sin respuesta cierra la ficha. Acordar fecha respeta la hora elegida. No volver a contactar excluye el teléfono dentro de la cartera de ese gestor. Historial y ofertas permite preparar el carrito sin enviar el pedido.

Las consultas y solicitudes de precio se registran en Nuevo. La web no lee conversaciones privadas. Los avisos requieren permiso y la página abierta. Las rebajas y reposiciones se detectan al comparar versiones del catálogo vistas en el dispositivo. Las recomendaciones usan la misma categoría y requieren confirmar entrega en el municipio. La posventa se ajusta a dos días tras la entrega en la siguiente sincronización para pedidos identificados con fecha de entrega reciente. Si no hay fecha, se propone verificar la recepción a los siete días. Las importaciones se distribuyen de cinco en cinco.

## Medición

El panel de Bóveda usa 30 días móviles y compara dos semanas de contactos. Cuenta teléfonos distintos con un resultado declarado. Una apertura de WhatsApp no acredita envío. La comisión requiere vincular una entrega que corresponda al gestor y al teléfono, con contacto registrado por el servidor durante los 14 días anteriores a la creación del pedido. La venta se cuenta una sola vez por pedido y se excluye si se cancela. Las comisiones son asociadas, no una medida causal. Los puntos son de reto, no generan saldo ni modifican nómina.

Probar con 10 a 15 gestores durante dos semanas. Medir aperturas, clientes atendidos, entregas y tiempo por tarea. Comparar con el período anterior y entrevistar a quienes abandonaron el flujo antes de ampliar el piloto.

## Pruebas

Desde la raíz ejecutar `node tests/opportunities-v2.cjs` con Chrome, Playwright y @electric-sql/pglite instalados. Usa datos ficticios y reemplaza la apertura externa de WhatsApp.
