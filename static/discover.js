import { nearest } from "./vision.js";
const el = (selector) => document.querySelector(selector);
function node(tag, text = "", cls = "") {
    const item = document.createElement(tag);
    item.textContent = text;
    item.className = cls;
    return item;
}
function button(label, action, cls = "") {
    const b = node("button", label, cls);
    b.onclick = action;
    return b;
}
const edits = JSON.parse(el("#edit").textContent);
const fmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
const money = (amount) => fmt.format(amount / 100);
const panel = el("#details"), content = el("#body"), grid = el("#grid");
const form = el("#search"), q = el("#q"), kind = el("#kind");
const price = el("#limit"), sort = el("#sort");
let library = { saved: [], bag: [] }, offset = 0, timer = 0, pending;
let filters = new URLSearchParams();
let busy = false;
function notice(text) {
    el("#toast").textContent = text;
    clearTimeout(timer);
    timer = window.setTimeout(() => el("#toast").textContent = "", 2700);
}
function openPanel(title) {
    content.replaceChildren();
    el("#panel-title").textContent = title;
    if (!panel.open)
        panel.showModal();
    panel.scrollTop = 0;
}
el("#close").onclick = () => panel.close();
panel.onclick = e => { if (e.target === panel && (e.clientX < panel.getBoundingClientRect().left || e.clientY < 0))
    panel.close(); };
async function api(path, options) {
    const response = await fetch("/api/v1/" + path, options);
    const data = await response.json();
    if (!response.ok)
        throw Error(data.error || "Try again shortly.");
    return data;
}
const has = (s, id) => library[s].some(item => item.id === id);
function refresh() {
    el("#count").hidden = !library.bag.length;
    el("#count").textContent = String(library.bag.length);
    document.querySelectorAll("[data-heart]").forEach(b => {
        b.setAttribute("aria-pressed", String(has("saved", b.dataset.heart)));
    });
}
async function change(list, ids, active, after) {
    if (busy)
        return;
    busy = true;
    try {
        library = await workspace.change(list, ids, active);
        refresh();
        after?.();
        if (!panel.open)
            notice(active ? "Saved to your collection" : "Removed from saved");
    }
    catch (e) {
        const message = e instanceof Error ? e.message : "Try again.";
        if (panel.open)
            content.prepend(node("p", message, "error"));
        else
            notice(message);
    }
    finally {
        busy = false;
    }
}
// Price provenance comes straight from the record: bundled demo sources are labelled demo, everything else is a historical record.
const priceBadge = (p) => {
    const demo = /demo/i.test(p.source || "");
    const b = node("span", demo ? "Demo price" : "Historical price", "badge");
    b.dataset.kind = demo ? "demo" : "historical";
    return b;
};
function image(p) {
    const photo = node("div", "", "photo");
    if (p.art === null) {
        photo.classList.add("text-art");
        photo.textContent = p.kind;
        if (p.image) {
            const img = new Image();
            img.alt = "";
            img.loading = "lazy";
            img.src = p.image;
            img.onerror = () => photo.textContent = p.kind;
            photo.replaceChildren(img);
        }
    }
    else {
        const coast = p.art < 8, n = coast ? p.art : p.art - 8, columns = coast ? 4 : 3;
        photo.classList.add(coast ? "coast" : "office");
        photo.style.backgroundPosition = ((n % columns) * 100 / (columns - 1)) + "% " + Math.floor(n / columns) * 100 + "%";
    }
    return photo;
}
function favorite(p) {
    const b = button("", () => change("saved", [p.id], !has("saved", p.id)), "heart");
    b.append(el("#heart").content.cloneNode(true));
    b.dataset.heart = p.id;
    b.setAttribute("aria-label", "Save " + p.name);
    return b;
}
function card(p) {
    const item = node("article");
    const link = button("", () => details(p), "tile");
    const media = node("div", "", "media");
    media.append(image(p));
    const meta = node("span", "", "meta");
    meta.append(node("span", money(p.price), "price tnum"), priceBadge(p));
    link.append(media, node("small", p.kind, "kind"), node("strong", p.name), node("small", p.source, "src mono"), meta);
    item.append(link, favorite(p));
    return item;
}
function details(p) {
    openPanel("Quick look");
    const media = node("div", "", "media");
    media.append(image(p), favorite(p));
    content.append(media, node("small", p.kind + " · " + p.source, "mono"), node("h3", p.name), node("strong", money(p.price), "price tnum"), priceBadge(p), node("p", p.reason || "Verify price and availability before purchase."));
    if (p.url) {
        const link = node("a", "Visit retailer ↗", "quiet");
        link.href = p.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        content.append(link);
    }
    const compare = button("", async () => {
        try {
            await workspace.toggle(p.id);
            label();
        }
        catch {
            compare.textContent = "Retry comparison";
        }
    }, "quiet");
    const label = () => compare.textContent = workspace.state.pair.some(x => x.id === p.id) ? "Remove from comparison" : workspace.state.pair.length === 2 ? "Replace first comparison item" : "Add to comparison";
    label();
    content.append(compare);
    const added = has("bag", p.id);
    content.append(button(added ? "View bag" : "Add to bag", () => added ? shelf("bag") : change("bag", [p.id], true, () => shelf("bag")), "ink"));
    const related = button("Find similar →", () => {
        panel.close();
        form.reset();
        q.value = p.tags.split(" ").slice(0, 3).join(" ") || p.name.slice(0, 45);
        reveal();
        submit();
    }, "quiet");
    content.append(related);
    refresh();
}
function listItems(items, list) {
    items.forEach(p => {
        const row = node("div", "", "line");
        const view = button("", () => details(p));
        const desc = node("div", p.name);
        desc.append(node("small", money(p.price) + " · " + p.source));
        view.append(image(p), desc);
        row.append(view);
        if (list) {
            const remove = button("×", () => change(list, [p.id], false, () => shelf(list)), "remove");
            remove.setAttribute("aria-label", "Remove " + p.name);
            row.append(remove);
        }
        else
            row.append(favorite(p));
        content.append(row);
    });
    refresh();
}
function shelf(list) {
    const items = library[list];
    openPanel(list === "bag" ? "Your bag" : "Saved");
    if (!items.length) {
        content.append(node("p", list === "bag" ? "Your bag is empty." : "Use the heart on any product to shape your recommendations."), button("Discover products", () => { panel.close(); goGrid(); }, "ink"));
        return;
    }
    listItems(items, list);
    if (list === "bag") {
        content.append(node("h3", "Subtotal " + money(items.reduce((n, p) => n + p.price, 0))), node("p", "One of each item · Demo and historical prices only. No checkout."));
    }
    else {
        content.append(button("Refresh my recommendations", () => { panel.close(); form.reset(); submit(); }, "ink"));
    }
}
el("#saved").onclick = e => { e.preventDefault(); shelf("saved"); };
el("#bag").onclick = e => { e.preventDefault(); shelf("bag"); };
function goGrid() { el("#browse").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }
function reveal() { form.hidden = false; el("#filters").setAttribute("aria-expanded", "true"); goGrid(); q.focus({ preventScroll: true }); }
el("#find").onclick = reveal;
el("#filters").onclick = () => {
    form.hidden = !form.hidden;
    el("#filters").setAttribute("aria-expanded", String(!form.hidden));
};
async function render(append = false) {
    pending?.abort();
    const ctrl = pending = new AbortController();
    if (!append) {
        offset = 0;
        grid.replaceChildren();
    }
    el("#more").hidden = true;
    const status = el("#status");
    status.textContent = "Finding products…";
    const params = new URLSearchParams(filters);
    params.set("offset", String(offset));
    try {
        const page = await api("discover?" + params, { signal: ctrl.signal });
        if (ctrl.signal.aborted)
            return;
        if (kind.options.length === 1)
            page.kinds.forEach(k => kind.add(new Option(k, k)));
        kind.value = filters.get("kind") || "";
        status.textContent = page.total ? (filters.size ? page.total + " results" : "") : "Nothing fits yet. Adjust your search or budget.";
        const cards = page.items.map(card);
        cards.forEach((item, i) => item.style.animationDelay = (i % 4) * 55 + "ms");
        grid.append(...cards);
        offset += cards.length;
        el("#more").hidden = offset >= page.total;
        refresh();
    }
    catch {
        if (!ctrl.signal.aborted)
            status.replaceChildren(button("Could not load products. Retry", () => render(append)));
    }
}
function submit() {
    filters = new URLSearchParams();
    if (q.value.trim())
        filters.set("q", q.value.trim());
    if (kind.value)
        filters.set("kind", kind.value);
    if (price.value)
        filters.set("limit", price.value);
    if (sort.value !== "best")
        filters.set("sort", sort.value);
    el("#heading").textContent = filters.size ? "Your matches" : "Picked for you";
    history.pushState(null, "", filters.size ? "?" + filters : "/");
    void workspace.search(q.value.trim(), "discover", sort.value);
    goGrid();
    void render();
}
form.onsubmit = e => { e.preventDefault(); submit(); };
el("#clear").onclick = e => { e.preventDefault(); form.reset(); submit(); };
el("#more").onclick = () => render(true);
const slides = [
    { title: "Coastal", sub: "details.", src: "coast.jpg", tags: ["Sunglasses", "Raffia tote"], ids: [1, 0], items: [0, 1, 3, 4, 5] },
    { title: "Find it", sub: "in frame.", src: "loft.jpg", tags: ["Headphones", "Desk lamp"], ids: [8, 9], items: [8, 9, 10, 11] }
];
const initial = Number(el(".hero").hasAttribute("data-studio"));
let current = initial;
async function featureProducts() {
    if (!current)
        return edits;
    return api("references");
}
async function showEdit(tag) {
    if (current && !el(".hero").hasAttribute("data-studio")) {
        location.assign("/studio");
        return;
    }
    const slide = slides[current];
    openPanel(tag === undefined ? "Shop the edit" : "Quick look");
    content.textContent = "Loading…";
    try {
        const rows = await featureProducts();
        if (!panel.open || content.textContent !== "Loading…")
            return;
        const items = slide.items.map(id => rows.find(p => p.art === id)).filter((p) => !!p);
        if (tag !== undefined) {
            const product = items.find(p => p.art === slide.ids[tag]);
            if (product)
                details(product);
            else
                content.textContent = "Item unavailable.";
            return;
        }
        content.replaceChildren();
        listItems(items);
        const total = items.reduce((n, p) => n + p.price, 0);
        content.append(button("Add edit · " + money(total), () => change("bag", items.map(p => p.id), true, () => shelf("bag")), "ink"));
        if (current)
            content.append(button("Open interactive studio ↗", () => location.assign("/studio"), "quiet"));
    }
    catch {
        content.textContent = "Edit unavailable. Try again.";
    }
}
const tags = document.querySelectorAll(".tag");
tags.forEach((b, i) => b.onclick = () => showEdit(i));
function move() {
    current = 1 - current;
    const slide = slides[current], hero = el(".hero");
    hero.classList.toggle("loft", !!current);
    const img = el(".image img");
    img.src = "/static/" + slide.src;
    img.alt = current ? "Desk accessories at sunset" : "The coastal edit";
    el("#number").textContent = current === initial ? "01" : "02";
    el("#scene-title").textContent = slide.title + " " + slide.sub;
    el("#readout").textContent = "Select a box to search the catalog";
    tags.forEach((b, i) => b.firstChild.textContent = slide.tags[i] + " ");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        img.animate([{ opacity: .35, transform: "scale(1.07)" }, { opacity: 1, transform: "scale(1)" }], { duration: 850, easing: "ease-out" });
    }
}
el("#prev").onclick = el("#next").onclick = move;
el("#shop").onclick = () => showEdit();
await workspace.ready;
function sync() {
    library = workspace.library;
    refresh();
    if (panel.open && ["Saved", "Your bag"].includes(el("#panel-title").textContent || ""))
        shelf(el("#panel-title").textContent === "Saved" ? "saved" : "bag");
}
sync();
window.addEventListener("listschange", sync);
window.addEventListener("sortchange", () => { sort.value = workspace.state.sort; submit(); });
const params = new URLSearchParams(location.search);
const requested = params.get("panel");
params.delete("panel");
if (requested === "saved" || requested === "bag") {
    shelf(requested);
    history.replaceState(null, "", "/");
}
filters = params;
q.value = params.get("q") || "";
sort.value = params.get("sort") || workspace.state.sort;
if (sort.value !== "best")
    filters.set("sort", sort.value);
price.value = params.get("limit") || "";
if (params.has("q") || params.has("kind") || params.has("limit")) {
    el("#heading").textContent = "Your matches";
    reveal();
}
await render();
window.addEventListener("popstate", () => location.reload());
const picker = el("#photo-file");
el("#photo-find").onclick = () => picker.click();
picker.onchange = async () => {
    const file = picker.files?.[0];
    if (!file)
        return;
    picker.value = "";
    if (file.size > 10_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        notice("Select a JPEG, PNG or WebP up to 10 MB.");
        return;
    }
    openPanel("Visual matches");
    content.textContent = "Matching on this device…";
    try {
        const bitmap = await createImageBitmap(file, { resizeWidth: 320, resizeHeight: 320 });
        const matches = await nearest(bitmap).finally(() => bitmap.close());
        if (!panel.open || content.textContent !== "Matching on this device…")
            return;
        content.textContent = matches.length ? "Closest colors and shapes in our illustrated catalog. Your image stays on this device." : "Try a closer shot with more detail.";
        listItems(matches);
        if (matches.length)
            void workspace.patch({ event: { mode: "photo", q: matches[0].name } });
    }
    catch {
        content.textContent = "Could not match that photo. Try a JPEG.";
    }
};
