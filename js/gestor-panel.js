// Enhancement requested only when a signed-in seller opens their dashboard.
// Reuse existing controls, permissions, live counters and order history.
(() => {
    if (window.PTHDashboard) return;
    const byId = id => document.getElementById(id);
    const root = byId('sec-dashboard');
    const home = byId('gestor-home');
    const nav = byId('btn-dash-resumen').parentElement;
    const orders = byId('list-mis-pedidos').closest('.gestor-legacy-block');
    const today = byId('gestor-today-panel');
    const tools = byId('gestor-daily-opportunity').closest('section');
    const recent = byId('gestor-home-orders').parentElement;
    const sections = {resumen:'Inicio',pedidos:'Pedidos',comisiones:'Comisiones',precios:'Precios',rendimiento:'Resultados',mas:'Más'};
    if (!orders || !home || !tools || !recent) return;

    const style = document.createElement('style');
    style.textContent=`
    #sec-dashboard.dp:not(.pth-offline-settings-only){max-width:1150px;margin:0 auto;padding:15px 16px 60px;color:#112e50}
    #sec-dashboard.dp:not(.pth-offline-settings-only)>*{margin-block:0 15px;min-width:0}
    #sec-dashboard.dp:not(.pth-offline-settings-only):not([data-panel=mas])>#pth-offline-work,
    .dp #dp-more[hidden],.dp #dp-more [hidden],.dp #dp-main-label[hidden]{display:none!important}
    #dp-telegram{margin:auto;width:min(410px,calc(100% - 24px));max-height:92vh;max-height:92dvh;overflow:auto;overscroll-behavior:contain;border:0;border-radius:22px;padding:22px 18px 10px;background:white;color:#102e52;text-align:center;box-shadow:0 18px 70px #001b4440}
    #dp-telegram::backdrop{background:#071f40a8}
    #dp-telegram svg{margin:0 auto 12px}
    #dp-telegram h2{font-size:21px;font-weight:800;line-height:1.3;letter-spacing:-.025em}
    #dp-telegram h2:focus{outline:none}
    #dp-telegram p{font-size:14px;line-height:1.45;color:#415b77;margin-top:4px}
    #dp-telegram div{display:grid;gap:8px;margin-top:18px}
    #dp-telegram button{padding:12px 14px;min-height:48px;background:#f3f8ff;color:#154780;border:1px solid #c6daf2;border-radius:13px;font-size:15px;font-weight:700;line-height:1.35;text-align:left}
    #dp-telegram button[data-later]{background:none;border:0;color:#455f7b;margin-top:4px;text-align:center;width:100%}
    #dp-telegram button:is(:hover,:focus-visible){background:#154780;color:white}
    #dp-telegram button:disabled{opacity:.65}
    #dp-telegram [role=status]:not(:empty){margin-top:10px;font-weight:700}
    #dp-telegram [role=status]:empty{margin:0}
    #dp-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}
    #dp-heading h1{font-size:23px;font-weight:850;color:#112e50;letter-spacing:-.04em;line-height:1.24;margin:0;overflow-wrap:anywhere}
    #dp-heading #dp-help{margin-left:auto;min-width:40px;padding:0;border-radius:50%;background:#e3efff;color:#164e95;font-size:19px}
    #dp-heading p{font-size:12px;color:#576b83;font-weight:650;margin-bottom:3px}
    #dp-heading button,#dp-links button,.dp-action{min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:12px;padding:9px 13px;background:#174c95;color:#fff;font-size:14px;font-weight:800;flex:none}
    #dp-nav{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;background:#e7eef7;border:1px solid #dbe5f1;border-radius:16px;padding:5px;overflow:visible}
    #sec-dashboard #dp-nav{margin-inline:0;width:100%}
    #dp-nav button{padding:7px 2px;text-transform:none;letter-spacing:-.02em;font-size:14px;font-weight:750;line-height:1.3;min-height:43px;border-radius:11px;box-shadow:none;border:0;color:#3b5270;background:none}
    #dp-nav button[aria-pressed=true]{background:white;color:#15478c;box-shadow:0 2px 6px #0c33551c;font-weight:850}
    .dp #gestor-home:not(.hidden){display:grid;grid-template-columns:minmax(0,1fr);gap:14px;align-items:start}
    .dp #gestor-home>*{margin:0;min-width:0}
    .dp #gestor-home>section,.dp #dp-recent,.dp details.dp-group{border:1px solid #d8e2f0;box-shadow:none;background:white;color:#102a47;border-radius:19px;overflow:hidden}
    #dp-recent{padding:16px}
    #dp-recent>div:first-child{margin-bottom:10px}
    #dp-links{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    #dp-links button{background:white;color:#144684;border:1px solid #cbdbee;padding:9px 5px;font-size:14px}
    #dp-links button span{font-size:18px}
    #dp-links #dp-store{background:#164883;color:white;grid-column:1/-1}
    .dp:not([data-panel="resumen"]) #dp-tv,.dp #dp-tv[hidden],.pth-offline-settings-only #dp-tv{display:none}
    .dp #dp-tv{display:flex;width:100%;max-width:620px;align-items:center;border-radius:15px;cursor:pointer;gap:12px;padding:11px 14px;border:0;background:#be1231;color:white;text-align:left}
    #dp-tv svg{flex:none}
    #dp-tv strong{flex:1;font-weight:800;line-height:1.35;font-size:16px;color:white}
    #dp-tv small{display:block;font-size:12px;font-weight:600;color:white}
    #dp-links #dp-academy{grid-column:1/-1;background:#e8f2ff;border-color:#d2e5ff;color:#133f80}
    #dp-academy svg{width:22px;height:22px}
    #dp-links #dp-services{display:none;grid-column:1/-1;flex-direction:column;gap:2px;background:#e8f1ff;color:#143e75}
    body:has(#admin-nav.has-services) #dp-links #dp-services{display:flex}
    #dp-services small{font-size:12px;font-weight:600}
    .dp #gestor-today-panel>div:first-child{padding:14px 16px 10px}
    .dp #gestor-today-panel h2,.dp #dp-recent h2{font-size:19px;margin:0;letter-spacing:-.04em}
    .dp #gestor-today-panel>div:first-child p:first-child,.dp #dp-recent>div:first-child p,.dp #gestor-today-total{display:none}
    #gestor-today-summary{color:#4d6380;font-size:13px;line-height:1.45}
    .dp #gestor-today-panel>div:nth-child(2){margin:0 13px 3px;padding:0;border:0;border-radius:0;background:none;gap:7px}
    .dp #gestor-today-panel>div:nth-child(2) button{display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;border-radius:13px;border:none;background:#ebf3ff;padding:11px 3px;gap:3px}
    .dp #gestor-today-panel>div:nth-child(2) button:nth-child(2){background:#e6f7f0}
    .dp #gestor-today-panel>div:nth-child(2) button:last-child{background:#fff3e0}
    .dp #gestor-today-panel button strong{font-size:25px;line-height:1.12}
    .dp #gestor-today-panel button span:not(.material-symbols-outlined){margin:0;font-size:12px;text-transform:none;letter-spacing:-.02em;color:#29425f;line-height:1.25}
    .dp #gestor-today-orders-list :is(strong,p){font-size:13px}
    .dp #gestor-today-orders-list p+p{white-space:normal;color:#516782;line-height:1.4;overflow-wrap:anywhere}
    .dp #gestor-today-panel #gestor-today-overdue[data-empty]{color:#475f78}
    .dp #gestor-today-panel button:has([data-empty]){background:#f1f5fa!important}
    .dp #gestor-today-panel>div:last-child button,.dp #dp-recent button{font-size:13px}
    .dp #gestor-today-panel>div:last-child button{padding:7px;min-height:45px}
    #list-mis-pedidos .dp-order{display:grid;gap:8px;min-width:0;padding:16px;overflow-wrap:anywhere}
    .dp-origin{font-weight:750;color:#244d85;padding:10px 16px;background:#eff5ff;font-size:13px}
    .dp-row,.dp-controls{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .dp-order small,.dp-order p{color:#50637b;font-size:13px;line-height:1.45;font-weight:600}
    .dp-order h4{font-size:17px;font-weight:800;line-height:1.35;color:#122b4a}
    .dp-order p{margin:-6px 0 2px;font-size:14px}
    .dp-state{color:#204f8a;background:#e6effb;font-size:12px;border-radius:9px;padding:5px 8px;text-align:center}
    .dp-state[data-state=Pendiente]{color:#874209;background:#fff2d4}
    .dp-state[data-state=Entregado]{color:#066247;background:#e2f8ef}
    .dp-cost,.dp-controls.dp-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
    .dp-cost>div{padding:9px 10px;border-radius:11px;background:#f0f5fc;color:#194680}
    .dp-cost>div+div{background:#e9faf4;color:#056648}
    .dp-cost small{font-size:12px;display:block}
    .dp-cost b{font-size:16px;display:block;font-weight:850;letter-spacing:-.03em}
    .dp-controls :is(button,a){flex:1;background:white;border:1px solid #d7e2f0;border-radius:11px;min-height:44px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:750;color:#164987;padding:4px}
    .dp-controls a{background:#e5f9f1;color:#065e47;border-color:transparent}
    .dp-controls [data-order-action=delete]{color:#ad2424}
    .dp-controls :is(button,a):hover,.dp-controls [aria-expanded=true]{background:#e8effa}
    #list-mis-pedidos .dp-options[hidden]{display:none!important}
    @media(max-width:359px){#list-mis-pedidos .dp-order{padding:11px}.dp-controls :is(button,a){font-size:12px}.dp-cost b{font-size:14px}}
    .dp #sub-dash-precios>div{padding:0;background:none;border:0}
    .dp #sub-dash-precios>div>div:first-child{margin:0;gap:10px;padding-bottom:13px;border:0}
    .dp #sub-dash-precios h3{color:#112e50;font-size:20px;text-transform:none;font-style:normal}
    .dp #msg-instrucciones-seguro{font-size:14px;color:#4c637e;line-height:1.5}
    .dp #btn-auto-assign-subcommissions{border:1px solid #ccdcef;background:white;box-shadow:none;color:#174685;text-transform:none;min-height:44px;font-size:13px}
    .dp #dp-prices-filter[hidden]{display:none}
    .dp #dp-prices-filter{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;margin-bottom:14px}
    #dp-prices-filter :is(input,select){background:white;border-radius:12px;min-height:44px;width:100%;min-width:0;border:1px solid #cbdbee;font-size:16px;color:#183859;padding:8px 10px}
    #dp-prices-filter select{padding-right:28px;max-width:125px;font-size:14px;font-weight:700}
    #dp-prices-filter small{grid-column:1/-1;color:#465f7c;font-size:13px}
    #list-gestor-precios>[hidden]{display:none!important}
    #list-gestor-precios>[data-price-kind]{min-width:0;border:1px solid #d7e2f0;box-shadow:none}
    #list-gestor-precios p.truncate{white-space:normal;font-size:15px;color:#102949}
    #list-gestor-precios :is(p.truncate.uppercase,p:not(.truncate),label,span){font-size:13px;text-transform:none;color:#455e7b;line-height:1.5}
    #list-gestor-precios span[id^=gain-label]:not(.text-red-500){color:#056747;min-width:32%;text-align:right}
    #list-gestor-precios span.text-red-500{color:#ab2323}
    #list-gestor-precios input[type=number]{font-size:16px;min-height:43px;min-width:0;color:#103967}
    #list-gestor-precios input:disabled{color:#526683}
    #list-gestor-precios label:has(input[type=checkbox]){min-height:37px;padding:0 6px}
    #list-gestor-precios label:has(input[type=checkbox]) div{transform:scale(1.3)}
    #list-gestor-precios button[id^=save-price]{font-size:14px;background:#164989;box-shadow:none}
    .dp #sub-dash-comisiones article>div .material-symbols-outlined{box-sizing:content-box}
    .dp #sub-dash-comisiones article>div span:not(.material-symbols-outlined){letter-spacing:0;text-transform:none;font-size:12px}
    .dp #sub-dash-comisiones article{padding:12px;overflow-wrap:anywhere}
    .dp #sub-dash-comisiones>div:first-child{box-shadow:none;border-radius:19px}
    .dp #sub-dash-comisiones>div:first-child>div{padding:17px;gap:15px}
    .dp #sub-dash-comisiones>div:first-child>div>div>div:first-child{display:none}
    .dp :is(#sub-dash-comisiones,#sub-dash-rendimiento) h2{font-size:20px;margin:0}
    .dp #commission-center-role-note{margin-top:5px}
    .dp #sub-dash-comisiones article>span,.dp #sub-dash-rendimiento article>span{font-size:12px;letter-spacing:0}
    #dp-more{display:grid;gap:12px}
    #dp-more .dp-group>summary{cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:16px 17px;list-style:none;min-height:60px}
    #dp-more .dp-group>summary::after{content:'+';color:#18529d;font-size:21px}
    #dp-more .dp-group[open]>summary::after{content:'−'}
    #dp-more summary strong{font-weight:800;font-size:16px}
    #dp-more summary small{color:#4d6380;font-size:13px;display:block}
    .dp-group>section{display:block;background:white;border-radius:0;box-shadow:none}
    .dp-group>section>div{border-radius:0;box-shadow:none}
    .dp-group :is(p,button){font-size:13px;line-height:1.5}
    .dp-group button[id^=gestor-pulse]{font-size:12px}
    #gestor-home>#pth-points-open{
      grid-column:1/-1;width:100%;display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;
      gap:12px;align-items:center;padding:13px 16px;border:1px solid #edc866;border-radius:17px;
      background:linear-gradient(105deg,#fff9e8,#ffedb0);color:#112e50;text-align:left;white-space:normal
    }
    #gestor-home>#pth-points-open:hover{border-color:#bf870b;background:#ffe99a}
    #pth-points-open .dp-coin{width:42px;height:42px}
    #pth-points-open .dp-points-title{display:block;font-size:17px;font-weight:850;letter-spacing:-.03em}
    #pth-points-open .dp-points-note{display:block;font-size:12px;line-height:1.4;color:#6c5012;font-weight:650}
    #pth-points-open #pth-points-badge{
      position:static;height:auto;min-width:0;padding:0;background:none;border:none;box-shadow:none;
      font-size:26px;font-weight:850;letter-spacing:-.04em;color:inherit;line-height:1.15;overflow-wrap:anywhere
    }
    #pth-points-open .dp-points-total{display:flex;align-items:baseline;gap:4px;max-width:38vw;font-size:13px}
    html.dark #gestor-home>#pth-points-open{background:#373127;color:#ffdf79;border-color:#927034}
    html.dark #pth-points-open .dp-points-note{color:#fbe8b6}
    @media(max-width:380px){
      #gestor-home>#pth-points-open{padding:11px;gap:8px}
      #pth-points-open .dp-coin{width:34px;height:34px}
      #pth-points-open #pth-points-badge{font-size:22px}
    }
    .dp-access{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}
    #dp-more>*{min-width:0}
    #dp-extras>button{min-width:0;white-space:normal;line-height:1.35;padding:10px}
    #dp-more .dp-group[open]>summary{background:#eff6ff;border-bottom:1px solid #d8e2f0}
    #dp-more .dp-group>summary:focus-visible{outline:3px solid #18529d;outline-offset:-4px}
    #dp-sales>div:first-child{border:0;padding:16px}
    #dp-sales>div:first-child>.mb-5,#gestor-sales-pulse h2,#gestor-sales-pulse .material-symbols-outlined.bg-indigo-50{display:none}
    #dp-sales button[onclick^="openGestorTool"]{min-height:68px;padding:10px;display:flex;align-items:center;gap:10px}
    #dp-sales button[onclick^="openGestorTool"] span:last-child{margin:0;font-size:13px}
    #gestor-daily-opportunity button{min-height:44px}
    #sec-dashboard.dp[data-panel=mas]:not(.pth-offline-settings-only) #pth-offline-work{max-width:none;margin-inline:0;border-top:1px solid #d8e2f0}
    #sec-dashboard.dp[data-panel=mas]:not(.pth-offline-settings-only) .pth-offline-back{display:none}
    .dp #pth-offline-work-title{font-size:20px}
    .dp #pth-device-readiness{border-left:4px solid #18529d}
    .dp #pth-device-readiness-summary{font-weight:600}
    .dp #pth-offline-help-content{max-width:76ch}
    @media(min-width:680px){
      .dp-access,#gestor-daily-opportunity>.grid{grid-template-columns:repeat(3,minmax(0,1fr))}
      #dp-sales>div:first-child>.grid{grid-template-columns:repeat(4,minmax(0,1fr))}
      .dp #pth-device-readiness{display:grid;grid-template-columns:1fr auto;align-items:center}
      .dp #pth-device-readiness[hidden]{display:none}
      .dp #pth-device-retry{grid-column:2;grid-row:1}
      .dp #pth-device-copy-result{grid-column:1/-1}
      .dp #pth-data-saving-toggle{align-self:flex-start;width:auto}
    }
    @media(max-width:679px){
      #dp-extras :is(#dp-connection,#dp-feedback){grid-column:1/-1}
      #dp-sales button[onclick^="openGestorTool"]{flex-direction:column;justify-content:center;text-align:center;gap:5px}
      #gestor-daily-opportunity>.grid>button:last-child:nth-child(odd){grid-column:1/-1}
    }
    .dp-access .dp-action,#dp-more #btn-open-subgestores{font-size:13px;background:white;color:#174c95;min-height:46px;border-radius:12px;text-transform:none;letter-spacing:0;border:1px solid #c9daef;flex-grow:1}
    .dp #dp-order-list{padding:0;border:none;box-shadow:none;background:none}
    .dp #dp-order-list>p,.dp #dp-order-list>div:first-child{display:none}
    .dp #dp-order-list #my-orders-tabs{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px}
    @media(max-width:740px){.dp #dp-order-list #my-orders-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}}
    .dp #dp-order-list #my-orders-tabs button{min-width:0;padding-inline:2px}
    body:has(#sec-dashboard.dp:not(.hidden):not(.pth-offline-settings-only)) #admin-nav{display:none!important}
    .dp #my-orders-tabs .my-order-tab{min-height:41px;flex:1;letter-spacing:0;text-transform:none;font-size:12px;padding:7px}
    .dp #list-mis-pedidos{max-height:none;overflow:visible}
    .dp #search-mi-historial{font-size:16px;min-height:44px}
    .dp #pth-offline-work{scroll-margin-top:180px}
    @media(min-width:850px){
      .dp #gestor-home:not(.hidden){grid-template-columns:1.1fr 1fr}
      .dp #gestor-today-panel{grid-row:1;grid-column:1}
      #dp-recent{grid-column:2;grid-row:1/3}
      #dp-links{grid-column:1;grid-row:2}
      .dp #pth-points-open~#gestor-today-panel{grid-row:2}
      #pth-points-open~#dp-recent{grid-row:2/4}
      #pth-points-open~#dp-links{grid-row:3}
      .dp #gestor-ranking,.dp #gestor-advanced-toggle,.dp #gestor-public-name{grid-column:1/-1}
    }
    @media(max-width:849px){
      body:has(#sec-dashboard.dp:not(.hidden):not(.pth-offline-settings-only)) :is(#admin-nav,#store-header button[aria-label="Trabajo sin conexión y ahorro de datos"]){display:none!important}
      body:has(#sec-dashboard.dp:not(.hidden):not(.pth-offline-settings-only)) .store-brand-search>div:nth-child(2){display:none}
      body:has(#sec-dashboard.dp:not(.hidden):not(.pth-offline-settings-only)) #store-header .store-brand-search{flex:1;min-width:0}
      body:has(#sec-dashboard.dp:not(.hidden):not(.pth-offline-settings-only)) #store-header .store-actions{margin:0}
      #dp-nav{grid-template-columns:repeat(3,minmax(0,1fr))}
      #dp-nav button{font-size:13px}
      #dp-heading button{font-size:13px}
      #sec-dashboard.dp:not(.pth-offline-settings-only){padding:14px 12px 52px}
      .dp #gestor-ranking{padding:14px}
      .dp #dp-order-list>div:has(>#list-mis-pedidos)>div:first-child{padding:12px}
      .dp #dp-order-list>div:has(>#list-mis-pedidos)>div:first-child>div:first-child{flex-wrap:wrap}
    }
    @media(max-width:359px){#dp-heading h1{font-size:19px}#dp-nav button{font-size:12px}#dp-heading button{font-size:12px;padding-inline:10px}.dp #gestor-today-panel>div:last-child button{font-size:12px}}
    `;
    document.head.append(style);
    const create = (tag,id) => Object.assign(document.createElement(tag),{id});
    const heading=create('div','dp-heading');
    const hero=byId('gestor-home-title').closest('section');
    const links=create('div','dp-links');
    links.append(...hero.querySelectorAll('button'));
    const store=create('button','dp-store');
    store.type='button';store.textContent='Mi tienda y ventas';store.onclick=()=>openSalesHub('store');
    links.prepend(store);
    const requestService=create('button','dp-services');
    requestService.type='button';
    requestService.innerHTML='Solicitar servicios<small>Sistemas solares · Refrigeración y clima</small>';
    requestService.onclick=()=>byId('gestor-services-link').click();
    store.after(requestService);
    const academy=create('button','dp-academy');
    academy.type='button';
    academy.setAttribute('aria-haspopup','dialog');
    academy.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="M2 9l10-5 10 5-10 5L2 9ZM6 11v6q6 5 12 0v-6m4-2v8"/></svg>Academia Para Tu Hogar';
    academy.onclick=()=>openSellerAcademy(academy);
    requestService.after(academy);
    const tv=create('button','dp-tv');
    tv.type='button';tv.hidden=true;tv.setAttribute('aria-haspopup','dialog');
    tv.innerHTML=`<svg width="60" height="44" viewBox="0 0 60 44" aria-hidden="true">
        <rect x="1" y="1" width="58" height="35" rx="4" fill="#082339" stroke="white"/>
        <rect x="4" y="4" width="52" height="29" rx="2" fill="#ffab85"/>
        <circle cx="41" cy="13" r="6" fill="#fff2bd"/>
        <path d="M4 25 17 12 34 28 46 18 56 26V33H4Z" fill="#835f83"/>
        <path d="M4 30 14 23 27 29 38 23 47 29 56 24V33H4Z" fill="#224165"/>
        <path d="M30 37v5m-12 0h24" stroke="white" stroke-width="2"/></svg>
        <strong>Ver televisores en 3D<small>Compara tamaños y prepara tu anuncio</small></strong>
        <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true"><path d="m4 3 7 7-7 7" stroke="white" stroke-width="2" fill="none"/></svg>`;
    function syncTV(){
        tv.hidden=!window.PTHSala?.models(productosRaw).length||!!catalogLoadError||!navigator.onLine;
    }
    tv.onclick=async()=>{
        const token=PTHSecureData.token(),id=PTHSecureData.accountId();
        const active=()=>token&&id&&token===PTHSecureData.token()&&id===PTHSecureData.accountId()&&
            window.currentUserData?.id===id&&!root.classList.contains('hidden')&&!tv.hidden;
        if(!active()||tv.disabled)return;
        tv.disabled=true;
        try{
            const {preview}=await import('./sala-sales.mjs?v=gestor1');
            if(active())preview(productosRaw,null,active,product=>openSalesHub('sala',product.id));
        }catch{if(active())alert('No se pudo abrir el visor. Comprueba tu conexión e inténtalo de nuevo.')}
        finally{tv.disabled=false}
    };
    heading.innerHTML='<div></div><button type="button" id="dp-return">Ir al catálogo →</button>';
    heading.firstChild.append(byId('gestor-home-date'),byId('gestor-home-title'));
    heading.querySelector('button').onclick=()=>showSection('catalogo');
    hero.hidden=true;
    hero.style.display='none';
    nav.id='dp-nav';
    nav.setAttribute('aria-label','Secciones de mi panel');
    nav.setAttribute('role','group');
    const more=create('div','dp-more');
    const extras=create('div','dp-extras');
    extras.className='dp-access';
    more.append(extras);
    const openAction=(label,action)=>{
        const button=document.createElement('button');
        button.type='button';button.textContent=label;button.className='dp-action';
        button.onclick=action;extras.append(button);return button;
    };
    const learn=openAction('Academia Para Tu Hogar',()=>openSellerAcademy(learn));
    learn.id='dp-learn';
    learn.setAttribute('aria-haspopup','dialog');
    extras.append(byId('pth-welcome-reopen'));
    openAction('Conexión y ahorro de datos',()=>enter('conexion')).id='dp-connection';
    openAction('Problemas y mejoras',()=>byId('work-feedback-link').click()).id='dp-feedback';
    const service=openAction('Servicios',()=>byId('gestor-services-link').click());
    const network=byId('btn-open-subgestores');
    extras.append(network);
    tools.id='dp-sales';
    const disclosures=[
        ['Herramientas de venta','Buscar productos, crear contenido y compartir ofertas',tools],
        ['Novedades del catálogo','Productos nuevos, reposiciones y cambios de precio',byId('gestor-sales-pulse')],
        ['Clientes protegidos','Seguimiento y oportunidades de contacto',byId('gestor-customer-protection')]
    ];
    recent.id='dp-recent';
    const overdue=byId('gestor-today-overdue');
    const updateOverdue=()=>overdue.toggleAttribute('data-empty',overdue.textContent==='0');
    new MutationObserver(updateOverdue).observe(overdue,{childList:true,characterData:true,subtree:true});
    updateOverdue();
    const actions=today.lastElementChild.querySelectorAll('button');
    actions[0].lastChild.textContent=' Oportunidades';
    actions[1].lastChild.textContent=' Ver pedidos';
    home.prepend(today,links,recent);
    // Keep the wallet's session checks, badge, focus return and click handler.
    function positionWallet(){
        const points=byId('pth-points-open'),badge=byId('pth-points-badge');
        if(points?.parentElement!==nav||!badge)return;
        points.setAttribute('aria-haspopup','dialog');
        points.innerHTML=`<svg class="dp-coin" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="21" fill="#ffdc60" stroke="#da9e17"/>
          <circle cx="22" cy="22" r="17" fill="none" stroke="#fff7cf" stroke-width="2"/>
          <path fill="#784406" d="m22 9 3.9 8 8.9 1.3-6.4 6.2 1.5 8.8-7.9-4.2-7.9 4.2 1.5-8.8-6.4-6.2 8.9-1.3Z"/>
        </svg><span><span class="dp-points-title">Mis puntos</span><small class="dp-points-note" id="dp-points-note"></small></span>
        <span class="dp-points-total" aria-hidden="true"><span id="dp-points-unit"></span></span>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="m5 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        points.querySelector('.dp-points-total').prepend(badge);
        home.prepend(points);
        nav.classList.remove('pth-points-entry-nav');
        window.PTHPointsWallet?.refreshEntry();
    }
    new MutationObserver(positionWallet).observe(nav,{childList:true});
    positionWallet();
    for(const [name,desc,content] of disclosures){
        const group=document.createElement('details');
        group.className='dp-group';
        group.innerHTML=`<summary><span><strong>${name}</strong><small>${desc}</small></span></summary>`;
        group.append(content);more.append(group);
    }
    const prices=byId('list-gestor-precios'),filter=create('div','dp-prices-filter');
    filter.innerHTML='<input type="search" placeholder="Equipo o categoría" aria-label="Buscar equipo o categoría"><select aria-label="Tipo de precio"><option value="">Todos</option><option value="flexible">Flexibles</option><option value="fijo">Fijos</option></select><small aria-live="polite"></small>';
    prices.before(filter);
    const query=filter.querySelector('input'),kind=filter.querySelector('select');
    const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
    function filterPrices(){
        const q=plain(query.value),rows=prices.querySelectorAll('[data-price-kind]');
        let count=0;
        for(const row of rows){
            if(!row.dataset.search)row.dataset.search=plain([...row.querySelectorAll('p.truncate')].map(n=>n.textContent).join(' '));
            row.hidden=Boolean(kind.value&&kind.value!==row.dataset.priceKind)||!row.dataset.search.includes(q);
            if(!row.hidden)count++;
        }
        filter.hidden=!rows.length;
        filter.querySelector('small').textContent=count?count+(count===1?' equipo':' equipos'):'Sin coincidencias. Prueba con otro nombre o filtro.';
    }
    new MutationObserver(filterPrices).observe(prices,{childList:true});
    query.oninput=kind.onchange=filterPrices;
    filterPrices();
    home.append(byId('gestor-public-name'),byId('gestor-advanced-toggle'));
    orders.id='dp-order-list';
    const history=byId('list-mis-pedidos').parentElement;
    history.querySelector('h3').textContent='Mis pedidos';
    byId('search-mi-historial').placeholder='Cliente, teléfono o equipo';
    byId('search-mi-historial').setAttribute('aria-label','Buscar por cliente, teléfono o equipo');
    const labels=['Todos','Pendientes','En camino','Entregados'];
    byId('my-orders-tabs').querySelectorAll('button').forEach((b,i)=>{if(labels[i])b.textContent=labels[i]});
    const tabs=byId('my-orders-tabs');
    const extraTab=(label,status)=>{
        const button=document.createElement('button');
        button.type='button';button.className='my-order-tab';button.textContent=label;
        button.onclick=()=>setMyOrdersFilter(status,button);
        return button;
    };
    const activeTab=extraTab('Activos','ACTIVOS');
    tabs.firstElementChild.after(activeTab);
    tabs.append(extraTab('Cancelados','Cancelado'));
    const showOrders=(active=false)=>{
        enter('pedidos');
        byId('search-mi-historial').value='';
        (active?activeTab:tabs.firstElementChild).click();
    };
    byId('gestor-today-orders').closest('button').onclick=()=>showOrders(true);
    const help=create('button','dp-help');
    help.type='button';help.textContent='?';help.title='Ayuda de esta sección';
    help.setAttribute('aria-label',help.title);help.setAttribute('aria-haspopup','dialog');
    help.onclick=()=>openSellerAcademy(help,({resumen:'inicio',pedidos:'historial',precios:'precios',comisiones:'comisiones',rendimiento:'resultados',mas:'ayuda',conexion:'conexion'})[root.dataset.panel==='mas'&&root.dataset.destination==='conexion'?'conexion':root.dataset.panel||root.dataset.destination]);
    heading.insertBefore(help,byId('dp-return'));
    root.prepend(heading,nav,tv);
    root.append(more,byId('pth-offline-work'));
    for(const [key,label] of Object.entries(sections)){
        const button=byId('btn-dash-'+key)||create('button','btn-dash-'+key);
        button.type='button';button.textContent=label;
        button.onclick=()=>enter(key);
        nav.append(button);
    }
    root.classList.add('dp');
    // Keep only a confirmed completion flag on this device. The server owns the vote.
    let poll;
    function clearPoll(){
        if(poll?.card.open)poll.card.close();
        poll?.card.remove();
        poll=null;
    }
    window.addEventListener('pth:session-changed',clearPoll);
    window.addEventListener('storage',event=>{
        if(poll && (event.key===poll.key && event.newValue==='1' || !poll.current()))clearPoll();
    });
    window.addEventListener('online',()=>{
        if(!root.classList.contains('hidden') && root.dataset.panel==='resumen')checkPoll();
    });
    async function checkPoll(){
        const user=window.currentUserData, id=user?.id, token=window.PTHSecureData?.token();
        if(poll && !poll.current())clearPoll();
        if(poll || !id || !token || window.isAdmin || !['gestor','subgestor'].includes(user.rol?.toLowerCase()) ||
            PTHSecureData.accountId()!==id || !navigator.onLine || offlineStorefront.usingCopy())return;
        const key='pth_telegram_answered_v1:'+id;
        try{if(localStorage.getItem(key)==='1')return;}catch{}
        const card=create('dialog','dp-telegram');
        const current=()=>poll?.card===card && PTHSecureData.token()===token &&
            PTHSecureData.accountId()===id && window.currentUserData?.id===id && !window.isAdmin;
        poll={card,key,current};
        async function completed(answer){
            const {data,error}=await supabaseClient.rpc('pth_telegram_poll',{
                p_id:id,p_token:token,p_answer:answer
            }).abortSignal(AbortSignal.timeout(15000));
            if(!current() || error || typeof data!=='boolean')throw Error('unconfirmed');
            if(data){
                try{localStorage.setItem(key,'1');}catch{}
                clearPoll();
            }
            return data;
        }
        try{if(await completed(null))return;}
        catch{if(current())clearPoll();return;}
        if(!current())return;
        if(root.dataset.panel!=='resumen' || !root.getClientRects().length ||
            document.querySelector('dialog[open]') || offlineStorefront.usingCopy())return clearPoll();
        card.setAttribute('aria-labelledby','dp-telegram-title');
        card.setAttribute('aria-describedby','dp-telegram-hint');
        card.innerHTML=`
            <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
                <circle cx="24" cy="24" r="24" fill="#148ac9"/>
                <path fill="white" d="M10 23 36 12Q38 11 37 15L33 35Q32 37 30 35L21 28 32 17 18 26 10 24Z"/>
            </svg>
            <h2 id="dp-telegram-title" tabindex="-1" autofocus>¿Utilizas Telegram?</h2>
            <p id="dp-telegram-hint">Toca una opción para guardar tu respuesta.</p>
            <div>
                <button type="button" value="ventas">Sí, para vender</button>
                <button type="button" value="personal">Sí, solo para uso personal</button>
                <button type="button" value="instalaria">No, pero lo instalaría si me ayuda a vender más</button>
                <button type="button" value="sin_interes">No me interesa</button>
            </div>
            <p role="status"></p>
            <button type="button" data-later>Ahora no</button>`;
        card.querySelector('[data-later]').onclick=()=>card.close();
        const status=card.querySelector('[role=status]');
        const buttons=card.querySelectorAll('button[value]');
        for(const button of buttons)button.onclick=async()=>{
            if(!current() || button.disabled)return;
            for(const b of buttons)b.disabled=true;
            status.textContent='Guardando…';
            try{if(await completed(button.value))return;}catch{}
            if(!current())return;
            status.textContent='No pudimos confirmar tu respuesta. Revisa tu conexión y vuelve a tocar la opción.';
            for(const b of buttons)b.disabled=false;
        };
        document.body.append(card);
        card.showModal();
    }
    function sync(section){
        syncTV();
        root.dataset.panel=section;
        more.hidden=section!=='mas';
        for(const k of Object.keys(sections))byId('btn-dash-'+k).setAttribute('aria-pressed',String(k===section));
        const portal=byId('gestor-services-link');
        service.hidden=portal.style.display==='none';
        service.textContent=portal.classList.contains('in-construction')?'Servicios en construcción':'Solicitar servicios';
        byId('dp-feedback').textContent=byId('work-feedback-link').textContent.trim();
        byId('btn-dash-precios').textContent=window.currentUserData?.parent_id?'Asignados':'Precios';
    }
    function enter(target){
        if(!isGestorCatalogMode()||offlineStorefront.usingCopy())return;
        const section=target==='conexion'?'mas':target;
        if(!Object.hasOwn(sections,section))return;
        if(section==='pedidos'||section==='mas'){
            showDashSection('resumen');
            home.classList.add('hidden');
            if(section==='pedidos')orders.classList.remove('hidden');
            sync(section);
        }else if(root.dataset.panel!==section||section==='resumen'||section==='precios'&&!prices.childElementCount)showDashSection(section);
        root.dataset.destination=target;
        if(target==='resumen')checkPoll();
        if(target==='conexion'){
            byId('pth-offline-work-title').focus({preventScroll:true});
            byId('pth-offline-work').scrollIntoView({block:'start'});
        }else window.scrollTo(0,0);
    }
    window.PTHDashboard={enter,sync,syncTV,orders:showOrders,leave:clearPoll};
})();
