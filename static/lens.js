import { classify } from './classifier.js';
const el = (id) => document.getElementById(id);
const movie = el('movie'), photo = el('photo'), stage = el('stage'), box = el('box'), crop = el('crop'), query = el('query'), signal = el('signal'), seek = el('seek'), file = el('file'), notice = el('notice'), items = el('items'), order = el('order');
let rows = [], version = 0, source = '', term = '', ready = false;
async function api(path, data) {
    const r = await fetch('/api/v1/' + path, { ...(data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}), signal: AbortSignal.timeout(12000) });
    const result = await r.json();
    if (!r.ok)
        throw Error(result.error || 'Please retry.');
    return result;
}
function link(url, label) {
    const a = document.createElement('a');
    a.href = url;
    a.rel = 'noopener noreferrer';
    a.target = '_blank';
    a.textContent = label;
    return a;
}
const compare = el("compare");
const chosen = (id) => workspace.state.pair.some(x => x.id === id);
function refresh() {
    const count = workspace.state.pair.length;
    compare.hidden = !count;
    compare.textContent = count === 2 ? "Compare two listings →" : "View shortlist · 1 of 2";
    document.querySelectorAll('#items input').forEach(x => {
        x.checked = chosen(x.dataset.key);
        x.disabled = !x.checked && count === 2;
    });
    document.querySelectorAll('.save-offer').forEach(b => {
        const saved = workspace.library.saved.some(x => x.id === b.dataset.key);
        b.textContent = saved ? "♥" : "♡";
        b.setAttribute('aria-pressed', String(saved));
    });
}
compare.onclick = () => workspace.showPair();
window.addEventListener('workspacechange', refresh);
window.addEventListener('listschange', refresh);
const retailer = el('retailer');
retailer.onchange = () => { render(); saveFilter(); };
function saveFilter() {
    const url = new URL(location.href);
    if (retailer.value)
        url.searchParams.set("store", retailer.value);
    else
        url.searchParams.delete("store");
    if (!url.searchParams.has("q") && term)
        url.searchParams.set("q", term);
    history.replaceState(null, "", url);
}
function render() {
    items.replaceChildren();
    const list = rows.filter(row => !retailer.value || retailer.value === row.store);
    el('count').textContent = list.length + ' listings';
    const priced = list.filter((r) => r.paise !== null);
    const existingSummary = document.querySelector('.price-summary');
    existingSummary?.remove();
    if (priced.length) {
        const lowest = priced.reduce((a, b) => b.paise < a.paise ? b : a);
        const highest = priced.reduce((a, b) => b.paise > a.paise ? b : a);
        const stores = new Set(priced.map(r => r.store)).size;
        const bar = document.createElement('div');
        bar.className = 'price-summary';
        const lowEl = document.createElement('strong');
        lowEl.textContent = 'From ₹' + (lowest.paise / 100).toLocaleString('en-IN') + (list.length > 1 ? ' · different products' : '');
        const rangeEl = document.createElement('span');
        rangeEl.textContent = lowest.paise === highest.paise
            ? stores + (stores === 1 ? ' store' : ' stores')
            : 'Range ₹' + (lowest.paise / 100).toLocaleString('en-IN') + ' – ₹' + (highest.paise / 100).toLocaleString('en-IN') + ' · ' + stores + (stores === 1 ? ' store' : ' stores');
        bar.append(lowEl, rangeEl);
        items.before(bar);
    }
    if (order.selectedIndex)
        list.sort((a, b) => a.paise === null ? 1 : b.paise === null ? -1 : (a.paise - b.paise) * (order.selectedIndex === 1 ? 1 : -1));
    for (const row of list) {
        const card = document.createElement('article'), info = document.createElement('div'), store = document.createElement('small'), price = document.createElement('strong'), img = new Image();
        store.textContent = row.store + ' · ' + (row.shopping ? 'Google Shopping · ' + row.date : row.date || 'Date unknown');
        price.textContent = row.paise === null ? 'Price unavailable' : '₹' + (row.paise / 100).toLocaleString('en-IN');
        info.append(store, link(row.url, row.name), price);
        const fallback = document.createElement('span');
        fallback.className = 'fallback';
        fallback.textContent = row.store[0];
        fallback.title = 'Image unavailable';
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => img.replaceWith(fallback);
        if (row.image)
            img.src = row.image;
        const arrow = link(row.url, '↗');
        arrow.setAttribute('aria-label', row.shopping ? 'Open Google Shopping' : 'Open ' + row.store);
        const pin = document.createElement('input');
        const id = row.id;
        if (id && row.paise !== null) {
            pin.type = "checkbox";
            pin.dataset.key = id;
            pin.setAttribute("aria-label", "Compare " + row.name);
            pin.onchange = async () => {
                pin.disabled = true;
                try {
                    await workspace.toggle(id);
                }
                catch {
                    notice.textContent = "Comparison unavailable. Retry.";
                }
                refresh();
            };
            const save = document.createElement("button");
            save.className = "save-offer";
            save.dataset.key = id;
            save.setAttribute("aria-label", "Save " + row.name);
            save.onclick = async () => {
                save.disabled = true;
                try {
                    await workspace.change("saved", [id], !workspace.library.saved.some(x => x.id === id));
                }
                catch {
                    notice.textContent = "Could not update Saved. Retry.";
                }
                finally {
                    save.disabled = false;
                }
            };
            card.append(pin, row.image ? img : fallback, info, save);
        }
        else
            card.append(row.image ? img : fallback, info, arrow);
        items.append(card);
    }
    refresh();
    items.scrollTop = 0;
}
const orders = ['best', 'low', 'high'];
function preferred() { order.selectedIndex = Math.max(0, orders.indexOf(workspace.state.sort)); render(); }
order.onchange = () => { render(); void workspace.patch({ sort: orders[order.selectedIndex] }); };
window.addEventListener('sortchange', preferred);
function cancel() {
    refresh();
    version++;
    box.classList.remove('busy');
    document.querySelector('.price-summary')?.remove();
    retailer.replaceChildren(new Option("All stores", ""));
    rows = [];
    items.replaceChildren();
    el('stores').replaceChildren();
    el('count').textContent = 'Matches';
    notice.textContent = '';
}
async function search(live = false, record = true) {
    await workspace.ready;
    term = query.value.trim();
    if (!term) {
        notice.textContent = "Enter a product name.";
        return;
    }
    if (record) {
        history.replaceState(null, "", "/lens?q=" + encodeURIComponent(term));
        void workspace.search(term, photo.hidden ? "video" : "image");
    }
    cancel();
    const stamp = version;
    const q = encodeURIComponent(term);
    el('stores').append(link('https://www.amazon.in/s?k=' + q, 'Amazon.in ↗'), link('https://www.flipkart.com/search?q=' + q, 'Flipkart ↗'));
    notice.textContent = 'Searching…';
    try {
        const data = await api('offers', { q: term, live });
        if (stamp !== version)
            return;
        rows = data.items;
        for (const store of new Set(rows.map(r => r.store)))
            retailer.add(new Option(store, store));
        const filter = new URLSearchParams(location.search).get('store');
        if (filter && rows.some(r => r.store === filter))
            retailer.value = filter;
        notice.textContent = [data.message, rows.length ? 'Similar items, not verified matches. Select two to compare. Verify historical prices at the store.' : 'No listings found. Try fewer words or open a store below.'].join(' ');
        render();
    }
    catch (error) {
        if (stamp === version)
            notice.textContent = error instanceof Error && error.message.includes('minute') ? error.message : 'Search unavailable. Retry or open a store below.';
    }
}
el('search').onsubmit = e => { e.preventDefault(); void search(); };
el('live').onclick = () => void search(true);
const demo = [.76, .74, .21, .16];
let rect = demo;
function draw() {
    const [x, y, w, h] = rect;
    Object.assign(box.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' });
}
function pause() { movie.pause(); }
let validCrop = false;
function invalidate() {
    validCrop = false;
    crop.hidden = false;
    el('cloud').disabled = true;
    version++;
    box.classList.remove('busy');
    crop.getContext('2d').clearRect(0, 0, 224, 224);
    el('alternatives').replaceChildren();
    signal.textContent = 'Select or identify again';
}
async function identify(record = true) {
    if (!ready || photo.hidden && movie.seeking)
        return;
    pause();
    cancel();
    draw();
    invalidate();
    const stamp = version;
    const [x, y, w, h] = rect;
    const media = photo.hidden ? movie : photo;
    const W = photo.hidden ? movie.videoWidth : photo.naturalWidth, H = photo.hidden ? movie.videoHeight : photo.naturalHeight;
    el('alternatives').replaceChildren();
    query.value = '';
    signal.textContent = 'Identifying locally…';
    box.classList.add('busy');
    try {
        crop.getContext('2d').drawImage(media, x * W, y * H, w * W, h * H, 0, 0, 224, 224);
        validCrop = true;
        el("cloud").disabled = false;
        const guesses = await classify(crop);
        if (stamp !== version)
            return;
        box.classList.remove('busy');
        const first = guesses[0];
        const certain = first?.score >= .2;
        signal.textContent = certain ? 'MODEL GUESS · ' + Math.floor(first.score * 100) + '%' : 'Unsure · try another crop';
        for (const guess of guesses.slice(certain ? 1 : 0).filter(g => g.score > .05)) {
            const btn = document.createElement('button');
            btn.textContent = guess.name;
            btn.onclick = () => { query.value = guess.name; void search(); };
            el('alternatives').append(btn);
        }
        if (certain) {
            query.value = { mouse: "Computer mouse", notebook: "Laptop", lampshade: "Lamp" }[first.name] || first.name;
            await search(false, record);
        }
        else
            notice.textContent = 'Pause on a sharper frame or type a product above.';
    }
    catch {
        if (stamp === version) {
            box.classList.remove('busy');
            signal.textContent = 'Model unavailable · type a name';
        }
    }
}
function point(e) {
    const r = stage.getBoundingClientRect();
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
}
const clamp = (v, max = 1) => Math.min(max, Math.max(0, v));
let start = null;
stage.onpointerdown = e => {
    if (!ready || !e.isPrimary)
        return;
    pause();
    cancel();
    invalidate();
    stage.setPointerCapture(e.pointerId);
    start = point(e);
    box.classList.add('drawing');
};
stage.onpointermove = e => {
    if (!start || !e.isPrimary)
        return;
    const [a, b] = start, [x, y] = point(e);
    rect = [Math.min(a, x), Math.min(b, y), Math.abs(x - a), Math.abs(y - b)];
    draw();
};
stage.onpointercancel = () => { start = null; box.classList.remove('drawing'); };
stage.onpointerup = e => {
    if (!start || !e.isPrimary)
        return;
    const [x, y] = point(e);
    if (Math.abs(x - start[0]) < .04 || Math.abs(y - start[1]) < .04)
        rect = [clamp(x - .16, .68), clamp(y - .2, .6), .32, .4];
    else
        rect = [Math.min(start[0], x), Math.min(start[1], y), Math.abs(x - start[0]), Math.abs(y - start[1])];
    start = null;
    box.classList.remove('drawing');
    void identify();
};
stage.onkeydown = e => {
    if (e.key === 'Enter')
        return void identify();
    const move = { ArrowLeft: [-.03, 0, 0], ArrowRight: [.03, 0, 0], ArrowUp: [0, -.03, 0], ArrowDown: [0, .03, 0], '+': [0, 0, .04], '-': [0, 0, -.04] };
    const delta = move[e.key];
    if (!delta)
        return;
    e.preventDefault();
    pause();
    invalidate();
    const w = Math.max(.05, clamp(rect[2] + delta[2])), h = Math.max(.05, clamp(rect[3] + delta[2]));
    rect = [clamp(rect[0] + delta[0], 1 - w), clamp(rect[1] + delta[1], 1 - h), w, h];
    draw();
};
el('scan').onclick = () => void identify();
const clock = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
movie.ontimeupdate = () => {
    seek.value = String(movie.currentTime);
    el('time').textContent = clock(movie.currentTime);
    if (!source)
        el('scene').textContent = movie.currentTime < 5 ? '01  /  Golden hour' : '02  /  On the coast';
};
movie.onloadeddata = () => {
    if (!photo.hidden || ready)
        return;
    if (!Number.isFinite(movie.duration))
        return failed();
    ready = true;
    seek.max = String(movie.duration);
    el('duration').textContent = clock(movie.duration);
    if (location.hash === '#selection')
        return;
    const carried = !source && new URLSearchParams(location.search).get("q");
    if (carried) {
        signal.textContent = "Workspace search";
        query.value = carried.slice(0, 120);
        crop.hidden = true;
        void search(false, false);
    }
    else
        void identify(!!source);
};
photo.onload = () => { if (!photo.hidden) {
    ready = true;
    void identify();
} };
function failed() { ready = false; cancel(); signal.textContent = 'Unsupported file'; notice.textContent = 'Try an MP4, JPEG or PNG.'; }
movie.onerror = () => { if (photo.hidden)
    failed(); };
photo.onerror = failed;
el('play').onclick = () => movie.paused ? void movie.play().catch(failed) : pause();
movie.onseeking = () => { if (photo.hidden)
    invalidate(); };
movie.onplay = () => { invalidate(); box.hidden = true; el('play').textContent = 'Ⅱ'; el('play').setAttribute('aria-label', 'Pause video'); };
movie.onpause = () => { box.hidden = false; el('play').textContent = '▶'; el('play').setAttribute('aria-label', 'Play video'); };
seek.oninput = () => { pause(); movie.currentTime = Number(seek.value); };
el('second').onclick = () => {
    pause();
    const next = movie.currentTime < 5;
    movie.currentTime = next ? 5.1 : 0;
    rect = next ? [.25, .25, .5, .5] : demo;
    draw();
    movie.addEventListener('seeked', () => void identify(), { once: true });
};
el('upload').onclick = () => file.click();
el('reset').onclick = () => window.amoWorkspaceNavigate ? window.amoWorkspaceNavigate('/lens') : location.assign('/lens');
file.onchange = () => {
    const f = file.files?.[0];
    if (!f)
        return;
    pause();
    cancel();
    invalidate();
    ready = false;
    query.value = '';
    el('alternatives').replaceChildren();
    crop.getContext('2d').clearRect(0, 0, 224, 224);
    history.replaceState(null, '', '/lens');
    workspace.links('');
    if (source)
        URL.revokeObjectURL(source);
    source = URL.createObjectURL(f);
    file.value = '';
    const image = ['image/png', 'image/jpeg', 'image/webp'].includes(f.type);
    movie.hidden = image;
    photo.hidden = !image;
    seek.parentElement.hidden = image;
    el('second').hidden = true;
    el('scene').textContent = image ? 'Local photo' : 'Local video';
    rect = [.25, .25, .5, .5];
    draw();
    if (image)
        photo.src = source;
    else if (f.type.startsWith('video/'))
        movie.src = source;
    else
        failed();
};
await workspace.ready;
order.selectedIndex = Math.max(0, orders.indexOf(workspace.state.sort));
refresh();
draw();
if (location.hash === '#selection') {
    try {
        const data = sessionStorage.getItem('amo-transfer');
        sessionStorage.removeItem('amo-transfer');
        const frame = JSON.parse(data || 'null');
        if (!frame || Date.now() - frame.time > 30000 || !frame.data.startsWith('data:image/jpeg;base64,'))
            throw Error();
        pause();
        cancel();
        invalidate();
        ready = false;
        movie.hidden = true;
        photo.hidden = false;
        seek.parentElement.hidden = true;
        el('second').hidden = true;
        el('scene').textContent = 'Studio selection';
        rect = [0, 0, 1, 1];
        draw();
        photo.src = frame.data;
        history.replaceState(null, '', '/lens');
    }
    catch {
        history.replaceState(null, '', '/lens');
        notice.textContent = 'Selection expired. Open the source again.';
    }
}
else if (movie.readyState >= 2)
    movie.onloadeddata(new Event('loadeddata'));
el('cloud').onclick = async () => {
    if (!ready || !validCrop || (photo.hidden && (!movie.paused || movie.seeking)) || box.classList.contains('busy') || !confirm('Send this single crop to Google Gemini? Free-tier inputs may be used to improve Google products. Avoid private content.'))
        return;
    const stamp = ++version;
    signal.textContent = 'Asking Gemini…';
    try {
        const data = await api('identify', { consent: true, crop: crop.toDataURL('image/jpeg', .85) });
        if (stamp !== version || !validCrop)
            return;
        signal.textContent = 'GEMINI GUESS';
        query.value = data.name;
        await search();
    }
    catch (e) {
        if (stamp === version)
            signal.textContent = String(e);
    }
};
api('sources').then(s => { el('cloud').hidden = !s.cloud; el('live').hidden = !s.live; }).catch(() => { notice.textContent = 'Optional providers unavailable.'; });
