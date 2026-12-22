/* Loaded with the work shell. Fetch only when an authenticated seller opens Academia. */
(function (root) {
    'use strict';
    const path = '/guias/guia-gestores.pdf';
    async function edition(signal) {
        const response = await root.fetch('/guias/gestores.json', { cache:'no-cache', credentials:'same-origin', signal });
        if (!response.ok) return null;
        const value = await response.json();
        if (!value || !/^[a-f0-9]{64}$/.test(value.lessonsSha256)) return null;
        const info = { version: value.lessonsSha256.slice(0,16), changes:value.changes, clips:value.clips };
        if (value.published !== true || value.status !== 'final' || value.path !== path ||
            !Number.isSafeInteger(value.bytes) || value.bytes < 10 || value.bytes > 5000000 ||
            !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(value.revision) ||
            value.updatedAt !== value.revision.split('.')[0] || !/^[a-f0-9]{64}$/.test(value.sha256)) return info;
        const date = new Date(value.updatedAt + 'T12:00:00Z');
        if (!Number.isFinite(+date) || date.toISOString().slice(0,10) !== value.updatedAt) return info;
        return {...info, url: path + '?v=' + value.revision, bytes:value.bytes, date};
    }
    async function available(info,signal) {
        if (!info?.url) return false;
        const pdf = await root.fetch(info.url,{ method:'HEAD', cache:'no-cache', credentials:'same-origin', signal });
        const size = pdf.headers.get('content-length');
        return pdf.ok && /^application\/pdf(?:;|$)/i.test(pdf.headers.get('content-type') || '') &&
            (size === null || Number(size) === info.bytes);
    }
    root.PTHGuide = { edition, available };
})(window);
