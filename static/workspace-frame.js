(() => {
    const baseRoutes = new Set(['/', '/lens', '/studio', '/compare', '/vault', '/account']);
    const parentShell = window.parent !== window;
    const send = (type, href) => window.parent.postMessage({ type, href }, location.origin);
    window.amoWorkspaceNavigate = (href) => {
        if (!parentShell) {
            location.assign(href);
            return;
        }
        const current = location.pathname.replace(/^\/_workspace/, '') + location.search + location.hash;
        if (href === current) location.reload();
        else send('amo:route', href);
    };
    if (parentShell) {
        document.addEventListener('click', event => {
            const anchor = event.target instanceof Element && event.target.closest('a[href]');
            if (!anchor || event.defaultPrevented || anchor.target || anchor.download ||
                event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            const url = new URL(anchor.href);
            if (url.origin !== location.origin || !baseRoutes.has(url.pathname)) {
                // Keep legacy collections and external pages outside the embedded workspace.
                if (url.origin !== location.origin) {
                    anchor.target = '_blank';
                    anchor.rel = 'noopener noreferrer';
                } else if (url.pathname === '/legacy') anchor.target = '_top';
                return;
            }
            event.preventDefault();
            send('amo:route', url.href);
        });
        document.addEventListener('keydown', event => {
            if (!event.defaultPrevented && !event.isComposing && (event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
                event.preventDefault();
                send('amo:command');
            }
        });
    }
    const panel = new URLSearchParams(location.search).get('panel');
    if (panel === 'account') document.getElementById('account')?.click();
    if (panel === 'compare') {
        void workspace.ready.then(() => document.getElementById('shortlist')?.click()).catch(() => {});
    }
})();
