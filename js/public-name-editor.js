/* The account comes only from the verified session. Keep the draft and
   thumbnail in memory, never in the offline order store or local storage. */
(function(root){
 'use strict';
 const api = root.PTHSecureData;
 let account, dialog;
 const current = owner => owner && owner === account && owner.token === api.token()
     && owner.id === api.accountId() && owner.id === root.currentUserData?.id;
 const firstName = owner => root.PTHAffiliate.publicName({nombre:owner.name},'Asesor');

 function avatar(node, name, photo) {
    const initial = Array.from(name)[0]?.toUpperCase() || '';
    node.textContent = initial;
    if (!photo) return;
    const img = new Image();
    img.alt = '';
    img.onerror = () => { if (img.parentNode === node) node.textContent = initial; };
    img.src = 'data:image/jpeg;base64,' + photo;
    node.replaceChildren(img);
 }

 async function thumbnail(file) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024)
        throw Error('Elige una foto JPG, PNG o WebP de hasta 10 MB.');
    const img = new Image();
    const url = URL.createObjectURL(file);
    try {
        img.src = url;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.naturalWidth,img.naturalHeight);
        ctx.fillStyle = 'white';
        ctx.fillRect(0,0,256,256);
        ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,256,256);
        for (const quality of [.82,.65]) {
            const base64 = canvas.toDataURL('image/jpeg',quality).split(',')[1];
            if (base64?.startsWith('/9j/') && base64.length<=90000) return base64;
        }
        throw Error();
    } catch {
        throw Error('No pudimos leer la foto. Prueba con otra imagen.');
    } finally { URL.revokeObjectURL(url); }
 }

 function paintHeader(owner) {
    const name = owner.card?.nombre_publico || owner.name;
    const label = document.getElementById('gestor-display-name');
    label.textContent = name;
    label.title = 'Mi perfil · ' + name;
    avatar(document.getElementById('gestor-initial'), name, owner.card?.photo);
 }
 function load(owner) {
    if (!owner.loading) {
        owner.loading = api.sellerProfile({operation:'read'}).then(({data,error})=>{
            if (!current(owner)) return;
            if (error || !data || typeof data.away!=='boolean') throw Error(error?.message || 'No se pudo cargar tu perfil.');
            owner.card = data;
            paintHeader(owner);
            return data;
        }).finally(()=>{ owner.loading = null; });
    }
    return owner.loading;
 }
 function connect(user) {
    if (user && current(account) && account.id===user.id) {
        paintHeader(account);
        return;
    }
    dialog?.close();
    account = null;
    if (!user) return;
    const owner = account = {id:user.id,name:user.nombre,token:api.token()};
    document.getElementById('gestor-profile-open').onclick = open;
    load(owner).catch(()=>{}); // The dialog offers a retry if the network is down.
    if(!root.location?.search?.includes('aviso='))return;
    const link=new URL(root.location.href);
    const notice=link.searchParams.get('aviso');
    if(/^(test|[a-f0-9-]{36})$/.test(notice||'')){
        link.searchParams.delete('aviso');
        root.history.replaceState(root.history.state,'',link.href);
        setTimeout(()=>{
            if(current(owner)&&!dialog?.open&&!document.querySelector('dialog[open]')){
                open();
                const button=dialog?.querySelector('[aria-controls=sp-alerts]');
                if(button){button.dataset.notice=notice;button.click();}
            }
        },300);
    }
 }
 function mount(container,user) {
    if (!container || !user?.id) return;
    if (!current(account) || account.id!==user.id) {container.replaceChildren();return;}
    container.innerHTML = '<button type="button" class="profile-link" aria-haspopup="dialog"><span class="material-symbols-outlined" aria-hidden="true">manage_accounts</span>Mi perfil<span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></button>';
    container.firstElementChild.onclick = open;
 }

 function open() {
    const owner = account;
    if (!current(owner) || dialog?.open) return;
    const panel = dialog = document.createElement('dialog');
    const find = selector => panel.querySelector(selector);
    panel.id = 'seller-profile';
    panel.setAttribute('aria-labelledby','profile-heading');
    panel.innerHTML = `
      <header><h2 id="profile-heading">Mi perfil</h2>
        <button type="button" class="sp-close" aria-label="Cerrar perfil"><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M6 18L18 6"/></svg></button>
      </header>
      <nav aria-label="Secciones de Mi perfil">
        <button type="button" aria-pressed="true" aria-controls="sp-public">Perfil público</button>
        <button type="button" aria-pressed="false" aria-controls="sp-offers">WhatsApp</button>
        <button type="button" aria-pressed="false" aria-controls="sp-alerts">Avisos</button>
        <button type="button" aria-pressed="false" aria-controls="sp-security">Seguridad</button>
      </nav>
      <form id="sp-public">
        <p role="status">Cargando perfil…</p>
        <button type="button" class="sp-retry" hidden>Volver a intentar</button>
        <fieldset disabled hidden>
          <div class="sp-edit">
            <div class="sp-photo">
              <span class="sp-avatar" aria-hidden="true"></span>
              <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Archivo de foto" hidden>
              <button type="button" class="sp-pick"><span class="material-symbols-outlined" aria-hidden="true">photo_camera</span><span>Elegir foto</span></button>
              <button type="button" class="sp-remove" hidden>Quitar</button>
            </div>
            <label>Nombre público<input type="text" name="nombre_publico" maxlength="40" autocomplete="off"></label>
            <p>Tu nombre en pedidos y comisiones se conserva.</p>
            <label>Saludo para el cliente<input type="text" name="greeting" maxlength="110" placeholder="¡Hola! ¿En qué puedo ayudarte?"></label>
            <label>Horario de atención<input type="text" name="hours" maxlength="60" placeholder="Lunes a sábado · 9 a. m. a 6 p. m."></label>
            <label>Estado en WhatsApp<select name="away"><option value="no">Disponible ahora</option><option value="yes">Respondo más tarde</option></select></label>
          </div>
          <aside>
            <h3>Así te verá el cliente</h3>
            <div class="sp-store">
              <div>paratuhogar<span class="material-symbols-outlined" aria-hidden="true">menu</span></div>
              <section>
                <strong></strong><p class="sp-hours"></p>
                <p class="sp-greeting"></p>
                <div class="sp-whatsapp"><span class="sp-avatar" aria-hidden="true"></span><div><small></small><b></b></div></div>
              </section>
            </div>
            <p>Tu foto se verá en el botón de WhatsApp de la tienda. Si la quitas, aparecerá tu inicial.</p>
          </aside>
        </fieldset>
        <footer hidden><button type="submit">Guardar cambios</button></footer>
      </form>
      <form id="sp-offers" hidden></form>
      <section id="sp-alerts" hidden aria-label="Avisos de ventas"></section>
      <form id="sp-security" hidden>
        <fieldset>
          <input type="text" autocomplete="username" name="username" hidden>
          <label>Contraseña actual<input type="password" autocomplete="current-password" name="current" maxlength="512" required></label>
          <label>Nueva contraseña<input type="password" autocomplete="new-password" name="next" required minlength="8" maxlength="72"></label>
          <p>Usa al menos 8 caracteres y evita espacios al inicio o al final.</p>
          <label>Confirmar nueva contraseña<input type="password" autocomplete="new-password" name="confirm" required minlength="8" maxlength="72"></label>
          <label class="sp-show"><input type="checkbox">Mostrar contraseñas</label>
          <p>Al cambiar la contraseña, se cerrarán las otras sesiones de tu cuenta.</p>
        </fieldset>
        <p role="status"></p>
        <footer><button type="submit">Cambiar contraseña</button></footer>
      </form>`;
    const form = find('#sp-public'), security = find('#sp-security');
    const fields = form.elements, passwords = security.elements;
    const active = () => current(owner) && dialog === panel && panel.open;
    const retry = find('.sp-retry'), picker = find('input[type="file"]');
    const save = find('#sp-public [type="submit"]'), fieldset = find('#sp-public fieldset');
    let photo = null, busy = false;
    function report(target,message,failed=false) {
        const status = target.querySelector('[role="status"]');
        status.textContent = message;
        status.classList.toggle('sp-error',failed);
    }
    function resetPasswords() {
        security.reset();
        for (const key of ['current','next','confirm']) passwords[key].type = 'password';
        passwords.username.value = owner.name;
    }
    function preview() {
        const name = fields.nombre_publico.value.trim() || firstName(owner);
        const away = fields.away.value==='yes';
        find('section strong').textContent = 'Te atiende ' + name;
        find('.sp-hours').textContent = fields.hours.value.trim();
        find('.sp-greeting').textContent = fields.greeting.value.trim() || '¿Tienes dudas? Chatea conmigo 👋';
        find('small').textContent = fields.away.selectedOptions[0].textContent;
        find('.sp-whatsapp b').textContent = 'WhatsApp · ' + name;
        find('.sp-whatsapp').classList.toggle('sp-away',away);
        find('.sp-remove').hidden = !photo;
        find('.sp-pick span:last-child').textContent = photo ? 'Cambiar foto' : 'Elegir foto';
        for (const node of panel.querySelectorAll('.sp-avatar')) avatar(node,name,photo);
    }
    function populate(data) {
        for (const key of ['nombre_publico','hours','greeting']) fields[key].value = data[key] || '';
        fields.nombre_publico.placeholder = firstName(owner);
        fields.away.value = data.away ? 'yes' : 'no';
        photo = data.photo;
        fieldset.hidden = fieldset.disabled = find('#sp-public footer').hidden = false;
        find('#sp-public footer').prepend(form.querySelector('[role="status"]'));
        preview();
    }
    async function read() {
        retry.hidden = true;
        report(form,'Cargando perfil…');
        try {
            const card = await load(owner);
            if (!active()) return;
            report(form,'');
            populate(card);
        } catch (err) {
            if (!active()) return;
            report(form,err.message,true);
            retry.hidden = false;
        }
    }
    function lock(value) {
        busy = value;
        fieldset.disabled = fieldset.hidden || value;
        save.disabled = find('.sp-close').disabled = value;
        for (const el of panel.querySelectorAll('nav button,#sp-security fieldset,#sp-security [type="submit"]')) el.disabled = value;
    }
    panel.oncancel = event => { if (busy) event.preventDefault(); };
    panel.onclose = () => {
        resetPasswords();
        panel.remove();
        if (dialog===panel) dialog=null;
    };
    find('.sp-close').onclick = () => panel.close();
    for (const button of panel.querySelectorAll('nav button')) button.onclick = () => {
        if (busy || button.getAttribute('aria-pressed')==='true') return;
        form.hidden = button.getAttribute('aria-controls')!==form.id;
        security.hidden = button.getAttribute('aria-controls')!==security.id;
        const offers=find('#sp-offers');
        const alerts=find('#sp-alerts');
        alerts.hidden=button.getAttribute('aria-controls')!==alerts.id;
        if(!alerts.hidden&&!alerts.dataset.loading){
            alerts.dataset.loading='1';
            alerts.textContent='Comprobando los avisos de este dispositivo…';
            import('./seller-push.mjs?v=20261223-puntos2').then(module=>{
                if(active())return module.mount(alerts,owner,active,button.dataset.notice);
            }).catch(()=>{
                delete alerts.dataset.loading;
                alerts.textContent='Revisa la conexión. Cambia de pestaña y vuelve a Avisos para reintentar.';
            });
        }
        offers.hidden=button.getAttribute('aria-controls')!==offers.id;
        if(!offers.hidden&&!offers.dataset.loading){
            offers.textContent='Cargando preferencias…';
            root.PTHAssets.ensure('offers').then(ok=>{
                if(!active())return;
                if(ok)root.PTHOffers.profile(offers,owner,active,lock);
                else offers.textContent='Comprueba la conexión y vuelve a la sección WhatsApp.';
            });
        }
        for (const item of panel.querySelectorAll('nav button')) item.setAttribute('aria-pressed',String(item===button));
        resetPasswords();
        report(security,'');
        panel.scrollTop = 0;
    };
    retry.onclick = read;
    form.oninput = () => {report(form,'');preview();};
    find('.sp-pick').onclick = () => picker.click();
    find('.sp-remove').onclick = () => {photo=null; report(form,'');preview();};
    picker.onchange = async () => {
        const file = picker.files[0];
        if (!file || busy) return;
        picker.value = '';
        lock(true);
        report(form,'Preparando foto…');
        try {
            photo = await thumbnail(file);
            if (active()) {preview();report(form,'');}
        } catch (err) {report(form,err.message,true);}
        finally {lock(false);}
    };
    form.onsubmit = async event => {
        event.preventDefault();
        if (!active() || busy || fieldset.disabled) return;
        const draft = {nombre_publico:fields.nombre_publico.value.trim(),hours:fields.hours.value.trim(),
            greeting:fields.greeting.value.trim(),away:fields.away.value==='yes',photo};
        lock(true);
        report(form,'Guardando…');
        try {
            const {data,error} = await api.sellerProfile({operation:'save',...draft});
            if (!active()) return;
            if (error) throw Error(error.message);
            owner.card = {...draft,nombre_publico:data.nombre_publico};
            root.currentUserData.nombre_publico = data.nombre_publico;
            paintHeader(owner);
            populate(owner.card);
            report(form,'Guardado. Tus clientes verán ' + (data.nombre_publico || firstName(owner)) + '.');
        } catch (err) {report(form,err.message,true);}
        finally {lock(false);}
    };
    find('.sp-show input').onchange = event => {
        for (const key of ['current','next','confirm']) passwords[key].type = event.target.checked ? 'text' : 'password';
    };
    security.onsubmit = async event => {
        event.preventDefault();
        if (!active() || busy) return;
        const previous = passwords.current.value, next = passwords.next.value;
        if (next !== passwords.confirm.value) return report(security,'Las contraseñas nuevas no coinciden.',true);
        if (previous.trim()===next) return report(security,'Elige una contraseña diferente de la actual.',true);
        if (Array.from(next).length<8 || next!==next.trim() || new TextEncoder().encode(next).length>72)
            return report(security,'Usa al menos 8 caracteres, sin espacios en los extremos y hasta 72 bytes.',true);
        lock(true);
        report(security,'Actualizando…');
        try {
            const {error} = await api.sellerProfile({operation:'password',current:previous,next});
            if (error) throw Error(error.message);
            report(security,'Contraseña actualizada. Tu sesión sigue abierta.');
        } catch (err) {report(security,err.message,true);}
        finally {resetPasswords();lock(false);}
    };
    document.body.append(panel);
    panel.showModal();
    read();
 }
 root.PTHPublicNameEditor = {mount,connect,open};
})(window);
