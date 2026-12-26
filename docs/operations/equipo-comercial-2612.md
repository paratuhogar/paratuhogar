# Equipo comercial · Despliegue y verificación

Rama `equipo-comercial-2612` desde `468fc75aa5e0cc5031fe8e73639c70c64ed53788` de origin/main local. El árbol original estaba limpio. Se utilizó un worktree independiente para mantener las demás copias intactas. La revisión de publicación incorpora los cambios de main hasta 4b65353.

## Instalación ordenada

1. Probar en un entorno de ensayo con copia de seguridad y permisos equivalentes. Confirmar que existen `public.pth_subgestor_review_events` de `supabase/proposals/subgestor-review.sql`, el perfil de vendedor con pgcrypto en extensions, `pth_secure_sessions` y `pth_check_login_rate`. Revisar los pedidos con nombres repetidos o modificados. Una coincidencia ambigua requiere conciliación, nunca asignación automática.
2. Aplicar una vez `supabase/migrations/20261226143000_team.sql`. Contiene una transacción. No aplicar otras migraciones pendientes como parte de esta entrega. Comprobar los permisos de service_role y la denegación a anon y authenticated. Verificar los permisos efectivos del esquema extensions.
3. Publicar la función existente secure-data con team.mjs y los cambios de política. El perfil de sesión anuncia teamVersion 2. El servidor debe estar actualizado antes de la web. Publicar juntos los archivos estáticos, el service worker, la guía y los recursos de la Academia. Evitar cachés con versiones mezcladas.
4. Verificar en ensayo con dos principales y sus vendedores que un pedido aprobado del equipo A no aparece en B. Comprobar la recuperación de 15 minutos, el archivo, la reapertura, un pago ya transferido, la descarga del recibo y el ajuste. Comprobar la exclusión de cuentas bloqueadas y el borrado de la pantalla al cerrar sesión. Probar en un Android físico con datos móviles y el selector nativo de WhatsApp. El simulador público solicita la cantidad acordada para evitar publicar comisiones privadas.
5. Si hay que revertir, detener los registros de liquidaciones, preservar recibos, ajustes, comprobantes y notas, y restaurar el cliente y la función compatibles tras conciliar los pagos. No borrar tablas ni deshacer abonos por una reversión de software. La interfaz anterior carece del historial de recibos nuevos.

## Alcance y costes

- Se mantiene la URL corta compatible con el alojamiento actual. Los anuncios combinan ocho canales, ocho variantes y cuatro tonos. El envío, la publicación en grupos y el registro de primeros pasos requieren acción del gestor. No hay mensajes salientes automáticos ni comprobación remota de los grupos.
- Sesión, cola y resumen con miembros usan tres peticiones iniciales en el caso probado. La cola se lee por lotes de 50. La historia se consulta por 10, nóminas por 15 y recibos por 20. Hasta 100 pedidos por liquidación. Cada cambio de período solicita un agregado. El resumen y los informes leen en PostgreSQL el histórico del equipo. Medir con datos reales antes de estimar ahorros.
- La invitación verifica al principal y registra como máximo una visita correcta por canal y sesión de pestaña si hay almacenamiento disponible. El origen declarado es orientativo. Los visitantes repetidos, navegadores sin almacenamiento y registros directos pueden alterar las tasas. La información histórica previa no se reconstruye. El panel vuelve a consultar al regresar de otra aplicación tras un minuto en Invitar o Solicitudes. Sin sondeo en segundo plano.
- QR, PNG, vídeo y CSV se generan localmente. La opción PDF utiliza impresión del navegador. Los favoritos, textos recientes y marcadores de grupos son locales por cuenta. El comprobante opcional se guarda en PostgreSQL con un límite de 110 000 caracteres en formato JPEG codificado y se lee bajo demanda. No se adjunta a WhatsApp ni a la impresión. Acordar retención de comprobantes y notas antes del uso real.
- La versión anterior de la API permite trabajar en modo de compatibilidad con el listado y el pago individual, sin las operaciones nuevas. Los recibos se generan para pagos registrados por la nueva vía. Los ajustes son registros adicionales y devuelven la liquidación completa a pendiente. No se realiza ninguna operación bancaria.
- No se han medido facturación, tiempos de red reales, cobertura porcentual, tokens de código ni consumo de sesión. La comprobación de Nanolize fue estática, con evidencia local. El flujo de reducción automática no se utilizó para ampliar funciones.

## Comparación de la primera entrega local

Se compararon las fuentes de ejecución modificadas de HTML, CSS, JS y SQL con git show HEAD y wc -lc. Se excluyeron tests, scripts de desarrollo, binarios y paquetes minificados. El panel incluye subgestores.html y su CSS, más team-panel.js y team-invite.js en la entrega. El cálculo gzip comprime cada fuente por separado al nivel 9, sin bibliotecas ni caché.

| Métrica | Antes | Después |
|---|---:|---:|
| Fuentes | 14 | 20 |
| Líneas físicas | 21 407 | 22 329 |
| Bytes | 1 258 319 | 1 320 142 |
| Panel en bytes | 76 421 | 114 864 |
| Panel comprimido estimado | 23 950 | 38 572 |
| Pruebas de referencia | 41 correctas | 41 originales correctas |

El crecimiento incluye el editor, informes, historial, pagos y recuperación. No se afirma que el primer acceso sea más rápido. Las consultas paginadas evitan transmitir todo el histórico con la API nueva. El QR y el editor de vídeo se cargan bajo demanda.

## Verificación

```sh
node --test tests/subgestor*.test.mjs tests/subgestores-panel-browser.cjs tests/recruitment-invitation-browser.cjs tests/subgestor-review-browser.cjs
node --test tests/subgestor*.test.mjs tests/subgestores-panel-browser.cjs tests/recruitment-invitation-browser.cjs tests/subgestor-review-browser.cjs tests/secure-data*.test.mjs tests/seller-profile.test.mjs tests/short-links.test.mjs tests/team-db.cjs tests/team-browser.cjs tests/team-gateway.test.mjs tests/gestor-questionnaire.test.mjs tests/commission-privacy.test.mjs tests/startup-cache.test.mjs tests/offline*.test.mjs tests/studio-share.test.mjs tests/team-scale.cjs
PTH_WEBKIT=1 node --test tests/team-browser.cjs tests/subgestores-panel-browser.cjs
npm run build:js
npm run check:js
npm run check:academy
npm run test:academy
npm run test:shop
git diff --check
```

Pasaron los 203 casos del conjunto ampliado, dos recorridos con WebKit, las suites de tienda y Academia y los controles de compilación. El juego de datos SQL reducido usa PGlite y pgcrypto. Playwright intercepta la red y simula las cuentas. La prueba de tienda se reprodujo también en la base original, donde Chromium sin Web Share preparaba cero ficheros para compartir. Se simuló la capacidad móvil dentro de esa prueba, conservando la aserción de cinco ficheros. Se corrigió la navegación a los ejemplos desde invitaciones y se actualizó el vídeo del recorrido tras cambiar los controles. Los avisos de indisponibilidad simulada son esperables en las pruebas de sesión. No se enviaron mensajes ni se registraron pagos reales.

## Optimización de la versión 2

Desde 700294a las fuentes del panel, invitación, página pública del equipo, módulo de servidor y migración pasan de 2112 a 2266 líneas y de 134770 a 143550 bytes. La carga inicial del panel baja de 114864 a 96445 bytes y de 38572 a 31222 con gzip. El editor se descarga al abrir Invitar.

En PostgreSQL local con 1000 vendedores y 100000 pedidos ficticios, el resumen pasó de 7202 a 57–70 ms. El informe devuelve los diez primeros más el resto agregado y conserva los totales. Reproducir con `node --test tests/team-scale.cjs`. Revisar también `npm run check:checkout-release`. En Android físico con API simulada y 170 ms de espera, la carga inicial registró LCP de 684 ms y CLS de 0. El recorrido automatizado completo, que cambia de vista por código, registró CLS de 0,766. La prueba incluye desconexión y recuperación. Estas cifras no representan tráfico de producción.

La migración guarda una copia privada parcial de relaciones y estados de pago. Los pedidos históricos sin vendedor identificable requieren conciliación previa al pago. Verificar tras el despliegue los conteos de pedidos, permisos y denegación de acceso sin sesión. No usar pagos reales como prueba.
