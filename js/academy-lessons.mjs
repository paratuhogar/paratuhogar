// Shared by the interactive guide and the downloadable edition. Only public, instructional copy.
// A step contains the action, expected result and optional selector of a real control.
// A challenge contains the question, correct answer, alternative and the reason.
export const groups=['Primeros pasos','Catálogo','Ventas','Pedidos','Mi panel'];
export const lessons=[];
function guide(id,group,icon,title,keywords,steps,quiz,requires=''){
  lessons.push({id,group:groups[group],icon,title,keywords,steps,quiz,requires});
}
guide('inicio',0,'compass','Conoce tu espacio de venta','empezar ayuda bienvenida panel dashboard telegram encuesta',[
 ['Catálogo','Empieza aquí para ver los equipos disponibles. Compara precio, ganancia y puntos. La estrella indica una regla especial. Revisa si necesitas vender por enlace.','#tab-cat'],
 ['Saldo y puntos','Saldo abre tus comisiones en USD. A su lado, Mis puntos muestra los puntos disponibles. En el catálogo móvil usa el ojo para ocultar ambos importes antes de mostrar la pantalla.','#gestor-balance'],
 ['Más','Desde Más consulta el Radar de riesgos o entra en Mi dashboard. Al entrar, responde en la ventana de Telegram o pulsa Ahora no. Al guardar tu respuesta, no volverá a salir. Si eres comercial y no se detecta tu móvil, indica el modelo o pulsa Ahora no para aplazarlo una semana.','#qo-more'],
 ['Academia Para Tu Hogar','En Más o en Inicio abre Academia. Empieza por Tu primera venta. En Para ti encontrarás tus repasos. Si ves un aviso con un botón Academia, úsalo para consultar el paso y volver a tu tarea. Aprueba el Examen final para descargar tu certificado.','#dp-academy']
],['¿Dónde puedes consultar el estado de tus pedidos?','En Mi dashboard','En Magic Studio','En el panel encontrarás Pedidos, Comisiones y Resultados.']);
guide('tienda',0,'shop','Comparte tu tienda','mi tienda enlace corto link afiliado whatsapp perfil cliente vende en 3D simulador televisor QR',[
 ['Mi dashboard','Abre Inicio en tu panel. En el móvil, entra desde Más.','#tab-dash'],
 ['Mi tienda y ventas','En Mi tienda, revisa la presentación, los productos destacados y tu nombre público. Si editas algo, pulsa Guardar diseño.','#dp-store'],
 ['Ver como cliente','Comprueba el contacto y el catálogo público. El cliente no ve comisiones. Los productos ocultos para tu equipo pueden seguir a la venta aquí.','#dp-links [onclick*="openGestorClientView"]'],
 ['Vende en 3D','En Inicio, pulsa el botón rojo Ver televisores en 3D. Compara tamaños y toca Usar este modelo. La vista del comercial permite colocar el televisor sin tomar fotos ni grabar. También puedes abrir Ver televisor en 3D desde Vende en 3D. Pulsa Preparar enlace y QR. Revisa tu nombre, precio y contacto. Comparte por WhatsApp o descarga un anuncio de Magic Studio. Consulta tus resultados en esa sección. La cámara requiere un móvil compatible. Las medidas son orientativas.'],
 ['Copiar enlace','Envía el enlace de tu cuenta. Puedes acompañarlo con este mensaje. «Entra a mi tienda y elige tu equipo. Te ayudo con la entrega».','#dp-links [onclick*="copyGestorStoreLink"]']
],['¿Qué enlace debes enviar a tus clientes?','El que copias desde tu tienda','El que recibiste de otro comercial','Cada tienda tiene su propio enlace. Comprueba el contacto antes de difundirlo. En Posventa puedes preparar una tarjeta con QR y consultar las ventas por recomendación.']);
guide('buscar',1,'search','Encuentra el equipo adecuado','buscar ordenar filtros precio ganancia favoritos categoría recientes',[
 ['Buscar equipo','Escribe un modelo, por ejemplo «split», en el buscador. Borra la búsqueda anterior si faltan productos.','#search-bar'],
 ['Categorías','Elige la familia que buscas. Vuelve a Todas las categorías para ampliar los resultados.','#qo-toolbar [data-categories]'],
 ['Filtros','Prueba Menor precio o Mayor ganancia. Confirma con el botón que muestra la cantidad de equipos. Si no hay resultados, usa Limpiar, vuelve a Todas las categorías y borra la búsqueda.','#qo-toolbar [data-filters]'],
 ['Favoritos','Toca la estrella de cada ficha y luego Favoritos para ver tu selección. Recientes reúne equipos que has consultado.','#qo-toolbar [data-collection=favorites]']
],['El cliente busca la opción más económica. ¿Cómo ordenas?','Menor precio','Mayor ganancia','Menor precio ordena los equipos por su importe. El envío se calcula según el destino.']);
guide('oferta',1,'send','Envía una oferta por WhatsApp','compartir link afiliado copiar foto historia whatsapp producto',[
 ['Ver información completa','Confirma modelo, disponibilidad y garantía antes de ofrecer el equipo.','.qo-card .qo-details a'],
 ['Más opciones del equipo','Toca los tres puntos de la ficha. Ahí puedes copiar la oferta, descargar la foto o crear una historia.','.qo-card [data-qa=more]'],
 ['Copiar enlace de afiliado','Usa esta opción si solo necesitas la ficha con tu referencia. Para añadir precio y detalles usa Copiar oferta.','#qo-menu [data-option=link]'],
 ['WhatsApp','Para enviar una oferta desde la ficha, elige WhatsApp. Revisa el texto y el destinatario antes de enviarla.','.qo-card [data-qa=share]']
],['¿Qué eliges para enviar solo la ficha con tu referencia?','Copiar enlace de afiliado','Descargar foto','Una imagen suelta puede circular sin el enlace de tu tienda.']);
guide('cliente',1,'shop','Orienta al cliente en tu tienda','solicitud compra precio popularidad más vistos vendidos filtros compartir enlace tienda cliente',[
 ['Abre tu tienda','Comparte el enlace de tu cuenta. Pide al cliente que compruebe el contacto de la tienda antes de elegir un producto.'],
 ['Ordena los resultados','El comprador puede elegir Menor precio, Mayor precio, Más recientes, Más vistos o Más vendidos. Las visitas y las ventas se cuentan por separado.'],
 ['Añadir','Para solicitar una compra, el cliente elige un equipo disponible, pulsa Añadir y abre Ver pedido. Un aviso de reposición solo indica interés.'],
 ['Revisar el pedido','El cliente completa sus datos y la entrega, revisa el importe y confirma una sola vez. Antes de repetir la solicitud, comprueba si se registró.']
],['¿Cómo compara el cliente los equipos más populares por visitas?','Con Más vistos','Con Más vendidos','Más vistos ordena por consultas. Más vendidos ordena por ventas.']);
guide('entrega',1,'truck','Calcula la mensajería','costo transporte envío reparto municipio exprés recogida tarifa',[
 ['Mensajería','Abre el directorio de tarifas para consultar las zonas de entrega.','#qo-rates-open'],
 ['Calcular mensajería','Usa el botón de la ficha del equipo concreto. El tamaño y el tipo de entrega pueden cambiar el importe.','.qo-card [data-qa=delivery]'],
 ['Municipio y reparto','Elige ambos según la dirección del cliente. Si falta la tarifa, vuelve a cargar las zonas. Confirma la mensajería antes de indicar un total.'],
 ['Total con entrega','En la tienda del cliente, elige la zona para comparar totales por unidad con envío ordinario. Si falta la tarifa, confírmala. Para varios equipos revisa el carrito.']
],['Si aún no sabes el reparto, ¿qué debes decir?','El envío está por confirmar','El envío es gratis','Una tarifa pendiente no equivale a una entrega gratuita.']);
guide('comparar',1,'compare','Compara dos productos','comparar enviar garantía diferencias precio final',[
 ['Comparar','Pulsa Comparar en la ficha del primer equipo. Quedará marcado como Elegido.','.qo-card [data-qa=compare]'],
 ['Segundo equipo','Busca otra opción de la misma categoría y tipo de entrega y pulsa Comparar. Si te equivocas, desmarca el equipo que quieras quitar.'],
 ['Comparar y enviar','Abre la comparación. Revisa los modelos, la garantía, el precio y la entrega para la misma zona.'],
 ['Compartir','Con la zona y las tarifas confirmadas, pulsa Preparar para WhatsApp. Revisa la vista previa y elige cómo compartirla.']
],['¿Qué hace que los totales sean comparables?','Usar la misma zona de entrega','Elegir repartos distintos','El reparto puede cambiar el costo de mensajería.']);
guide('studio',2,'spark','Crea una tarjeta en Magic Studio','publicidad diseño foto publicación historias estado tarjeta estilo marca ParaTuHogar QR fondos firma',[
 ['Magic Studio','Entra desde el catálogo. Para televisores compatibles, abre Anuncio 3D con QR y pulsa Ver televisor en 3D para comparar tamaños. También puedes partir de los tres puntos de un equipo.','#btn-magic-studio'],
 ['Selecciona los equipos','Confirma la disponibilidad y el orden. Para medir ventas, abre Campaña de venta, elige el canal y escribe el nombre antes de preparar.'],
 ['Diseñar tarjeta','En diseños clásicos, activa Quitar fondo en fotos compatibles con encuadre automático. En ParaTuHogar elige fondo, firma, QR y enlace.'],
 ['Vista previa','Si el recorte oculta detalles, elige Foto completa. Prepara la tarjeta y revisa el QR, el precio y el contacto. En estadísticas, usa Enviar a recompensas y pega el enlace de la publicación. Destacarla requiere tu permiso.']
],['¿Qué revisas antes de publicar?','Precio, disponibilidad y contacto','Solo el color del fondo','La tarjeta debe permitir reconocer el producto y contactar al comercial correcto.']);
guide('cotizar',2,'file','Prepara una cotización','presupuesto colecciones carrito crear enlace selección cotizar compartir',[
 ['Mi tienda y ventas','En Inicio, abre Mi tienda y ventas. Entra en Cotizar y compartir.','#dp-store'],
 ['Cotización','El cliente puede ajustar cantidades, quitar equipos, restaurar la propuesta o seguir solo con los disponibles. Usa Colección para enseñar alternativas.'],
 ['Selecciona equipos','Elige al menos un equipo o usa tu carrito. Separa los mayoristas del resto para cotizar. Revisa las cantidades. Marca Incluir la zona solo si puede verla quien reciba el enlace.'],
 ['Crear enlace','Revisa el total y comparte por WhatsApp. En Mis enlaces, Duplicar prepara una copia editable. Revisa zona y precios antes de crear otro enlace.']
],['¿Crear el enlace confirma la compra?','Falta la confirmación del cliente','Sí, ya genera la entrega','La cotización sirve para que el cliente revise la propuesta y decida.']);
guide('difusion',2,'send','Prepara material para difundir','crear mensaje respuesta flash pack fotos catálogo pdf campaña publicar',[
 ['Categorías','Elige la categoría que te interesa. Comprueba la selección antes de generar el material.','#qo-toolbar [data-categories]'],
 ['Más','Abre Más y busca Difusión. El encabezado indica si usarás una categoría o el catálogo.','#qo-more'],
 ['Crear mensaje','Elige el mensaje, el pack de fotos o el catálogo PDF según lo que necesita el cliente. Las opciones dependen de tu acceso.'],
 ['Revisar antes de enviar','Revisa el mensaje, los precios y el enlace de tu tienda antes de pulsar Compartir. Si una herramienta tiene candado, revisa su requisito.']
],['¿Dónde ves qué catálogo vas a difundir?','En el encabezado de Difusión','En Mis comisiones','Comprueba el alcance para no enviar más productos de los solicitados.']);
guide('seguimiento',2,'clock','Retoma una oportunidad','mis oportunidades clientes recordatorio seguimiento ventas interesados hoy posventa testimonio recomendación tarjeta QR venta exitosa una venta mil oportunidades whatsapp ver presentación',[
 ['Mis oportunidades','Desde el catálogo, revisa qué clientes esperan respuesta.','#btn-client-followup'],
 ['Revisa el contexto','Comprueba el equipo, el precio y la disponibilidad antes de escribir.'],
 ['Recordar','En Mi tienda y ventas, abre Cotizar y compartir → Mis enlaces. Pulsa Recordar y elige la fecha.'],
 ['Hoy','Marca tus recordatorios en Hoy. En Posventa usa Recordar mañana o Solo atención si hay dudas.'],
 ['Una venta, mil oportunidades','Mi tienda y ventas → Posventa → Ver presentación. Solo quien vendió escribe. Revisa el enlace, registra la respuesta y respeta las exclusiones. Pide permiso y oculta datos privados al publicar opiniones o fotos.']
],['¿Qué haces si el precio cambió?','Actualizo la oferta antes de contactar','Reenvío la cotización antigua','Comprueba los cambios antes de volver a ofrecer el equipo.']);
guide('cartera',2,'team','Organiza Mis clientes','agenda ficha cliente cartera dirección teléfono cotización consultas seguimiento',[
 ['Buscar al cliente','En Inicio pulsa Mis clientes o en el carrito, Buscar cliente. Busca por teléfono o por nombre con o sin tildes. Si la lista no carga, pulsa Reintentar. Comprueba el nombre si comparten el número.','#dp-clients'],
 ['Guardar con permiso','En Nuevo cliente guarda nombre y teléfono con permiso. Evita anotar documentos. En Ver ficha encontrarás las direcciones usadas, las compras y las garantías.'],
 ['Registrar contacto','Después de hablar con el cliente, pulsa Registrar contacto y elige el equipo consultado. Abrir WhatsApp no registra una conversación.'],
 ['Cotizaciones y seguimiento','Vincula la oferta solo después de enviarla. En Programar seguimiento indica fecha y hora. La cita se verá en Mis oportunidades. Respeta las exclusiones.'],
 ['Preparar otro pedido','En Ver ficha elige la dirección y pulsa Preparar otro pedido. Conservas los equipos del carrito. Para recuperar una compra entregada, pulsa Repetir pedido. Pide el carnet de nuevo.']
],['¿Qué dato debes volver a pedir al confirmar?','El carnet','La comisión','La ficha no guarda el carnet. Pídelo al confirmar la nueva venta.']);
guide('gestion',3,'cart','Repite o cancela un pedido','repetir pedido entregado cancelar motivo inventario error historial cambios evitables',[
 ['Abre Pedidos','En Mi dashboard entra en Pedidos. Comprueba el número de pedido y el estado. Pulsa Opciones.','#btn-dash-pedidos'],
 ['Repetir pedido','En una entrega, pulsa Repetir pedido. Revisa las cantidades y el precio actual de las partes entregadas. Si falta un equipo, prepara la nueva compra manualmente.'],
 ['Confirmar con el cliente','Pulsa Revisar en el carrito. Verifica dirección, mensajería y total. Completa el carnet. Envía solo cuando el cliente confirme.'],
 ['Cancelar pedido','En un pendiente, elige el motivo real. Si falta inventario, marca Sin existencias. Confirma una sola vez. Si se corta la conexión, pulsa Comprobar estado. Si ya dice Pedido cancelado, actualiza la ficha o el historial.'],
 ['Historial de cambios','Consulta autor, fecha y motivo. En Mis clientes → Cancelaciones, los errores comerciales y duplicados cuentan como evitables. Separa las decisiones del cliente y los problemas de inventario.']
],['¿Qué haces si el almacén se quedó sin equipos?','Elijo Sin existencias','Marco Error comercial','La falta de inventario no cuenta como error comercial.']);
guide('pedido',3,'cart','Crea tu primer pedido','comprar carrito venta enviar pedido dirección confirmar cliente',[
 ['Añadir al pedido','Busca el equipo solicitado. Para practicar, imagina que el cliente eligió un ventilador. Comprueba precio y existencia.','.qo-card [data-qa=add]'],
 ['Ver pedido','Aparece al añadir un equipo. Comprueba el artículo y usa los botones de suma y resta para ajustar la cantidad.','#qo-summary [data-review]'],
 ['Datos','Buscar cliente abre tu cartera completa. Sin conexión solo verás los contactos recientes de la copia. Con permiso, verifica nombre y teléfono de 8 a 15 dígitos. Escribe el carnet de 11 dígitos en cada pedido.'],
 ['Entrega','Elige domicilio o almacén. Para la entrega, revisa municipio, localidad, dirección y costo. Escribe el número de vivienda o S/N si no tiene.'],
 ['Revisar pedido','Revisa los datos y la entrega. Lee el total al cliente. Solo después de su confirmación, envía una vez y espera el comprobante. Si la sesión venció, vuelve a entrar con la misma cuenta. Si se corta la conexión, comprueba el estado antes de reintentar.']
],['Se perdió la conexión después de enviar. ¿Qué haces primero?','Compruebo si el pedido quedó registrado','Creo de inmediato otro pedido','Revisa Pedidos y los avisos de envío pendiente para evitar duplicados.']);
guide('historial',3,'file','Consulta y comparte una factura','historial pedido pendiente corregir opciones comprobante pdf reenviar whatsapp',[
 ['Pedidos','En Mi dashboard abre Pedidos. Busca por número de pedido, cliente, teléfono o equipo. Revisa la fecha de Cuba y el estado.','#btn-dash-pedidos'],
 ['Opciones','Elige el pedido correcto y abre Opciones. Si está pendiente y aparece Corregir, revisa los datos antes de guardar un cambio.','.dp-order [data-order-action=options]'],
 ['Descargar PDF','Descarga la factura o elige Compartir PDF. Comprueba el destinatario, los productos, el total y el contacto del comercial.','.dp-order [data-order-action=download]'],
 ['Reenviar por WhatsApp','En «Pedido recibido», pulsa «Enviar pedido por WhatsApp» solo si faltó el mensaje. Si ya cerraste el aviso, reenvíalo desde Pedidos. No vuelvas a registrar el pedido.'],
 ['Compartir y seguir','En el aviso, usa «Compartir factura» para enviar el PDF. Si aparece «Seguir pedido», guarda el enlace antes de pulsar «Cerrar». Quien lo tenga podrá ver el estado durante 60 días.']
],['¿Una factura demuestra que se pagó?','No, resume el pedido','Sí, acredita el pago','La factura detalla el pedido y sus condiciones. Por sí sola no acredita el pago.']);
guide('servicios',3,'tools','Solicita un servicio a domicilio','sistemas solares split refrigeración clima paneles comisión instalación mantenimiento',[
 ['Servicios','Desde el catálogo, entra en Servicios con tu cuenta. Si lo haces desde Inicio, busca Solicitar servicios.','#gestor-services-link'],
 ['Elige el trabajo','En Sistemas solares o Refrigeración y clima elige el trabajo. También puedes entrar por Crear pedido. Una opción marcada Simulación solo permite practicar.'],
 ['Revisa tu comisión','Indica el equipo y las condiciones del trabajo. Comprueba el estimado y la comisión de ese servicio. La solicitud directa del cliente no te asigna comisión automáticamente.'],
 ['Solicitar servicio','Con permiso del cliente, revisa los campos obligatorios y el destino. Si el envío falla, comprueba Mis pedidos en Servicios antes de repetirlo.']
],['¿Cómo tramitas una recomendación con comisión?','Registro el servicio desde mi cuenta','Uso el formulario público sin identificarme','El comercial debe crear la solicitud desde su sesión y revisar la regla del trabajo elegido.'],'services');
guide('garantia',3,'shield','Tramita una garantía','reclamo daños reportar garantía entrega revisión antes pagar',[
 ['Antes del pago','Revisa la garantía de la ficha. Al recibir el equipo, el cliente debe comprobar modelo, color, tamaño y estado con el mensajero presente.'],
 ['Pedidos','En el panel, abre Pedidos y localiza la entrega del equipo por cliente, teléfono o modelo.','#btn-dash-pedidos'],
 ['Reportar garantía','En una venta entregada, entra en Opciones y pulsa Reportar garantía. Describe el problema y aporta los comprobantes solicitados.'],
 ['Seguimiento','Conserva la referencia del caso y comunica al cliente la respuesta tras la revisión. En Posventa registra el problema. Marca la incidencia como resuelta antes de pedir una recomendación.']
],['¿Cuándo debe revisarse el equipo al recibirlo?','Antes de pagar, con el mensajero presente','Después de que el mensajero se retire','El cliente debe comprobar el producto y sus condiciones antes de aceptar la entrega.']);
guide('comisiones',4,'wallet','Consulta y cobra tus comisiones','saldo disponible dinero liquidación ganancias cobro potencial resultados',[
 ['Saldo','Usa el saldo de la cabecera o entra en Mi dashboard y abre Comisiones.','#gestor-balance'],
 ['Mis comisiones','Disponible es lo que puedes solicitar. Liquidado es lo pagado. Potencial incluye ventas pendientes de entrega. Venta exitosa avisa de una comisión generada, aunque todavía no se haya pagado. Si ocultas el saldo, se oculta el importe del aviso.','#commission-overview'],
 ['Solicitar liquidación','Revisa el importe disponible. Si la opción está habilitada, verifica los datos de cobro antes de confirmar.','#commission-request-button'],
 ['Comprueba los movimientos','En Todas pulsa Detalle de comisión. Revisa el pedido, tu parte, el reparto del equipo y el registro de cobro. Solicitada significa que el importe está reservado. Para trabajos a domicilio entra en Servicios.','#commission-filters']
],['¿Qué importe está listo para solicitar?','Disponible','Potencial','Potencial corresponde a ventas que aún tienen condiciones pendientes.']);
guide('precios',4,'tag','Revisa precios y ganancias','margen ajustar precio flexible asignado fijo beneficio comisión',[
 ['Precios','En Mi dashboard entra en Precios. Si te uniste por invitación, busca Asignados. En otro teléfono, inicia sesión con tu cuenta. El enlace público no muestra tus ganancias. En el catálogo, pulsa Actualizar para ver los cambios de tu equipo.','#btn-dash-precios'],
 ['Buscar equipo','Busca el producto o su categoría. Usa el filtro de tipo de precio para acotar la lista.','#dp-prices-filter input'],
 ['Revisar condiciones','Comprueba si el importe es fijo o admite cambios. Si puedes editarlo, respeta el rango que se muestra y verifica tu ganancia.'],
 ['Comprobar el catálogo','Espera a ver Guardado. Si diriges un equipo, pulsa Ver como mi equipo y busca el producto en Visibles u Ocultos. La ganancia es de quien vende.']
],['¿Qué haces si el precio es fijo?','Respeto el importe mostrado','Prometo un descuento por mi cuenta','Solo se deben ofrecer precios admitidos por la ficha.']);
guide('campanas',2,'send','Compara tus campañas de venta','canal estados grupos whatsapp revolico telegram campaña enlace producto visitas entregados ganancia magic studio',[
 ['Abre Campañas','En Inicio, entra en Mi tienda y ventas → Campañas. Puedes comparar dónde te conviene publicar.','#dp-store'],
 ['Elige el destino','Elige la tienda, selecciona un equipo o pega un enlace de producto de paratuhogar.org. El nuevo enlace lleva tu cuenta.'],
 ['Crea un enlace por canal','Escribe «Freidoras de enero», elige Estados de WhatsApp y crea el enlace. Cópialo para tu estado. Conserva el nombre y crea otro enlace para Revolico.'],
 ['Desde Magic Studio','Abre Campaña de venta antes de preparar las imágenes. Elige el canal y escribe el nombre. Comparte también el enlace del anuncio.'],
 ['Compara las ganancias','Filtra por nombre y período. Verás visitas con permiso, pedidos verificados y cuántos tienen alguna entrega. La ganancia suma tu comisión por las partes entregadas. Si faltan visitas, tu comisión no cambia.']
],['¿Qué necesitas para comparar la misma oferta en dos canales?','Un enlace distinto para cada canal','El mismo enlace para los dos','Usa el mismo nombre de campaña y cambia el canal antes de crear cada enlace.']);
guide('resultados',4,'tag','Decide qué vender con tus resultados','estadísticas qué vender productos comisión por unidad entregas ventas resultados disponibilidad pedidos activos',[
 ['Elige el período','En Mi dashboard abre Resultados. Elige 7, 30 o 90 días, o Todo. Se usa la fecha de creación en Cuba y el estado actual.','#gr-dates'],
 ['Qué vender','Compara las entregas con el período anterior y la comisión por unidad. Se sugieren productos disponibles con más entregas que bajas. Una entrega es poca evidencia.','#gr-pick .gr-label, #gr-pick h3'],
 ['Compara productos','Usa Solo mis ventas si tienes equipo. Ordena por Puntos para comparar los validados por producto. Revisa Entregas, bajas y Solo disponibles antes de abrir Ver ficha.','#gr-sort'],
 ['Revisa la comisión','Ordena por Comisión. Las entregas de varios productos suman solo al total. El asterisco indica una cifra parcial. Confirma la comisión actual en la ficha.','#gr-method summary'],
 ['Comprueba el balance','Los activos aún no son entregas. La recompra requiere dos compras entregadas con el mismo teléfono. Abre Pedidos del período para ver los detalles.','#gr-orders summary']
],['¿Qué conviene revisar antes de repetir una oferta?','Entregas, bajas, comisión y disponibilidad','Solo la cantidad de pedidos','Si un producto tiene diez pedidos y solo dos entregas, revisa los activos y las bajas antes de promocionarlo.']);
guide('ranking',4,'star','Entiende tu puesto en el ranking','clasificación metas ranking entregados podio posición últimos 30 días',[
 ['Inicio','Entra en Mi dashboard y abre Inicio. Localiza la clasificación de los últimos 30 días.','#btn-dash-resumen'],
 ['Tu puesto','Si faltan los datos, comprueba tu conexión y pulsa Reintentar clasificación. Revisa las entregas, la próxima meta y Cómo cuenta cada entrega.','#gestor-ranking .ranking-rules summary'],
 ['Comprueba el período','Cuentan los pedidos creados en los últimos 30 días de calendario de Cuba, incluido hoy, cuyo estado actual es Entregado. El reconocimiento mensual se calcula aparte.'],
 ['Resultados','En Resultados elige 30 días y, si aparece, Solo mis ventas. El ranking cuenta entregas propias con vendedor identificado. Con mi equipo incluye también los pedidos de tu equipo.','#btn-dash-rendimiento']
],['¿Cuenta un pedido creado hace 40 días y entregado hoy?','No, queda fuera del período','Sí, porque se entregó hoy','Se usa la fecha de creación y se comprueba que el estado actual sea Entregado.']);
guide('puntos',4,'star','Gana puntos y elige tu premio','incentivos saldo puntos canje recompensas metas premios retos concursos visitas clics videos contenido cobros reservas',[
 ['Mis puntos','En Mi dashboard abre Inicio y toca Mis puntos encima de Atender hoy o junto a Saldo. Si eres administrador en la vista comercial, ambos accesos abren tu historial personal.','#btn-dash-resumen'],
 ['Cómo sumar','Ganas 1, 2 o 3 puntos por unidad según el tamaño, salvo regla especial. Revisa si cuentan las ventas manuales y de equipo. En Por validar comprueba la entrega y la conciliación.','#pth-points-open'],
 ['Visitas y contenido','Si está activo, el bono llega cada 200 visitas válidas. En Contenido envía un enlace o idea y revisa su aprobación.'],
 ['Metas y retos','Elige tu meta en Premios. En Inicio verás cuánto te falta. Consulta las sugerencias y el simulador. Reclama el reto hasta 30 días tras el cierre.'],
 ['Canje trimestral','Consulta el calendario, las unidades y el presupuesto. Cobrar y canjear usan el mismo saldo. Cancela antes de que esté listo.']
],['¿Qué reduce tu saldo disponible?','Reservar un premio','Elegir una meta','La reserva aparta puntos. Si la cancelas, se liberan. Una devolución puede revertir puntos y cancelar una reserva.'],'points');
guide('actividad',4,'star','Revisa tus puntos y reclama faltantes','avisos notificaciones actividad reclamar puntos incidencia ranking insignias simulador premios historial filtros',[
 ['Consulta tu avance','En Mi dashboard entra en Inicio y toca Mis puntos. El ranking trimestral cuenta puntos ganados sin reversos. Cobrar o canjear conserva tu puesto.','#btn-dash-resumen'],
 ['Avisos e insignias','En Resumen revisa tus insignias y avisos. Para recibirlos en el teléfono activa Puntos, metas y premios en Mi perfil y Avisos.','#pth-points-open'],
 ['Antes de vender','El carrito simula los puntos por cantidad. Si indica Por enlace, envía tu enlace al cliente. El pedido manual sumaría cero.'],
 ['Actividad','Filtra movimientos, canjes, pedidos por validar o contenido. Busca la referencia y revisa las páginas. Los bonos por venta de contenido requieren revisión.'],
 ['Reclamaciones','Elige el motivo y escribe la referencia y lo ocurrido sin datos del cliente. Revisa la respuesta allí o en Avisos.']
],['¿Qué haces si faltan puntos?','Revisar Actividad y enviar la referencia','Registrar otra vez la venta','El equipo revisa el pedido original. La reclamación por sí sola no suma puntos.'],'points');
guide('equipo',4,'team','Gestiona tu equipo','invitar crear equipo red enlace registro comercial del equipo solicitudes aprobar nómina pago vale',[
 ['Mi dashboard','Más → Mi equipo. Con bono doble, 3 puntos dan 6 al principal y 3 al comercial del equipo.','#btn-dash-mas'],
 ['Mi equipo','Ver tienda abre la tienda pública del miembro. Consulta comisiones en Inicio → Ver como mi equipo. Revisa Avisos, Resultados, actividad y notas. Recuperar acceso dura 15 minutos.','#btn-open-subgestores'],
 ['Invitar','Enlace o QR para probar la tienda, crear anuncios y simular comisiones. Visitar no es registrarse. Tú apruebas en Solicitudes. Si falta alguien, actualiza, revisa Archivadas y envía el registro directo. Que confirme tu nombre en «Solicitud enviada».'],
 ['Pedidos pendientes','Comprueba entrega y comisión. Edita, aprueba o rechaza con motivo.'],
 ['Nómina por pagar','Transfiere antes de pulsar Marcar como pagado o Liquidar pedidos. Confirma el total y consulta Recibos antes de reintentar.']
],['¿Qué enlace sirve para incorporar a alguien al equipo?','El de registro de comerciales del equipo','El de compra de un producto','Los enlaces de venta y los de registro tienen fines diferentes.'],'network');
guide('conexion',4,'wifi','Prepara la tienda sin conexión','modo ahorro de datos copia offline internet desconexión sincronizar',[
 ['Más','Si al entrar aparece «Reintentar catálogo», comprueba tu conexión y pulsa el botón. Evita repetir pedidos. Abre Más desde el catálogo o el panel con Internet.','#qo-more'],
 ['Conexión y ahorro de datos','Al actualizar el catálogo con Internet, la tienda guarda los cambios en la copia de tu cuenta. Pulsa Actualizar copia de trabajo para incluir las descripciones y comprobar los archivos.'],
 ['Comprueba la fecha','Revisa Catálogo guardado y espera «Listo para trabajar sin conexión». Si la copia es anterior o faltan archivos, vuelve a actualizarla con Internet. Si falta una tarifa, compruébala antes de ofrecer entrega.'],
 ['Al reconectar','Deja la tienda abierta con la misma cuenta y cierra el formulario. Espera la confirmación de cada pedido. Si cambia el precio, revisa el pendiente. Evita repetirlo o borrar los datos del navegador.']
],['¿Qué haces antes de salir de una zona con cobertura?','Compruebo mi copia en este dispositivo','Confío en una copia de otro teléfono','La copia local pertenece al dispositivo y la cuenta que la prepararon.']);
guide('ayuda',4,'help','Reporta fallos y revisa la lista negra','soporte incidencia error sugerencia ayuda problemas y mejoras radar de riesgos bloqueo teléfono reportar número contactos vcf',[
 ['Más','Abre Más desde el panel. Antes de reportar, identifica la sección y la acción que falló.','#btn-dash-mas'],
 ['Ayuda y reportes','Si formas parte de un equipo, abre Ayuda y reportes y pulsa Consultar por WhatsApp. Escribe y envía tu duda al comercial principal. Para fallos técnicos usa el formulario. Si diriges el equipo, lo encontrarás en Problemas y mejoras.','#work-feedback-link'],
 ['Protege los datos','Si adjuntas una captura, oculta teléfonos, direcciones, importes privados y datos del cliente. Nunca incluyas contraseñas.'],
 ['Radar de riesgos','En Más del catálogo, abre Radar de riesgos. Busca el teléfono en la lista negra y toca el reporte para compartirlo por WhatsApp. Exportar VCF permite guardar los contactos filtrados o todos.'],
 ['Reportar número','Revisa el prefijo, el tipo y el motivo, que verá el comprador. Pulsa Revisar reporte y corrige los errores con Editar. Confirmar bloqueo impide hacer pedidos con ese número.']
],['¿Qué información ayuda a reproducir un fallo?','Los pasos y el resultado observado','Tu contraseña de acceso','El equipo puede revisar una incidencia sin conocer tus credenciales.']);
