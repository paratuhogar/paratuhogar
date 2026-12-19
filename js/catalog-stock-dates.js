// The first seller view and the full catalogue share only ids and timestamps.
// Prices, commissions, customer data and session credentials never enter this cache.
(function(root){
    'use strict';
    const storageKey = owner => 'pth_restock_v1:' + owner;
    function read(owner) {
        try {
            const stored = JSON.parse(localStorage.getItem(storageKey(owner)));
            if (stored?.dates && typeof stored.dates === 'object') return stored;
        } catch {}
        return {dates:{}};
    }
    function newest(products, dates) {
        const when = new Map(products.map(p => [p, Math.max(
            Date.parse(p.created_at || p.fecha) || 0, Number(dates[p.id]) || 0
        )]));
        return products.sort((a,b) => when.get(b)-when.get(a));
    }
    root.PTHStockDates = {read, storageKey, newest};
})(window);
