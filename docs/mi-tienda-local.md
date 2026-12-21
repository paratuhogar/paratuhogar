# Mi tienda y ventas · Revisión local

Este entorno usa cuentas, pedidos, precios, sesiones y opiniones de ejemplo. No publiques sus enlaces ni sus códigos QR. Usa solo datos ficticios. Para restablecer los datos, detén la demostración y ábrela de nuevo.

## Cómo abrirla

Desde la raíz de este proyecto con las dependencias instaladas, ejecuta `npm run preview:shop` y abre la dirección que termina en `/revision`. En macOS, `npm run preview:shop -- --open` abre el navegador. Deja la terminal abierta. Control + C detiene el servidor.

El servidor escucha solo en 127.0.0.1. Cada vista se abre en su propia pestaña. Las sesiones usan el almacenamiento de esa pestaña. La base PostgreSQL local de prueba (PGlite) y las imágenes existen únicamente en la memoria del proceso. Los mensajes de las herramientas nuevas se simulan. No hay envíos ni altas reales.

## Recorrido sugerido

1. En **Mi tienda y ventas** elige una de las cinco plantillas, un color y una bienvenida. Pon hasta cuatro categorías y seis productos en primer plano. Guarda y abre la vista de Ana. Si ya estaba abierta, actualízala. El cliente mantiene la opción de buscar y de ordenar por precio o fecha.
2. En **Testimonios** elige una entrega de la freidora. Usa una frase y una foto de prueba. Arrastra sobre los datos que necesites ocultar. Puedes deshacer la última máscara. Hay permisos independientes para la tienda del comercial, la tienda principal y la tarjeta en redes. La tarjeta usa solo la frase, el nombre autorizado y, si hay espacio, la imagen de catálogo del equipo.
3. En **Revisión administrativa** abre la foto antes de aprobarla. Comprueba la tienda de Ana y la principal. En la muestra, la opinión de Laura tiene permiso general y la de Carlos solo aparece en la tienda de Ana. Una compra verificada significa que coinciden cuenta, producto y pedido entregado. El permiso lo declara el comercial y el contenido requiere revisión humana.
4. En **Magic Studio → Publicaciones** crea una tarjeta con una opinión aprobada para redes. En móvil abre primero el menú superior. Retira la opinión en **Testimonios** y vuelve a abrir ambas tiendas. Las copias que se hubiesen descargado fuera de la web no se pueden retirar.
5. En **Cotizar y compartir** elige equipos, unidades y zona de entrega. Abre el enlace creado en otra pestaña. El cliente comprueba precios y disponibilidad actuales y decide si añade los equipos. El enlace no contiene la identidad del cliente ni confirma el pedido. Las colecciones también permiten volver al catálogo completo.
6. Al final de la tienda de Ana, selecciona **¿No encuentras lo que buscas?** y registra una solicitud de ejemplo con permiso. Recarga el panel y entra en **Hoy** para responder o cerrar y borrar. Los avisos de reposición son tareas de seguimiento manual. Las consultas se ocultan a los 30 días y el servidor depura las vencidas al recibir otra solicitud.
7. **Hoy** ofrece la guía de primera venta, seguimiento, sugerencias y estados. Los pasos de copiar, crear y compartir se recuerdan en ese navegador. **Resultados** separa actividad de los últimos 30 días de pedidos y entregas por enlace. Los clics no prueban que se haya enviado un mensaje. La previsualización desde **Ver mi tienda guardada** se excluye del contador de visitas.
8. En **Invitar** prueba la tarjeta, el video de nueve segundos sin sonido y la historia voluntaria. El formato del video depende de MediaRecorder. En **Captación de gestores** prueba un nombre y una plantilla. El simulador toma los ejemplos que ya figuran en esa página, sin consultar saldos ni comisiones privadas.
9. Al marcar **Cancelado** en **Logística**, la lista se actualiza sin abrir otra ventana. Para anotar un motivo opcional, una cuenta `admin` o `superadmin` sin cuenta superior puede buscar el pedido en **Histórico** y pulsar **Registrar motivo**. Elegir un motivo lo guarda. Cerrar la ventana deja el pedido cancelado sin cambiar el motivo.

## Comprobaciones técnicas

- `npm run test:shop` valida la migración, la separación entre cuentas y los recorridos en Chromium. Requiere el navegador de Playwright, con ruta opcional en `PTH_CHROMIUM`.
- `npm run check:js` verifica que los archivos publicados por el compilador coincidan con las fuentes.
- `npm run check:checkout-release` ejecuta las pruebas generales de pedidos.

## Diferencias con la tienda en línea

En la tienda en línea, la función `sales-hub` valida la sesión mediante `secure-data`. El catálogo y el pedido funcionan por separado. La base de datos restringe la consulta de testimonios y solicitudes. Una tarea por hora elimina solicitudes vencidas y contadores antiguos.

Las fotos de perfil y los adjuntos de testimonios e historias se guardan como JPEG de hasta 400 KB en el espacio privado `pth-commercial-media` de Supabase Storage. Se comprueba la autorización al pedir cada foto. Se debe revisar y ocultar cualquier dato personal antes de adjuntarla. Los videos y las tarjetas se generan en el navegador. No se guardan en ese espacio.
