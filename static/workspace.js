"use strict";
const workspace = (() => {
    const get = (id) => document.getElementById(id);
    const params = new URLSearchParams(location.search);
    const profile = get('profile-panel'), form = get('identity'), pref = get('preference');
    const warn = get('sync-error');
    let state = { generation: "", handle: null, q: '', sort: 'best', history: [], pair: [], comparable: false, mixes: [] }, library = { saved: [], bag: [] };
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('amo-sync');
    async function request(path, method = 'GET', data) {
        const headers = new Headers({ 'Content-Type': 'application/json' });
        if (method !== 'GET' || path === 'library') {
            if (!state.generation)
                throw Error('Reload to reconnect.');
            headers.set('X-Workspace', state.generation);
        }
        const response = await fetch('/api/v1/' + path, { method, headers, body: JSON.stringify(data), signal: AbortSignal.timeout(8500), keepalive: method !== 'GET' });
        const payload = await response.json();
        if (response.status === 409 && payload.error?.startsWith('Session'))
            location.replace(location.pathname);
        if (!response.ok)
            throw Error(payload.error || 'Please retry.');
        return payload;
    }
    function links(q) {
        document.querySelectorAll('[data-route]').forEach(a => {
            const dest = new URL(a.href);
            dest.search = q ? '?q=' + encodeURIComponent(q) : '';
            a.href = dest.href;
        });
    }
    function publish(next) {
        state = next;
        get('account').textContent = state.handle || 'Sign in';
        get('owner').textContent = state.handle ? 'Signed in as ' + state.handle + ' · Selections expire after 30 days.' : 'Guest workspace · Signing in switches collections. Guest items do not transfer.';
        form.querySelectorAll('label,div').forEach(x => x.hidden = !!state.handle);
        get('logout').hidden = !state.handle;
        pref.value = state.sort;
        get('recent').replaceChildren();
        for (const event of state.history) {
            const a = document.createElement('a');
            a.href = (event.mode === 'studio' ? '/studio' : ['photo', 'discover'].includes(event.mode) ? '/' : '/lens') + '?q=' + encodeURIComponent(event.q);
            a.textContent = event.mode + ' · ' + event.q + ' ↗';
            get('recent').append(a);
        }
        get('erase').hidden = !state.history.length;
        get('shortlist').querySelector('span').textContent = state.pair.length ? ' ' + state.pair.length : '';
        window.dispatchEvent(new Event('workspacechange'));
    }
    function updateLists(data) {
        library = data;
        const badge = get('bag-size') || get('count');
        badge.textContent = String(data.bag.length);
        badge.hidden = !data.bag.length;
        window.dispatchEvent(new Event('listschange'));
    }
    async function load() {
        try {
            const data = await request('workspace');
            if (state.generation && state.generation !== data.generation) {
                location.reload();
                return;
            }
            publish(data);
            if (!params.has('q'))
                links(data.q);
            updateLists(await request('library'));
            warn.hidden = true;
        }
        catch {
            warn.hidden = false;
        }
    }
    links(params.get('q') || '');
    const ready = load();
    let queue = ready;
    function serial(action) {
        const next = queue.then(action);
        queue = next.catch(() => { warn.hidden = false; });
        return next;
    }
    function patch(data) {
        return serial(async () => {
            const result = await request('workspace', 'PATCH', typeof data === 'function' ? data() : data);
            publish(result);
            channel?.postMessage('refresh');
            return result;
        });
    }
    function change(list, ids, active) {
        return serial(async () => {
            const result = await request('library', 'PUT', { list, ids, active });
            updateLists(result);
            channel?.postMessage('refresh');
            return result;
        });
    }
    function search(q, mode, sort) {
        links(q);
        const event = q ? { q, mode } : undefined;
        return patch({ q, event, sort }).catch(() => undefined);
    }
    function showPair(pair = state.pair) {
        const root = get('pair');
        root.replaceChildren();
        const minPrice = pair.length === 2 && state.comparable && pair[0].price !== pair[1].price ? Math.min(pair[0].price, pair[1].price) : null;
        for (const row of pair) {
            const block = document.createElement('div'), strong = document.createElement('strong'), price = document.createElement('p');
            block.className = 'pair-card' + (minPrice !== null && row.price === minPrice ? ' lowest' : '');
            if (minPrice !== null && row.price === minPrice) {
                const badge = document.createElement('span');
                badge.className = 'lowest-pill';
                badge.textContent = 'Lowest recorded';
                block.append(badge);
            }
            strong.textContent = row.source;
            price.textContent = '₹' + (row.price / 100).toLocaleString('en-IN');
            if (row.image) {
                const image = new Image();
                image.alt = '';
                image.src = row.image;
                image.onerror = () => image.hidden = true;
                block.append(image);
            }
            const link = document.createElement('a');
            link.textContent = row.name + ' ↗';
            link.href = row.url || '/?q=' + encodeURIComponent(row.name);
            if (row.url) {
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
            }
            block.append(strong, price, link);
            if (row.id) {
                const remove = document.createElement('button');
                remove.textContent = 'Remove';
                remove.onclick = async () => { try {
                    await toggle(row.id);
                    showPair();
                }
                catch {
                    get('difference').textContent = 'Unable to remove. Retry.';
                } };
                block.append(remove);
            }
            root.append(block);
        }
        const lensLink = get('comparison').querySelector('a[data-route]');
        if (lensLink)
            lensLink.hidden = location.pathname.endsWith('/lens');
        get('difference').textContent = pair.length === 2 && !state.comparable ? 'Different products, so their prices are not compared.' : pair.length === 2 ? 'Recorded gap ₹' + (Math.abs(pair[0].price - pair[1].price) / 100).toLocaleString('en-IN') + '. Matched by title only. Models and dates may differ. Verify prices at the store.' : 'Select two products in Discover or Video Lens to compare.';
        get('comparison').showModal();
    }
    function toggle(id) {
        return patch(() => {
            const ids = state.pair.map(p => p.id);
            return { compare: ids.includes(id) ? ids.filter(x => x !== id) : [...ids.slice(-1), id] };
        });
    }
    get('shortlist').onclick = () => showPair();
    get('account').onclick = () => profile.showModal();
    document.querySelectorAll('.dismiss').forEach(b => b.onclick = () => b.closest('dialog').close());
    profile.onclose = () => { form.reset(); get('auth-error').textContent = ''; };
    form.onsubmit = async (e) => {
        e.preventDefault();
        const btn = e.submitter;
        btn.disabled = true;
        try {
            await queue;
            await request('account', 'POST', { ...Object.fromEntries(new FormData(form)), action: btn.value });
            channel?.postMessage('account');
            location.replace(location.pathname);
        }
        catch (error) {
            get('auth-error').textContent = String(error);
            btn.disabled = false;
        }
    };
    pref.onchange = async () => { try {
        await patch({ sort: pref.value });
        window.dispatchEvent(new Event('sortchange'));
    }
    catch {
        pref.value = state.sort;
        get('auth-error').textContent = 'Preference unavailable.';
    } };
    get('erase').onclick = () => { links(''); void patch({ clear: true, q: '' }); };
    warn.querySelector('button').onclick = () => location.reload();
    if (channel)
        channel.onmessage = e => { if (e.data === 'account')
            location.replace(location.pathname);
        else
            void serial(load); };
    window.addEventListener('pageshow', e => { if (e.persisted)
        location.reload(); });
    return { ready, request, patch, change, toggle, search, showPair, links, get state() { return state; }, get library() { return library; } };
})();
