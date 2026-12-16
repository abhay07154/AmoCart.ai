// Pricing is always derived by the server. Only product IDs are saved.
const mixTab = $("#mix-tab");
const build = $("#build");
const slider = $("#budget-slider");
const limit = $("#limit");
const summary = $("#summary");
const save = $("#save-mix");
const addMix = $("#add-mix");
const feedback = $("#mix-feedback");
const pins = new Set();
let candidates = [];
let picked = [];
let sourceScene;
let pendingMix;
let debounce;

function showMix(active) {
  $("#products-pane").hidden = active;
  $("#mix-pane").hidden = !active;
  $("#products-tab").setAttribute("aria-pressed", String(!active));
  mixTab.setAttribute("aria-pressed", String(active));
}

function invalidate() {
  clearTimeout(debounce);
  pendingMix?.abort();
  picked = [];
  save.disabled = addMix.disabled = true;
  feedback.textContent = "";
}

function resetMix() {
  invalidate();
  showMix(false);
  candidates = [];
  mixTab.disabled = build.disabled = true;
}

function setCandidates(items, selection) {
  candidates = items.filter(item => Number.isSafeInteger(item.recorded_sale_price_paise));
  sourceScene = selection;
  mixTab.disabled = build.disabled = !candidates.length;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function openMix() {
  stopTour();
  showMix(true);
  highlight(-1);
  pins.clear();
  slider.max = Math.max(1000, Math.ceil(candidates.reduce((sum, item) =>
    sum + item.recorded_sale_price_paise, 0) / 10000) * 100);
  slider.value = limit.value;
  $("#choices").replaceChildren(...candidates.map(product => {
    const row = element("button", "", "choice");
    row.setAttribute("aria-pressed", "false");
    const name = element("span", product.name);
    name.append(element("small", formatPrice(product.recorded_sale_price_paise)));
    const pin = element("span", "Pin", "pin");
    row.append(productThumb(product), name, pin);
    row.onclick = () => {
      if (pins.has(product.id)) pins.delete(product.id);
      else pins.add(product.id);
      row.setAttribute("aria-pressed", String(pins.has(product.id)));
      pin.textContent = pins.has(product.id) ? "Pinned" : "Pin";
      recalculate();
    };
    if (isDemo && !videoEmpty.hidden) {
      const index = sheet.indexOf(product.id.split("-")[1]);
      if (index >= 0 && index < spots.length) linkPreview(row, index);
    }
    return row;
  }));
  recalculate();
  if (matchMedia("(max-width:900px)").matches) $("#catalog-heading").scrollIntoView();
}

async function postCatalog(route, data, signal) {
  const response = await fetch(route, {
    method: "POST", headers: {"Content-Type":"application/json"},
    body: JSON.stringify(data), signal,
  });
  if (!response.ok) throw new Error("Catalog request failed");
  return response.json();
}

function recalculate() {
  invalidate();
  if (!limit.validity.valid) {
    $("#choices").querySelectorAll(".included").forEach(row => row.classList.remove("included"));
    summary.textContent = "Enter a whole amount from ₹0 to ₹10,00,00,000.";
    return;
  }
  summary.textContent = "Finding a mix…";
  const budget = limit.valueAsNumber * 100;
  const controller = new AbortController();
  pendingMix = controller;
  debounce = setTimeout(async () => {
    try {
      const data = await postCatalog("/api/mix", {
        ids: candidates.map(item => item.id), required: [...pins], limit: budget,
      }, controller.signal);
      if (controller.signal.aborted) return;
      picked = candidates.filter(item => data.picked.includes(item.id));
      [...$("#choices").children].forEach((row, i) =>
        row.classList.toggle("included", picked.includes(candidates[i])));
      summary.textContent = data.shortfall
        ? "Add " + formatPrice(data.shortfall) + " to cover your pins."
        : picked.length
          ? picked.length + " of " + candidates.length + " fit · " + formatPrice(data.subtotal) +
            " · " + formatPrice(budget - data.subtotal) + " left"
          : "No items fit. Raise the budget to " +
            formatPrice(Math.min(...candidates.map(p => p.recorded_sale_price_paise))) + ".";
      save.disabled = addMix.disabled = !picked.length;
    } catch {
      if (!controller.signal.aborted) {
        summary.textContent = "Mix unavailable. Adjust the budget to retry.";
        $("#choices").querySelectorAll(".included").forEach(row => row.classList.remove("included"));
      }
    }
  }, 90);
}

mixTab.onclick = build.onclick = openMix;
$("#products-tab").onclick = () => showMix(false);
slider.oninput = () => { limit.value = slider.value; recalculate(); };
limit.oninput = () => { slider.value = limit.value; recalculate(); };

function addSelection(items, selection) {
  for (const product of items) {
    if (!cartItems.has(product.id)) cartItems.set(product.id, {product, selection});
  }
  syncCart(items.map(item=>item.id),true);
  drawCart();
  $("#view-cart").click();
}
addMix.onclick = () => addSelection(picked, sourceScene ?? scene);

const library = $("#library");
const savedMessage = $("#saved-message");
save.onclick=async()=>{
  try{
    await workspace.patch({mix:picked.map(item=>item.id)});
    feedback.textContent="Saved to your workspace.";
  }catch{feedback.textContent="Could not save mix. Check connection or remove a saved mix."}
};
function updateCount(){
  const count=workspace.state.mixes.length;
  $("#saved-count").textContent=count?" "+count:"";
}
workspace.ready.then(updateCount);
window.addEventListener("workspacechange",updateCount);

async function renderLibrary() {
  const host = $("#collection");
  host.replaceChildren();
  savedMessage.textContent = "Loading saved mixes…";
  try {
    await workspace.ready; const rows = workspace.state.mixes.slice();
    if (!library.open) return;
    savedMessage.textContent = rows.length ? "" : "Build a budget mix to save your first selection.";
    for (const record of rows.sort((a, b) => b.date - a.date)) {
      const section = document.createElement("section");
      const content = element("div", "Refreshing prices…");
      const actions = element("div", "", "saved-actions");
      const remove = element("button", "Remove");
      remove.onclick = async () => {
        try {
          await workspace.patch({remove:record.ids});
          section.remove();
          if (!host.children.length) savedMessage.textContent = "No saved mixes.";
          updateCount();
        } catch { savedMessage.textContent = "Could not remove this mix."; }
      };
      actions.append(remove);
      section.append(content, actions);
      host.append(section);
      postCatalog("/api/selection", record.ids).then(({matches}) => {
        if (matches.some(item => !Number.isSafeInteger(item.recorded_sale_price_paise))) throw new Error("Unpriced");
        const total = matches.reduce((sum, item) => sum + item.recorded_sale_price_paise, 0);
        content.replaceChildren(element("strong", formatPrice(total)));
        for (const product of matches) {
          const line = element("div", "", "saved-item");
          line.append(productThumb(product), element("span", product.name));
          content.append(line);
        }
        const add = element("button", "Add to cart", "btn primary");
        add.onclick = () => { library.close(); addSelection(matches); };
        actions.prepend(add);
      }).catch(() => { content.textContent = "This selection is unavailable. Try reopening Saved."; });
    }
  } catch { savedMessage.textContent = "This browser cannot access saved mixes."; }
}
$("#saved").onclick = () => {
  stopTour();
  clip.pause();
  library.showModal();
  renderLibrary();
};


// The old on-device store remains intact. Only import into a guest workspace on request.
const importMixes=$("#import-mixes");
workspace.ready.then(async()=>{
  if(workspace.state.handle||!window.indexedDB?.databases)return;
  const name="amocart-"+document.body.dataset.catalog;
  try{
    if(!(await indexedDB.databases()).some(db=>db.name===name))return;
    importMixes.hidden=false;
    importMixes.onclick=()=>{
      const open=indexedDB.open(name);
      open.onerror=()=>savedMessage.textContent="Device storage unavailable.";
      open.onsuccess=()=>{
        const db=open.result;
        const read=db.transaction("mixes").objectStore("mixes").getAll();
        db.close();
        read.onsuccess=async()=>{
          try{
            for(const record of read.result)await workspace.patch({mix:record.ids});
            await renderLibrary();
            importMixes.hidden=true;
          }catch{savedMessage.textContent="Some mixes could not be imported. Original copies remain on this device."}
        };
      };
    };
  }catch{importMixes.hidden=true}
});
