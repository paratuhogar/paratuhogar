# Academia Para Tu Hogar

Los gestores entran desde Más en el catálogo, Inicio o Más en Mi dashboard. La bienvenida puede repetirse en Más. La guía para descargar está al final de la Academia y sirve para repasar sin conexión. El archivo es público y solo contiene material didáctico. Las versiones descargadas se conservan en el dispositivo hasta que el gestor descargue una nueva.

## Cuando cambie una función

1. Ejecuta `npm run check:academy`. Identifica archivos nuevos, modificados y retirados en las páginas de la raíz, JavaScript y estilos de la web y el servicio secure-data. Sugiere guías relacionadas. GitHub también ejecuta esta comprobación en `npm run check:js`. Los proveedores, archivos compilados y recursos generados se excluyen. Un cambio solo en datos, configuración remota o SQL requiere revisar directamente las reglas afectadas.
2. Comprueba con datos de demostración qué puede hacer cada perfil. Revisa la búsqueda, los controles y el resultado de cada paso. El índice detecta botones y enlaces de navegación con identificador estable y las opciones de Más. Para otros accesos visibles, declara un identificador como `data-academy-key="mi-herramienta"` con `data-academy-place`, `data-academy-title` y `data-academy-help`. Usa textos fijos. Nunca marques filas, direcciones, fichas ni controles que contengan datos de clientes.
3. Escribe o modifica la guía completa en `js/academy-lessons.mjs`. Usa un identificador estable, grupo, icono, título, términos, pasos y ejercicio con explicación. Un selector opcional permite señalar el botón real sin pulsarlo. Los controles admitidos aportan sus rótulos al abrir la guía. Para funciones restringidas, comprueba los permisos en `availableGuides`. Registra los controles ya explicados en `known` y revisa el mapa de temas en `scripts/check-academy.mjs`.
4. El avance se conserva localmente por cuenta y por contenido de la guía. Cuando la lección cambia, vuelve a aparecer como actualizada. No se guardan respuestas, contactos ni datos de pedidos. Si cambias la interfaz de la Academia actualiza las versiones del módulo, la hoja de estilos y el código que los carga.
5. Ejecuta `npm run academy:build`. La compilación de JavaScript también lo ejecuta. El PDF y el manifiesto se generan si cambia el temario o el generador. Se necesita Python 3 con ReportLab para regenerarlo. Usa `PTH_ACADEMY_PYTHON` para indicar el intérprete cuando sea necesario. Revisa el PDF, su índice y la descarga. El comando puede avisar de cambios funcionales aún pendientes de revisión.
6. Tras verificar los pasos y las funciones, registra únicamente los archivos revisados con `npm run academy:review -- js/gestor-order.js` u otras rutas indicadas en el informe. El registro de huellas en `revision-academia.json` permite detectar cambios posteriores. La compilación por sí sola nunca confirma una revisión.
7. Sigue la [lista de comprobación](release-checklist.md) para probar y entregar el cambio.

## Versiones de octubre

Los archivos de contenido, capturas e inventarios de Library y el generador `scripts/build-guide.py` corresponden a ediciones pasadas. Las fuentes vigentes son las lecciones de la Academia y `scripts/build-academy.py`. El historial anterior a la Academia conserva los archivos publicados de octubre.

## Revisión de ranking preparada · 4 octubre 2026

Revisión 2026-10-04.2: solo página 18 actualizada con el ranking publicado y captura de gestor con datos ficticios. El resto de las 19 páginas conserva texto y píxeles idénticos. PDF 942539 bytes, misma identidad Library versión 2. Esta revisión fue publicada al sitio con commit 20bfc9e y se conserva como base del cambio de criterio. No usar el generador del borrador para regenerar las páginas conservadas. Rollback completo en ../guide-update/rollback fuera del checkout.

Revisión candidata 2026-10-04.3: página 18 describe pedidos creados en los últimos 30 días calendario de Cuba que ahora estén Entregado. Captura real del frontend local con datos DEMO. Otras 19 páginas conservan texto y píxeles idénticos; Library versión 3. No publicada: el sitio sigue en 2026-10-04.2, publicada con commit 20bfc9e. No regenerar las páginas conservadas. Rollback en ../rolling30-review/rollback.

## Revisión offline preparada · 5 octubre 2026

Candidata `2026-10-05.4`: solo páginas 9–10 actualizadas para preparación automática, reapertura de la misma web, caducidad con reautenticación y aislamiento por cuenta al cerrar sesión. Las otras 18 páginas conservan texto y píxeles idénticos a Library V3, incluida página 18 de ranking30d. El PDF tiene menos de 5 MB; las capturas incluidas están rotuladas DEMO y proceden del frontend local de prueba. `offline-update-verification.json` conserva tamaño, huella y comparación. Esta revisión se prepara localmente y en la misma identidad Library; no se publica al sitio en esta tarea.

## Recorridos y novedades

El botón con la mira conserva el recorrido entre pasos. La aplicación solo navega por vistas permitidas. El área amarilla permite avanzar sin pulsar la acción real. Para contextos con condiciones previas, permisos especiales, formularios o herramientas externas, revisa los ejemplos didácticos en `js/academy-tours.mjs`. Al cerrar se recupera la vista inicial. Las guías del catálogo, del panel, de Magic Studio y de Servicios están disponibles desde los botones de ayuda.

El asistente busca pasos dentro del temario permitido en el dispositivo. No envía la pregunta a una API. Novedades se genera desde las huellas de las guías y los clips y muestra cambios de los últimos 30 días. El botón Mi progreso genera un JSON voluntario con nombre, fecha y estado de las guías. En Administración, dentro de Solicitudes de gestores, abre Academia y elige los informes que quieras consultar. Son declaraciones de avance y se descartan al cerrar.

## Vídeos interactivos

Los MP4 se sirven desde `assets/academia/` al abrir cada vídeo. Sin audio y con una pausa por pulsación, el área marcada deja avanzar o repetir sin actuar sobre la cuenta. Los archivos del servidor nunca se precargan en el service worker. Para actualizar una grabación usa Playwright y FFmpeg con los datos de prueba locales y un directorio temporal fuera del sitio.

1. Define `PTH_VIDEO_WORK` con la ruta a la carpeta temporal. Ejecuta `PTH_FRAMES_ONLY=1 node scripts/academy-videos.cjs`. Revisa los fotogramas, el control señalado, las dimensiones y la ausencia de datos privados.
2. Ejecuta `node scripts/academy-videos.cjs` y revisa los MP4. Para actualizar solo algunos, indica sus claves separadas por coma en `PTH_ONLY` conservando el resto de las tomas en la misma carpeta.
3. Ejecuta `node scripts/academy-videos.cjs --publish-local`. Solo actualiza archivos locales. Después, `npm run academy:build` verifica huellas, coordenadas y tamaños y sincroniza el manifiesto. El presupuesto de esta versión es inferior a 225 KB por pieza y 2 MB en total.
4. Revisa las guías que sugiera el comprobador y realiza `PTH_FULL_ACADEMY=1 npm run test:academy`. El recorrido completo verifica los pasos de todas las guías con un gestor de demostración. La prueba también valida la reproducción, el cambio de cuenta, los informes y el PDF.

## Formación y repaso

La bienvenida abre «Tu primera venta». La ruta usa nueve guías en tres etapas. Las prácticas y el examen solo usan las guías habilitadas para la cuenta, sin los accesos rápidos. En `js/academy-learning.mjs`, revisa la ruta, las soluciones y sus enlaces a pasos concretos cuando cambie una guía. Para ti propone hasta cuatro guías y considera la última práctica pendiente, los temas fallados, las revisiones y la ruta de venta.

El examen usa una pregunta de cada guía disponible y cambia el orden de preguntas y opciones al empezar. Requiere un 80 % de aciertos antes del redondeo. El intento en curso se descarta al salir. El último resultado, la mejor puntuación aprobada y los temas de repaso se conservan por cuenta en el navegador. Practicar correctamente un tema lo quita del repaso. Los cambios del temario o de los permisos pueden requerir un examen nuevo. La descarga del certificado es un PDF interno que se genera localmente al abrir la vista del certificado. No se valida en un servidor y no concede permisos. El informe voluntario de progreso no contiene las notas.

Los paneles de opciones, mensajería y cotización del recorrido son de solo lectura. Se reutilizan controles y plantillas sin enviar formularios, crear enlaces ni abrir conversaciones. Los pasos sin control disponible mantienen un ejemplo y acceso manual al vídeo. Cada guía debe tener al menos un vídeo y se conservan los límites de peso del conjunto. El vídeo de registro usa el formulario real con direcciones ficticias sin ejecutar el flujo de invitación. El vídeo de incidencias se genera a partir del formulario sin envíos.

Antes de publicar, ejecuta `PTH_FULL_ACADEMY=1 npm run test:academy` y `PTH_FULL_ACADEMY=1 PTH_WEBKIT=1 node tests/academy-browser.cjs`. Revisa el regreso a la pantalla inicial, las restricciones del subgestor y el PDF de una cuenta ficticia.

## Ayuda desde un aviso

El catálogo y el pedido pueden añadir un botón con `sellerGuideTip(contenedor, guia, indiceDelPaso, titulo)`. El índice empieza en cero. Usa un título fijo, comprueba la cuenta y elimina el botón al resolver el aviso. Servicios y Magic Studio pasan el mismo índice al abrir su guía local. La consulta respeta el formulario abierto, las restricciones del perfil y la última lección pendiente. Solo completar el ejercicio cambia el progreso desde esta entrada.

Los recorridos de cliente y pedido usan los mismos controles y plantillas en una vista aislada de solo lectura. La comparación necesita dos productos compatibles. Si faltan los datos o el acceso necesario, conserva la demostración y permite reproducir el vídeo a petición.

## Comprobación de los vídeos

`npm run check:academy:visual` recorre con Chromium una sesión ficticia de 390 × 734 píxeles. Comprueba cada control, su posición, el texto de la instrucción y el aspecto de la pantalla y del área marcada. Se ejecuta en `npm run test:academy` y en la integración continua de GitHub al comprobar JavaScript. El navegador del gestor nunca hace este análisis.

Las referencias de `visual-academia.json` se extraen de los MP4 con FFmpeg al ejecutar `--publish-local`. La prueba admite pequeñas diferencias de fuentes y compresión. No sustituye la revisión del texto ni comprueba todos los dispositivos. Si falla, revisa la captura de la carpeta temporal, el vídeo y el paso indicado. Puedes repetir una pieza con `PTH_ONLY=pedido PTH_VISUAL_DEBUG=1 npm run check:academy:visual`. Corrige la interfaz si el cambio fue accidental. Si se cambió el flujo, actualiza la lección, vuelve a grabar la pieza y revisa el resultado antes de publicar. Nunca se aprueba una captura nueva automáticamente.
