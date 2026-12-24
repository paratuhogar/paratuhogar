# Recompensas de gestores

## Preparación del despliegue

1. En un entorno de pruebas con las migraciones de puntos, cobros y Magic Studio, aplicar `20261223231449_rewards_center.sql` y después `20261223234621_rewards_push.sql` con el sistema de avisos de vendedores instalado. Comprobar que se conservan las capturas, reglas y movimientos existentes.
2. Actualizar `seller-push` para aceptar el tema opcional de puntos. Desplegar `secure-data` con `rewards.mjs` y los indicadores de puntos y cobros que ya usa la tienda. Mantener la configuración de efectivo independiente de los premios. La web necesita la migración y la función antes de habilitar los nuevos controles.
3. Publicar los archivos de la web, el worker y la Academia juntos. Probar con un gestor, un subgestor y Administración. Comprobar también la navegación pública.
4. En **Puntos de gestores → Recompensas → Reglas**, revisar con Administración las condiciones comerciales. Antes de abrir reservas, indicar el presupuesto trimestral en USD, crear los premios, comprobar existencias y fijar la ventana de canje dentro de un mismo trimestre.

## Condiciones y decisiones

- Cada unidad aporta 1, 2 o 3 puntos según su tamaño, salvo regla de producto. Se conserva la venta referida con entrega y conciliación como condición inicial. Los pedidos ya registrados conservan sus condiciones. Los manuales y directos con vendedor, la validación solo con entrega y el doble para el gestor principal se habilitan para pedidos nuevos. El subgestor conserva su crédito base.
- Las visitas empiezan en pausa. Definir el valor por 200 visitas antes de activarlas. Una interacción del cliente en la tienda referida cuenta una vez por origen de red, cuenta y día de Cuba, hasta cinco cuentas por origen y día. El control reduce duplicados y puede agrupar clientes de una misma red. El contador conserva el remanente. La atribución de clientes y las comisiones siguen su propio proceso.
- El valor inicial del contenido es 10 puntos. Con límite mensual 0 los envíos están cerrados. El límite también acota los envíos simultáneos pendientes. Revisar enlace, autoría y datos de contacto antes de aprobar. Solo destacar publicaciones autorizadas. Las ideas se revisan internamente. No hay publicación automática en redes sociales.
- El bono de conversión comienza en 0. Administración indica la referencia o el UUID del pedido y registra evidencia. La venta referida debe estar validada y corresponder al mismo titular. Desde Magic Studio se exige además la atribución del enlace. Una compra repartida entre varios proveedores admite un solo bono de conversión.
- Los retos se calculan sobre compras distintas del programa, por fecha de creación de la compra o contenido. La primera venta se refiere a la primera venta válida del programa. La conversión usa compras referidas validadas sobre pedidos referidos con un mínimo de cinco. El crecimiento compara con el período contiguo de igual duración. El concurso usa contenidos destacados. Hay 30 días para reclamar tras el cierre, por orden de solicitud hasta agotar cupos. El premio es un reconocimiento independiente una vez adjudicado.
- Las fechas se interpretan en La Habana. Los puntos sobrantes se conservan. Las metas no apartan inventario. Las reservas comparten saldo con los cobros. Preparar y confirmar la entrega desde **Entregas**. El gestor puede cancelar una reserva antes de que esté lista. Administración registra el motivo si cancela. Si se revierte una venta se ajustan los créditos asociados y, al consultar el saldo, se liberan reservas sin respaldo, empezando por la más reciente. Los pagos en curso y los equipos ya entregados requieren revisión si existe un déficit.

## Actividad y control

- En **Mis puntos → Actividad** se puede filtrar y buscar por referencia en los movimientos, pedidos por validar, envíos, canjes, reclamaciones y avisos. La lista personal devuelve 30 filas por página y una extra para navegar. El resumen incluye accesos a los listados completos.
- En **Recompensas → Reclamaciones**, abrir la cuenta, revisar los hechos y usar los controles de reconocimiento o reverso cuando corresponda. Responder la reclamación registra la resolución y avisa al titular. No otorga créditos. El bono por venta de contenido se registra exclusivamente tras revisión administrativa.
- Los avisos privados aparecen al cargar el saldo o el centro. **Mi perfil → Avisos** permite activar un aviso genérico por dispositivo. Se mantienen horarios, permisos, controles de sesión y bajas existentes. El trabajo programado de avisos aprovecha la cola existente. No hay sondeos nuevos.
- El ranking de puntos usa el trimestre natural en Cuba, créditos positivos sin reverso y alias trimestrales. Las insignias son informativas. El ranking de entregas sigue separado. La recomendación de productos parte del catálogo de la cuenta, las ventas validadas en los últimos 90 días, las unidades necesarias para la meta y la comisión. La simulación del carrito es local y no altera el pedido.
- En **Reglas → Previsión de costos**, los compromisos incluyen los cobros pendientes y los costos de las reservas abiertas. La proyección incorpora un porcentaje de los USD que se podrían cobrar ahora, calculados por cuenta. Los equipos aún sin reservar se controlan con el presupuesto del trimestre. El límite se vuelve a comprobar dentro de la reserva.

## Pausa y verificación

Desactivar las opciones para ventas futuras, poner bonos y límites en cero y pausar retos y premios si corresponde. Conservar los registros y atender las reservas existentes. No retirar la función de saldo compartido mientras existan canjes. Si se revierte la interfaz, mantener la migración y el historial.

Ejecutar `npm run test:rewards`, las pruebas de cartera y efectivo y `npm run test:academy`. Las pruebas usan datos sintéticos, PostgreSQL temporal y navegadores locales. El PDF está en `guias/guia-gestores.pdf` y el recorrido de premios en `assets/academia/puntos.mp4`. El recorrido de reclamaciones está en `assets/academia/actividad.mp4`.

## Consumo adicional previsto

- Se solicita un resumen privado con reglas, saldo y meta por sesión activa, reutilizable cinco minutos. Se vuelve a comprobar al recuperar el foco tras vencer la caché. Cada apertura del centro agrega una lectura. Los cambios actualizan las vistas afectadas.
- Resultados obtiene los puntos del historial en una lectura por cuenta con caché de cinco minutos. Ordenar o cambiar el período trabaja sobre la copia en memoria. Sin sondeo ni solicitudes por ficha.
- La primera interacción con un enlace de referido puede generar una llamada a la función. El navegador evita repetirla para ese referido durante 30 minutos por pestaña. La base registra solo un seudónimo diario y limpia los días anteriores a los dos previos durante nuevas visitas válidas. No se guardan archivos de video en Supabase.
- El historial y la moderación crecen con las operaciones. Las listas administrativas traen 30 filas y una adicional para detectar otra página. En la Academia los materiales son estáticos y el progreso es local. Estos límites se comprueban con pruebas e inspección del código. No representan mediciones de facturación.
