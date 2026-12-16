const size = 16;
function describe(source, x, y, w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, x, y, w, h, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    const rgb = [], grey = [];
    for (let i = 0; i < data.length; i += 4) {
        rgb.push(data[i], data[i + 1], data[i + 2]);
        grey.push(data[i] * .3 + data[i + 1] * .59 + data[i + 2] * .11);
    }
    const mean = grey.reduce((s, v) => s + v, 0) / grey.length;
    const spread = Math.sqrt(grey.reduce((s, v) => s + (v - mean) ** 2, 0) / grey.length);
    const edges = grey.map((v, i) => {
        const dx = i % size ? v - grey[i - 1] : 0;
        const dy = i >= size ? v - grey[i - size] : 0;
        return Math.hypot(dx, dy) / Math.max(12, spread);
    });
    return { rgb, edges, spread };
}
function distance(a, b) {
    const diff = (u, v) => u.reduce((n, x, i) => n + Math.abs(x - v[i]), 0) / u.length;
    return diff(a.rgb, b.rgb) / 100 + diff(a.edges, b.edges);
}
async function loadIndex() {
    const items = await fetch("/api/v1/references").then(r => r.json());
    const sheets = await Promise.all(["objects", "products"].map(async (file) => {
        const img = new Image();
        img.src = "/static/" + file + ".jpg";
        await img.decode();
        return img;
    }));
    return items.map(p => {
        const studio = p.art >= 8, image = sheets[+studio];
        const columns = studio ? 3 : 4, i = studio ? p.art - 8 : p.art;
        const w = image.width / columns, h = image.height / 2;
        return { p, vec: describe(image, (i % columns) * w, Math.floor(i / columns) * h, w, h) };
    });
}
let index;
export async function nearest(source) {
    const vec = describe(source, 0, 0, source.width, source.height);
    if (vec.spread < 6)
        return [];
    const refs = await (index ??= loadIndex().catch(error => { index = undefined; throw error; }));
    return refs.map(({ p, vec: v }) => ({ p, d: distance(vec, v) }))
        .sort((a, b) => a.d - b.d).slice(0, 3).map(row => row.p);
}
const byId = (id) => document.getElementById(id);
const preview = byId("preview");
if (preview) {
    const matches = byId("local-results");
    let generation = 0;
    const reset = () => { generation++; matches.replaceChildren(); };
    byId("crop").addEventListener("input", reset);
    byId("crop").addEventListener("close", reset);
    byId("open-lens").onclick = () => {
        try {
            const frame = { time: Date.now(), data: preview.toDataURL("image/jpeg", .92) };
            sessionStorage.setItem("amo-transfer", JSON.stringify(frame));
            if (window.amoWorkspaceNavigate)
                window.amoWorkspaceNavigate("/lens#selection");
            else
                location.assign("/lens#selection");
        }
        catch {
            matches.textContent = "Cannot pass this selection. Open the video directly in Lens.";
        }
    };
    byId("local-search").onclick = async () => {
        const now = ++generation;
        matches.textContent = "Comparing locally…";
        try {
            const items = await nearest(preview);
            if (now !== generation)
                return;
            if (items.length)
                void workspace.patch({ event: { mode: "studio", q: items[0].name } });
            matches.textContent = items.length ? "Similar colors and shapes · Demo products" : "Try a more detailed crop.";
            for (const p of items) {
                const b = document.createElement("button");
                const img = document.createElement("span");
                const n = p.art < 8 ? p.art : p.art - 8;
                const columns = p.art < 8 ? 4 : 3;
                img.style.backgroundImage = "url(/static/" + (columns === 4 ? "objects" : "products") + ".jpg)";
                img.style.backgroundSize = columns * 100 + "% 200%";
                img.style.backgroundPosition = (n % columns) * 100 / (columns - 1) + "% " + Math.floor(n / columns) * 100 + "%";
                b.textContent = p.name + " · ₹" + (p.price / 100).toLocaleString("en-IN") + " · Save";
                b.prepend(img);
                b.onclick = async () => {
                    b.disabled = true;
                    try {
                        await workspace.change("saved", [p.id], true);
                        b.textContent = "Saved in Discover · " + p.name;
                    }
                    catch {
                        b.disabled = false;
                        b.textContent = "Retry saving " + p.name;
                    }
                };
                matches.append(b);
            }
        }
        catch {
            if (now === generation)
                matches.textContent = "Could not open reference images. Retry.";
        }
    };
}
