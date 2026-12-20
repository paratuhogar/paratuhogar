// A brief, private invitation after login. This module is only loaded by staff.
const launched = new Set();
const visible = el => el?.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
const overlays = 'dialog[open], [aria-modal="true"], .fixed.inset-0, #detail-modal, #cart-modal, #referral-notice';
function free() {
    if (document.hidden || !navigator.onLine || !visible(document.getElementById('sec-catalogo'))) return false;
    if (!document.querySelector('#productos-container .qo-card') || document.getElementById('search-bar')?.value) return false;
    if (typeof cart !== 'undefined' && cart.length || window.PTHPendingCheckoutUI?.active?.()) return false;
    if (document.activeElement?.matches('input,textarea,select,[contenteditable=true]')) return false;
    return ![...document.querySelectorAll(overlays)].some(visible);
}
function loadStyle() {
    return new Promise((resolve,reject)=>{
        if(document.getElementById('seller-idea-style')?.sheet)return resolve();
        const link=document.createElement('link');
        link.id='seller-idea-style';
        link.rel='stylesheet';
        link.href=new URL('../css/seller-idea.css',import.meta.url).href;
        link.onload=resolve;
        link.onerror=()=>{link.remove();reject(Error('style'))};
        document.head.append(link);
    });
}

export function invite({id,token},key){
    if(launched.has(id))return;
    launched.add(id);
    const controller=new AbortController(), {signal}=controller;
    const ticket=crypto.randomUUID();
    let timer, dialog, busy=false, lastActivity=0;
    const current=()=>!signal.aborted && window.PTHSecureData?.token()===token &&
        PTHSecureData.accountId()===id && window.currentUserData?.id===id &&
        !window.isAdmin && visible(document.getElementById('admin-nav'));
    function stop(){
        clearTimeout(timer);
        controller.abort();
        if(dialog?.open)dialog.close();
        dialog?.remove();
        launched.delete(id);
    }
    function verify(){ if(!current())stop(); }
    window.addEventListener('pagehide',stop,{signal});
    window.addEventListener('pth:session-changed',verify,{signal});
    window.addEventListener('storage',verify,{signal});
    const activity=()=>{lastActivity=Date.now()};
    for(const event of ['pointerdown','keydown','scroll']){
        window.addEventListener(event,activity,{signal,capture:true,passive:true});
    }
    const rpc=async text=>{
        if(!current())throw Error('session');
        const {data,error}=await supabaseClient.rpc('pth_seller_idea',{
            p_id:id,p_token:token,p_ticket:ticket,p_text:text
        }).abortSignal(AbortSignal.timeout(15000));
        if(!current()||error||!data)throw Error('unconfirmed');
        return data;
    };
    const calm=()=>free() && Date.now()-lastActivity>=3000;
    const start=Date.now();
    let claimed=false;
    async function check(){
        if(!current()||Date.now()-start>120000)return stop();
        if(!calm()){timer=setTimeout(check,2500);return}
        try{
            if(!claimed){
                await loadStyle();
                if(!current())return stop();
                if(!calm()){timer=setTimeout(check,2500);return}
                const result=await rpc(null);
                if(result.show!==true){
                    if(result.show===false)remember();
                    return stop();
                }
                claimed=true;
            }
            // An order may have started while the server was answering.
            if(!calm()){timer=setTimeout(check,2500);return}
            show();
            remember();
        }catch{stop()}
    }
    function remember(){try{localStorage.setItem(key,'1')}catch{}}
    function show(){
        dialog=document.createElement('dialog');
        dialog.id='seller-idea';
        dialog.setAttribute('aria-labelledby','idea-title');
        dialog.setAttribute('aria-describedby','idea-question');
        dialog.innerHTML=`
          <div class="idea-top">
            <div><img alt="" src="/log.jpeg" width="32" height="32">Para Tu Hogar</div>
            <button type="button" data-close aria-label="Cerrar pregunta">×</button>
          </div>
          <form>
            <h2 tabindex="-1" id="idea-title">¿Qué mejorarías en la web para <span>vender más?</span></h2>
            <p id="idea-question">Piensa en tu última venta. ¿Qué te habría ayudado a atender mejor al cliente o a cerrar el pedido más rápido?</p>
            <label for="idea-answer">Tu idea <span aria-hidden="true">0 / 2000</span></label>
            <textarea id="idea-answer" maxlength="2000" rows="4" required placeholder="Escribe aquí tu sugerencia." aria-describedby="idea-privacy idea-status"></textarea>
            <p id="idea-privacy"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/></svg>No incluyas datos de clientes.</p>
            <p id="idea-status" role="status"></p>
            <div class="idea-actions">
              <button type="submit" disabled>Enviar mi idea <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-7 18-4-7-7-4 18-7Zm0 0L10 14"/></svg></button>
              <button type="button" data-close>Ahora no</button>
            </div>
          </form>`;
        const form=dialog.querySelector('form'), answer=form.querySelector('textarea');
        const send=form.querySelector('button[type=submit]'), status=form.querySelector('[role=status]');
        const update=()=>{
            form.querySelector('label span').textContent=answer.value.length+' / 2000';
            send.disabled=busy||!answer.value.trim();
        };
        answer.oninput=()=>{status.textContent='';update()};
        dialog.addEventListener('click',event=>{
            if(event.target.closest('[data-close]'))stop();
        });
        dialog.addEventListener('close',stop,{once:true});
        form.onsubmit=async event=>{
            event.preventDefault();
            if(!current())return stop();
            const text=answer.value.trim();
            if(busy||!text)return;
            busy=true;answer.readOnly=true;update();
            status.textContent='Guardando tu idea…';
            try{
                const result=await rpc(text);
                if(!current())return stop();
                if(typeof result.saved!=='boolean')throw Error('unconfirmed');
                form.hidden=true;
                const receipt=document.createElement('div');
                receipt.innerHTML='<h2 tabindex="-1" id="idea-receipt"></h2><p>En «Problemas y mejoras» puedes consultar su estado y leer la respuesta.</p><button type="button" data-close>Volver al catálogo</button>';
                dialog.setAttribute('aria-labelledby','idea-receipt');
                dialog.removeAttribute('aria-describedby');
                receipt.querySelector('h2').textContent=result.saved?'¡Gracias por tu idea!':'Ya recibimos tu primera respuesta.';
                dialog.append(receipt);
                receipt.querySelector('button').focus();
            }catch{
                if(!current())return stop();
                status.textContent='No pudimos confirmar el envío. Tu texto sigue aquí. Vuelve a intentarlo.';
                busy=false;answer.readOnly=false;update();
            }
        };
        document.body.append(dialog);
        dialog.showModal();
        dialog.querySelector('h2').focus({preventScroll:true});
    }
    void check();
}
