# Inversiones de Para Tu Hogar

## Administración

La Bóveda muestra el enlace solo tras verificar la sesión en el servidor. Las
dos cuentas invitadas deben ser principales, activas y de rol superadmin.
La página abre el resumen. Debajo de la barra de navegación, el botón azul
**Abrir panel de gestión** permite gestionar compras en USD. En el panel,
**Volver al resumen** devuelve a la consulta de inversiones.

- En Productos se crea cada lote con su primer producto y su fecha de inicio
  en La Habana. Se pueden añadir artículos físicos o vincular referencias del
  catálogo. Un producto web no puede tener dos ventanas de pedido superpuestas.
  El cambio de costo recalcula el margen de esa compra. Fijar un precio solo
  cambia la proyección de unidades libres. Nunca modifica el catálogo.
- En Aportes se introduce el total acumulado y recibido de cada persona por
  lote, además del transporte. Se pueden registrar participantes nuevos.
  Cuando no hay aportes aún, queda pendiente el reparto.
- En Venta física se anota una entrega cobrada que no tenga pedido web. Se
  indica fecha, cantidad, precio y comisión por unidad. Una anulación requiere
  motivo y conserva el registro. Si luego se carga la misma venta en la web,
  anular el registro físico para evitar duplicaciones.
- En Accesos se puede generar, renovar o revocar un código para un participante
  con aporte. Cada emisión se confirma expresamente. El código aparece una vez.
  Al cerrar u ocultar la página se borra de la vista. Si se pierde, renovarlo.

El panel guarda los cambios en la base de datos de la web. No sincroniza la
hoja externa ni crea cobros, pagos, pedidos o movimientos del inventario general.
La primera versión parte del plan privado de la función. Cada cambio añade una
revisión con actor, operación y fecha. El número de revisión es único y protege
contra repeticiones y cambios concurrentes. Si aparece un conflicto o hay un
corte de red, actualizar y verificar el último estado antes de repetir.

## Consulta individual

La dirección pública de entrada es `/inversiones.html#consulta`. Funciona sin
sesión de gestor y no da acceso a la Bóveda. Entregar el código por separado
en privado. Cualquier persona que lo conozca puede ver ese resumen. El servidor
recibe el código solo por POST, guarda su huella y comprueba su vigencia en cada
apertura. Caduca a los 30 días. Renovar, revocar o retirar todos los aportes
impide nuevas consultas. Las vistas abiertas duran hasta 15 minutos. El
documento solo contiene los importes propios y el avance de los productos en
los lotes con aporte. No devuelve el plan ni los nombres de otros participantes.

## Cálculos

El capital asignado se limita al menor entre costo y aportes de cada lote, en
proporción al aporte individual. No acredita el pago al proveedor. Al no existir
un identificador de lote en los pedidos web, se asocian provisionalmente por
nombre y fecha. Las ventas web de un solo producto en USD conservan el importe
sin mensajería y la comisión registrada. Se distinguen entregas y pedidos en
curso. Los cancelados se excluyen. Los mixtos, incompletos y excesos quedan por
verificar. Las ventas físicas mantienen precio y comisión del registro sin tarifa
web. Los productos completados pasan al historial cuando se ha confirmado cada
venta física y conciliado cada entrega web, sin incidencias.

La estimación reparte el 80 % del margen positivo por lote después de la compra
y comisiones, antes de transporte y tarifa del sistema. El transporte queda
como total informativo del lote, sin cargos automáticos por participante.
Se incluye el escenario de deducir la tarifa antes del reparto.

Las condiciones aparecen en el resumen y en la consulta individual. El corte
ordinario es cada 30 días y pasa a 15 días si se vende el 100 % de la mercancía
del lote. Solo se cuentan entregas web y ventas físicas vigentes. Con incidencias
o sin datos web necesarios se indica que el corte está por confirmar. El plazo
es orientativo y no genera pagos ni fechas automáticas. Si un inversor se retira,
recupera su aporte al venderse toda la mercancía y mantiene su participación en
el último corte. No se calculan pagos exigibles ni se distribuyen pérdidas.

## Despliegue y seguridad

Aplicar las migraciones de inversiones antes de la función. Las revisiones
tienen RLS, denegación directa y solo SELECT e INSERT para el servicio. El
servidor valida la sesión opaca con secure-data y una lista privada de dos
identificadores. Mantener `verify_jwt=false` porque la sesión propia no es JWT.
La verificación de invitado se limita a una consulta sin operaciones de edición.
El cliente no decide el rol, el titular de un código ni la cuenta que edita.

Recuperar el paquete completo de investment-review en un directorio privado.
Conservar su módulo `review.private.mjs` con reviewers, viewerPositions, plan
y assets. Los importes del plan son centavos. Actualizar el resto de los módulos
con el código del repositorio. Nunca publicar el módulo privado en Git ni en
Pages. Desplegar después el cliente estático. No almacenar documentos, códigos
ni datos financieros en caché local. Los resúmenes se sirven en un marco
aislado sin scripts. Los formularios se retiran al ocultar o bloquear la página.

## Tráfico y pruebas

El cambio de vista y el cálculo del plazo no hacen consultas adicionales.
El enlace de Bóveda solo comprueba la autorización. Cada apertura administrativa
llama a la función y valida la sesión, lee la última revisión y hace hasta dos
lecturas de catálogo y pedidos. La consulta individual sustituye la sesión por
la verificación del código. El límite de 500 pedidos evita usar resultados
truncados. Si faltan pedidos se indica y se bloquean altas físicas de referencias
web. No hay sondeos. Los cambios de sección y simulación son locales.

Buscar en el catálogo devuelve hasta 15 coincidencias por petición explícita.
Cada guardado autorizado lee una revisión, revalida disponibilidad cuando
corresponde, inserta una versión y vuelve a pedir el resumen. Una vinculación
web comprueba además el producto y la ventana nueva. Cada revisión conserva
el plan completo con límite de 300 000 caracteres. Vigilar el tamaño de la tabla.

Ejecutar `node --test tests/investment-*.test.mjs`,
`node tests/investment-panel-browser.mjs` y `node tests/investment-review-browser.cjs`.
Estos controles aíslan las ventas, las cuentas y la base reales. Para probar
el diseño con una copia local privada, definir PTH_REVIEW_FIXTURE fuera del
repositorio. Comprobar en producción el acceso autorizado en modo de consulta
y que las solicitudes de administración sin sesión vuelvan con 401.
