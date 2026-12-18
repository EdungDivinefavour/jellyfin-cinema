export {};

window.__cinemaBootAt = Date.now();
console.info('[Jellyfin] boot');

window.setTimeout(() => {
    if (window.__cinemaDidPaint) return;
    console.error('[Jellyfin] boot watchdog: index module did not paint', Date.now() - (window.__cinemaBootAt || 0));
}, 15000);

import('./index')
    .then(() => {
        console.info('[Jellyfin] index evaluated', Date.now() - (window.__cinemaBootAt || 0));
    })
    .catch(error => {
        console.error('[Jellyfin] index failed to load', error);
        const container = document.getElementById('reactRoot') ?? document.body;
        window.__cinemaDidPaint = true;
        const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
        container.innerHTML = `<main style="min-height:100vh;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font-family:Outfit,sans-serif,Arial"><div style="max-width:440px;padding:40px 36px;background:#0c0c0c;border:1px solid rgba(255,255,255,.08);border-radius:16px"><p style="margin:0 0 16px;color:#E50914;font-weight:700;letter-spacing:.22em">JELLYFIN</p><h1 style="margin:0 0 12px">Jellyfin failed to start</h1><pre style="white-space:pre-wrap;color:#b3b3b3">${message}</pre><button type="button" onclick="location.reload()" style="background:#E50914;color:#fff;border:0;border-radius:6px;padding:12px 24px;cursor:pointer">Reload</button></div></main>`;
    });
