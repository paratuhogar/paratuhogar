// Private, read-only preview. No impersonation, sales actions, storage or shareable URL.
const clean = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const money = value => '$' + Number(value).toFixed(2);

export function teamRows(products, prices) {
    const settings = new Map(prices.map(row => [row.producto_id, row]));
    return products.filter(p => p.disponible === 'SI').map(p => {
        const saved = settings.get(p.id);
        const base = Number(p.precio);
        const price = p.precio_flexible === 'SI' && Number(saved?.nuevo_precio) >= base ? Number(saved.nuevo_precio) : base;
        return { name:p.nombre, image:p.thumbnail, search:clean(p.nombre + ' ' + (p.categoria || '')),
            price, gain:Number(saved?.comision_subgestor) || 0, visible:saved?.visible_subgestor !== false };
    });
}

export async function openTeam({client,owner,token}) {
    const current = () => token && token === window.PTHSecureData.token() &&
        owner.id === window.PTHSecureData.accountId() && owner.id === window.currentUserData?.id &&
        !window.currentUserData.parent_id && !window.isAdmin;
    if (!current() || document.getElementById('team-preview')) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'team-preview';
    dialog.setAttribute('aria-labelledby','tp-title');
    dialog.innerHTML = `<style>
    #team-preview{--ink:#132f56;--hint:#475d78;--line:#dbe4ef;--soft:#f1f6fc;--good:#056347;--bg:#fff;--blue:#174b89;
      margin:auto;width:min(560px,96vw);max-width:none;max-height:92vh;max-height:92dvh;padding:0;border:none;border-radius:20px;overflow:hidden;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.4}
    html.dark #team-preview{--ink:#f1f6ff;--hint:#c2cfe1;--line:#3a516d;--soft:#203853;--bg:#13243a;--good:#75e1bc}
    #team-preview[open]{display:flex;flex-direction:column}
    #team-preview::backdrop{background:#071d3c99}
    #team-preview header{padding:14px 16px 8px;background:var(--bg);overflow:auto;flex-shrink:0;max-height:55dvh}
    #team-preview :is(.tp-row,nav){display:flex;align-items:center;gap:8px;justify-content:space-between}
    #team-preview h2{font-size:20px;font-weight:850;letter-spacing:-.4px}
    #team-preview button{border:0;min-height:44px;padding:6px 10px;background:var(--soft);color:var(--ink);font-weight:750;font-size:14px;border-radius:12px}
    #team-preview nav button{flex:1}
    #team-preview button[aria-pressed=true]{background:var(--blue);color:white}
    #team-preview p{font-size:14px;color:var(--hint);margin:5px 0 10px}
    #team-preview input{width:100%;margin:0 0 10px;min-height:44px;padding:8px 12px;font-size:16px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:12px}
    #team-preview [role=status]{padding:4px 16px 10px;font-size:13px;color:var(--hint)}
    #team-preview ul{padding:0 16px 12px;overflow:auto;overscroll-behavior:contain;list-style:none;margin:0}
    #team-preview li{border-top:1px solid var(--line);display:flex;gap:12px;align-items:center;padding:12px 0;overflow-wrap:anywhere}
    #team-preview li div{flex:1;min-width:0}
    #team-preview li button{width:76px;font-size:11px}
    #team-preview li img{width:60px;height:64px;object-fit:contain;border-radius:10px;background:white}
    #team-preview li span{display:block;color:var(--hint);font-size:14px;margin-top:3px}
    #team-preview li b{display:block;color:var(--good);font-size:14px}
    </style>
    <header>
     <div class="tp-row"><h2 id="tp-title">Vista de mi equipo</h2><button type="button" autofocus>Cerrar</button></div>
     <p>La comisión es de quien vende. Tus clientes no la ven. Aquí solo aparecen cambios guardados.</p>
     <input type="search" placeholder="Buscar producto o categoría" aria-label="Buscar producto o categoría" disabled>
     <nav aria-label="Visibilidad para mi equipo"><button type="button" disabled>Visibles</button><button type="button" disabled>Ocultos</button></nav>
    </header>
    <div role="status">Consultando productos y comisiones…</div>
    <ul tabindex="0" aria-label="Productos disponibles"></ul>`;
    const list = dialog.querySelector('ul'), search = dialog.querySelector('input');
    const status = dialog.querySelector('[role=status]'), tabs = [...dialog.querySelectorAll('nav button')];
    const close = () => dialog.close();
    const check = () => { if (!current()) close(); };
    dialog.querySelector('header button').onclick = close;
    window.addEventListener('pth:session-changed',close);
    window.addEventListener('storage',check);
    dialog.onclose = () => {
        window.removeEventListener('pth:session-changed',close);
        window.removeEventListener('storage',check);
        window.PTHMiniPhotos?.stop(list);
        dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
    try {
        const [stock,custom] = await Promise.all([
            client.from('productos').select('id,nombre,categoria,thumbnail,precio,precio_flexible,disponible')
                .eq('disponible','SI').order('nombre',{ascending:true}).forSession(token),
            client.from('precios_personalizados').select('producto_id,nuevo_precio,comision_subgestor,visible_subgestor')
                .eq('gestor',owner.nombre).forSession(token)
        ]);
        if (!dialog.open || !current()) return close();
        if (stock.error || custom.error || !Array.isArray(stock.data) || !Array.isArray(custom.data)) throw Error();
        const rows = teamRows(stock.data,custom.data);
        let visible = true;
        function render() {
            const terms = clean(search.value).split(/\s+/);
            const matches = rows.filter(row => terms.every(term => row.search.includes(term)));
            const shown = matches.filter(row => row.visible === visible);
            const other = matches.length - shown.length;
            tabs.forEach((tab,i) => {
                const selected = visible === (i===0);
                tab.setAttribute('aria-pressed',String(selected));
                tab.textContent = (i ? 'Ocultos · ' : 'Visibles · ') + (selected ? shown.length : other);
            });
            status.textContent = !shown.length ? (other ? 'Revisa la pestaña ' + (visible?'Ocultos.':'Visibles.') : 'No hay productos disponibles que coincidan.')
                : visible ? shown.filter(row => row.gain>0).length + ' de ' + shown.length + ' con comisión · USD por unidad'
                : 'Tu equipo no ve estos productos. Pueden aparecer en tu tienda pública.';
            window.PTHMiniPhotos?.stop(list);
            list.replaceChildren();
            list.scrollTop=0;
            for (const row of shown) {
                const item=document.createElement('li');
                if (row.image) item.innerHTML=window.PTHProductImages.render(fixDriveUrl(row.image), '', '', 'compact');
                const info=document.createElement('div');
                const title=document.createElement('strong');
                title.textContent=row.name;
                const price=document.createElement('span');
                price.textContent=visible?'Precio de venta · '+money(row.price)+' USD':'Oculto para mi equipo';
                info.append(title,price);
                if (visible) {
                    const gain=document.createElement('b');
                    gain.textContent=row.gain>0?'Tu ganancia · '+money(row.gain)+' USD':'Sin comisión asignada';
                    info.append(gain);
                }
                item.append(info);
                list.append(item);
            }
            window.PTHMiniPhotos?.watch(list);
        }
        search.disabled=false;
        search.oninput=render;
        tabs.forEach((tab,i)=>{tab.disabled=false;tab.onclick=()=>{visible=i===0;render();};});
        render();
    } catch {
        if (!current()) return close();
        status.textContent='No se pudo comprobar la última configuración. Comprueba tu conexión y vuelve a abrir la vista.';
    }
}
