// Learning is derived from the same role-filtered guides as the catalogue.
export const stages=[
 ['Prepara tu tienda','Ubica las herramientas y comprueba tu enlace.',['inicio','tienda']],
 ['Atiende al cliente','Encuentra un equipo, envía la oferta y calcula el importe con entrega.',['buscar','oferta','cliente','entrega']],
 ['Acompaña la venta','Practica el pedido, comprueba la factura y revisa tu comisión.',['pedido','historial','comisiones']]
];
export const passMark=80;
export function pathway(core){
 return stages.map(([title,description,ids])=>({
  title,description,items:ids.map(id=>core.find(g=>g.id===id)).filter(Boolean)
 })).filter(stage=>stage.items.length);
}
export function recommend(core,record,revision){
 const byId=new Map(core.map(g=>[g.id,g]));
 const state=g=>record.items[g.id]?.version===revision(g)?record.items[g.id]:null;
 const route=pathway(core).flatMap(s=>s.items);
 const choices=new Map();
 function add(g,reason){
  if(g&&!choices.has(g.id))choices.set(g.id,{guide:g,reason});
 }
 const resume=byId.get(record.last);
 if(resume&&state(resume)&&!state(resume).done)add(resume,'Continúa donde lo dejaste');
 for(const g of core)if(record.review?.[g.id]===revision(g))add(g,'Repasa esta pregunta del examen');
 for(const g of core)if(record.items[g.id]&&!state(g))add(g,'La guía cambió desde tu última visita');
 const next=route.find(g=>!state(g)?.done);
 if(next)add(next,'Tu primera venta');
 for(const g of core)if(state(g)&&!state(g).done)add(g,'Práctica sin terminar');
 for(const g of [...route,...core])if(!state(g)?.done)add(g,route.includes(g)?'En tu ruta de venta':'Guía pendiente');
 return [...choices.values()].slice(0,4);
}
function shuffled(items){
 const result=items.slice();
 for(let i=result.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}
export const examQuestions=core=>shuffled(core).map(g=>({guide:g,options:shuffled(g.quiz.slice(1,3))}));
export function grade(questions,answers){
 if(!questions.length||answers.length!==questions.length)throw Error('Examen incompleto');
 const missed=[];
 questions.forEach(({guide,options},i)=>{
  const answer=options[answers[i]];
  if(!answer)throw Error('Respuesta incompleta');
  if(answer!==guide.quiz[1])missed.push(guide.id);
 });
 const total=questions.length,hits=total-missed.length;
 return {hits,total,missed,score:Math.round(100*hits/total),passed:100*hits>=passMark*total};
}
// Only the current account's guides can supply a deep link into a walkthrough.
const problems=[
 ['tienda',3,'El enlace muestra a otro comercial','Abre Mi tienda y ventas desde tu sesión. Comprueba el contacto en Ver como cliente y vuelve a copiar tu enlace. Sustituye el enlace anterior antes de difundirlo.'],
 ['buscar',2,'No encuentro un producto','Borra la búsqueda, elige todas las categorías y limpia los filtros. Sal de Favoritos o Recientes. Si sigue sin aparecer, confirma la disponibilidad antes de ofrecerlo.'],
 ['oferta',2,'Compartí la foto y el cliente no sabe dónde comprar','Vuelve a la ficha y copia el enlace de afiliado desde las opciones. Envíalo junto a la imagen para que el cliente abra la ficha de tu tienda.'],
 ['entrega',2,'La mensajería aparece sin calcular','Selecciona municipio y localidad. Si la tarifa sigue por confirmar, comprueba la cobertura o la recogida. Evita prometer envío gratuito.'],
 ['pedido',4,'Se cortó la conexión y no sé si se envió el pedido','Antes de volver a enviarlo, busca el pedido en el panel y revisa los envíos pendientes. Si no puedes confirmar el estado, consulta con Administración para evitar duplicados.'],
 ['historial',2,'No llegó la factura','Busca la solicitud original y abre Opciones. Descarga o comparte el PDF de ese pedido. Verifica el destinatario antes de reenviar.'],
 ['comisiones',1,'Mi comisión aparece en Potencial','Comprueba el estado de la entrega y revisa En proceso. Solo el importe disponible se puede solicitar. Si ya pediste el cobro, revisa los movimientos antes de repetirlo.'],
 ['precios',2,'No puedo cambiar el precio','Revisa si está marcado como fijo o asignado. Si es flexible, respeta el rango y confirma el precio del catálogo antes de compartirlo.'],
 ['garantia',2,'No aparece Reportar garantía','Localiza el pedido entregado y entra en Opciones. Si el estado aún no refleja la entrega, conserva los comprobantes y consulta con Administración.'],
 ['cotizar',3,'El cliente abrió mi cotización y no veo un pedido','El cliente puede ajustar la propuesta o consultarte por WhatsApp sin comprar. Añadir y revisar pedido conserva su carrito. Comprueba si confirmó y revisa Pedidos antes de crear otro.'],
 ['servicios',2,'No encuentro la comisión de un servicio','Entra desde tu cuenta, elige el trabajo y revisa el estimado. La comisión depende de la actividad. Comprueba si estás en Simulación y si la solicitud se hizo desde tu sesión.'],
 ['actividad',4,'Me faltan puntos de un pedido','Revisa los movimientos y los pendientes. En Reclamaciones indica la referencia del pedido y explica la diferencia sin datos personales.'],
 ['actividad',1,'Quiero recibir avisos de puntos','En Mi perfil abre Avisos. Selecciona Puntos, metas y premios y guarda tus preferencias. También puedes leerlos dentro de Mis puntos.'],
 ['puntos',0,'Dónde veo mis puntos','En Mi dashboard, abre Inicio y toca Mis puntos encima de Atender hoy. También tienes un acceso junto a Saldo. Si ocultaste los importes, pulsa el ojo en el catálogo móvil para volver a verlos.'],
 ['puntos',2,'No veo el bono de mi publicación','En Contenido comprueba si está en revisión. Una aprobación puede darte 10 puntos si ese es el valor publicado. El bono por venta exige una compra referida verificada.'],
 ['puntos',4,'No puedo reservar mi premio','Revisa saldo disponible, fechas, existencias y canjes previos. Si ya reservaste o solicitaste un cobro, esos puntos quedan apartados.'],
 ['puntos',1,'Una venta todavía no suma puntos','Abre Mis puntos y revisa Por validar e Historial. Según la regla del pedido, puede faltar entrega o conciliación. Comprueba si cuenta una venta manual. Una devolución revierte los puntos.'],
 ['equipo',2,'Envié un enlace de compra para registrar un comercial','En «Mi equipo», pulsa Invitar y abre Mostrar registro directo. Copia el enlace y revisa el alta en Solicitudes.'],
 ['resultados',3,'Las comisiones por producto no suman el total','Revisa los pedidos con varios productos. Sus unidades cuentan para cada equipo y la comisión completa se suma una vez al balance. El importe por unidad de la ficha se aplica a nuevas ventas.'],
 ['ranking',2,'Una entrega no aparece en el ranking','Revisa la fecha de creación y el estado actual. La clasificación cuenta pedidos creados dentro de los últimos 30 días que ya figuran como entregados.'],
 ['conexion',2,'No puedo consultar la tienda sin Internet','Con conexión, abre la sección de ahorro de datos en el dispositivo que vas a usar. Comprueba la cuenta y la fecha de la copia, y espera a que termine la actualización.'],
 ['studio',3,'La tarjeta sale con datos incorrectos','Comprueba el equipo seleccionado, su precio y el contacto en la vista previa. Genera otra tarjeta tras corregir los datos y comparte el enlace de tu propia tienda.'],
 ['ayuda',2,'Necesito reportar otro problema','Indica la pantalla, lo que pulsaste y lo que ocurrió. Oculta nombres, teléfonos, direcciones e importes privados antes de adjuntar una captura.']
];
export function solutions(core){
 return problems.filter(([id,i])=>core.some(g=>g.id===id&&g.steps[i]));
}
