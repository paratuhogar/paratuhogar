# Revisión privada de inversiones

La Bóveda muestra el enlace únicamente después de recibir una respuesta positiva
de `investment-review?check=1`. La página independiente vuelve a verificar el
acceso para cada apertura. La comprobación local del rol en la Bóveda solo evita
tráfico innecesario. El servidor exige una sesión vigente de `secure-data`, una
cuenta principal activa con rol `superadmin` y una invitación por identificador.
El nombre, el rol local y los parámetros de la URL no conceden acceso.

## Despliegue

La función usa la sesión opaca propia de la tienda y verifica el encabezado
Authorization mediante la operación de sesión de `secure-data`, como Studio.
Se despliega con `verify_jwt=false` porque la sesión de la tienda no es un JWT.
Solo necesita la URL y la clave anónima del entorno. No consulta ni modifica
pedidos, perfiles, saldos, inventarios ni pagos por su cuenta.

Para volver a desplegar, recuperar el paquete completo de la función desde el
proyecto autorizado, en un directorio de trabajo privado fuera de la web.
Conservar `review.private.mjs` de esa versión, que exporta `reviewers` (dos UUID
distintos) y `documentHTML` (documento autónomo sin scripts, formularios ni
recursos remotos). Sustituir los archivos de código por los de este repositorio
y comprobar la lista y el documento antes de publicar el paquete. Nunca subir
el módulo privado, fichas de inversión ni capturas a Pages o a un repositorio.
Para retirar un acceso, desactivar la función o sustituir la configuración
privada por la nueva lista autorizada. Retirar el enlace por sí solo es insuficiente.

## Verificación y tráfico

Ejecutar `node --test tests/investment-review.test.mjs` y
`node tests/investment-review-browser.cjs`. Para comprobar el diseño, pasar
`PTH_REVIEW_FIXTURE` con la ruta al HTML privado fuera del repositorio.
Usar únicamente sesiones de prueba locales. Verificar en producción que la
consulta anónima devuelve 401 sin datos tanto en el enlace como en el documento.

El catálogo y las cuentas de ventas no cargan esta sección. Cada comprobación
desde la Bóveda de un superadministrador y cada apertura de la revisión ejecutan
una función y una validación interna de sesión. Solo una apertura autorizada
descarga la simulación. No hay sondeos. Al volver de otra pestaña se vuelve a
validar si estaba abierta. Los cambios de vista y escenario se hacen localmente.
La respuesta se sirve sin caché, en un marco aislado sin scripts. Se retira al
ocultar la página, cambiar de cuenta, perder conexión o vencer el acceso, con un
máximo de 15 minutos por apertura. La simulación es de solo lectura y no representa
un libro contable en vivo.
