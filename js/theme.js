// Inlined after the initial catalogue request. The light storefront makes no extra request.
(function () {
    'use strict';
    const key = 'pth-theme', html = document.documentElement;
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    let preference, sheet;
    try { preference = localStorage.getItem(key); } catch (_) {}
    function label() {
        const button = document.getElementById('pth-theme');
        if (!button) return;
        button.title = html.classList.contains('dark') ? 'Activar modo claro' : 'Activar modo nocturno';
        button.setAttribute('aria-label', button.title);
    }
    function apply() {
        const night = preference === 'dark' || (preference !== 'light' && system.matches);
        if (night && !sheet && !document.getElementById('pth-product-theme')) {
            sheet = document.createElement('link');
            sheet.rel = 'stylesheet';
            sheet.href = '/css/night.css?v=20261219-ficha1';
            sheet.onerror = () => {
                sheet.remove();
                sheet = null;
                preference = 'light';
                apply();
            };
            document.head.append(sheet);
        }
        html.classList.toggle('dark', night);
        html.classList.toggle('light', !night);
        label();
    }
    apply();
    system.addEventListener?.('change', apply);
    window.addEventListener('storage', event => {
        if (event.key === key || event.key === null) {
            preference = event.newValue;
            apply();
        }
    });
    document.addEventListener('DOMContentLoaded', () => {
        label();
        document.getElementById('pth-theme')?.addEventListener('click', () => {
            preference = html.classList.contains('dark') ? 'light' : 'dark';
            try { localStorage.setItem(key, preference); } catch (_) {}
            apply();
        });
    });
})();
