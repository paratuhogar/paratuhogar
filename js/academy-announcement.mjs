// Loaded only for an eligible account with a pending invitation.
const visible = node => node?.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
function available() {
    if (document.hidden || !navigator.onLine || !visible(document.getElementById('sec-catalogo'))) return false;
    if (document.getElementById('pth-academy') || document.getElementById('search-bar')?.value) return false;
    if ((typeof cart !== 'undefined' && cart.length) || window.PTHPendingCheckoutUI?.cartLocked?.()) return false;
    if (document.activeElement?.matches('input,textarea,select,[contenteditable=true]')) return false;
    const overlays = 'dialog[open], [aria-modal=true], .fixed.inset-0, #cart-modal, #detail-modal, #referral-notice';
    return !Array.from(document.querySelectorAll(overlays)).some(visible);
}

let styles;
function loadStyles() {
    return styles ??= new Promise((resolve,reject) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = new URL('../css/academy-announcement.css?v=20261222-1', import.meta.url).href;
        link.onload = resolve;
        link.onerror = () => { styles = null; link.remove(); reject(Error('Academia')); };
        document.head.append(link);
    });
}

function makeDialog() {
    const popup = document.createElement('dialog');
    popup.id = 'academy-announcement';
    popup.setAttribute('aria-labelledby','academy-news-title');
    popup.setAttribute('aria-describedby','academy-news-copy academy-news-place');
    popup.innerHTML = `
        <div class="academy-news-banner">
            <button type="button" data-dismiss aria-label="Cerrar aviso de la Academia">
                <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M4 16 16 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </button>
            <svg class="academy-news-cap" viewBox="0 0 128 94" aria-hidden="true">
                <path d="M24 42v22q36 32 74 0V42" fill="#86bfff"/>
                <path d="M61 50v30q20-1 37-16V42" fill="#4997ff"/>
                <path d="M4 34 61 9l58 25-58 26Z" fill="white"/>
                <path d="M4 34v5l57 26 58-26v-5L61 60Z" fill="#bad9ff"/>
                <path d="m61 34 45 11v24" fill="none" stroke="#ffdb42" stroke-width="4" stroke-linejoin="round"/>
                <ellipse cx="61" cy="34" rx="7" ry="4" fill="#ffdb42"/>
                <path d="m106 61 6 17h-12Z" fill="#ffdb42"/>
                <path d="m20 4 2 8 8 2-8 2-2 8-2-8-8-2 8-2ZM97 1l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM14 63l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#ffdb42"/>
            </svg>
            <h2 id="academy-news-title" tabindex="-1">¡Llegó la Academia <span>Para Tu Hogar!</span></h2>
        </div>
        <div class="academy-news-body">
            <p id="academy-news-copy">Aprovecha al máximo las nuevas funciones de la web. Con vídeos cortos y guías interactivas, aprende a cotizar, crear pedidos y consultar tus comisiones paso a paso.</p>
            <p id="academy-news-place">Vuelve cuando quieras desde <strong>Más → Academia Para Tu Hogar</strong></p>
            <div class="academy-news-actions">
                <button type="button" data-start>Abrir la Academia
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </button>
                <button type="button" data-dismiss>Entendido</button>
            </div>
        </div>`;
    return popup;
}

export async function invite(id,token,signal) {
    const current = () => !signal.aborted && window.PTHSecureData.token() === token &&
        window.sellerAcademyAccount?.() === id && typeof window.openSellerAcademy === 'function';
    if (!current() || !HTMLDialogElement.prototype.showModal) return;
    await loadStyles();
    if (!current()) return;
    const popup = makeDialog();
    return new Promise(resolve => {
        const events = new AbortController();
        const observer = new MutationObserver(schedule);
        let timer, claiming = false, claimed = false;
        function stopWaiting() {
            observer.disconnect();
            clearTimeout(timer);
            events.abort();
        }
        function finish() {
            stopWaiting();
            signal.removeEventListener('abort',finish);
            if (popup.open) popup.close();
            popup.remove();
            resolve();
        }
        function schedule() {
            if (!timer && !claiming) timer = setTimeout(check,400);
        }
        async function check() {
            timer = null;
            if (!current()) return finish();
            if (!available()) return;
            if (!claimed) {
                claiming = true;
                try {
                    const result = await window.PTHSecureData.announcement({operation:'claim_academy'});
                    if (!current() || result.error || result.data?.claimed !== true) return finish();
                    claimed = true;
                } catch { return finish(); }
                finally { claiming = false; }
                // A checkout or a different notice may have appeared during the request.
                if (!available()) return;
            }
            stopWaiting();
            const previous = document.activeElement;
            popup.addEventListener('cancel',event => { event.preventDefault(); finish(); });
            popup.addEventListener('click',event => {
                const button = event.target.closest('button');
                if (!button) return;
                const start = button.hasAttribute('data-start') && current();
                finish();
                if (start) window.openSellerAcademy(previous?.isConnected ? previous : document.body);
            });
            document.body.append(popup);
            popup.showModal();
            popup.querySelector('h2').focus({preventScroll:true});
        }
        signal.addEventListener('abort',finish,{once:true});
        observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','class','style','hidden']});
        for (const name of ['visibilitychange','focusout','input','online']) {
            window.addEventListener(name,schedule,{signal:events.signal,capture:true});
        }
        schedule();
    });
}
