const fileInput = document.querySelector("#video-file");
const openVideoBtn = document.querySelector("#open-video-btn");
const stageOpenTriggers = document.querySelectorAll(".stage-open-trigger");
const videoStage = document.querySelector("#video-stage");
const videoEmpty = document.querySelector("#video-empty");
const videoError = document.querySelector("#video-error");
const clip = document.querySelector("#clip");
const playToggle = document.querySelector("#play-toggle");
const iconPlay = playToggle.querySelector(".icon-play");
const iconPause = playToggle.querySelector(".icon-pause");
const stepBack = document.querySelector("#step-back");
const stepForward = document.querySelector("#step-forward");
const timeReadout = document.querySelector("#time-readout");
const scrubber = document.querySelector("#timeline-scrubber");
const markScene = document.querySelector("#mark-scene");
const savedScenesEl = document.querySelector("#saved-scenes");
const videoStatus = document.querySelector("#video-status");
const sceneStatus = document.querySelector("#scene-status");
const searchForm = document.querySelector("#search");
const searchSubmit = document.querySelector("#search-submit");
const results = document.querySelector("#results");
const resultsStatus = document.querySelector("#results-status");
const resultsEmpty = document.querySelector("#results-empty");
const resultsError = document.querySelector("#results-error");
const clearSearchBtn = document.querySelector("#clear-search");
const retrySearchBtn = document.querySelector("#retry-search");
const cart = document.querySelector("#cart");
const cartStatus = document.querySelector("#cart-status");
const cartEmptyBox = document.querySelector("#cart-empty");
const cartSubtotalBadge = document.querySelector("#cart-subtotal-badge");
const analyze = document.querySelector("#analyze-frame");
const analysisStatus = document.querySelector("#analysis-status");
const priceSourceLabel = document.body.dataset.priceLabel || "Historical price";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const cartItems = new Map();
const savedScenes = [];

let videoUrl;
let scene;
let searchController;
let analysisController;
let lastVisual = false;

function formatClock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function setVideoControlsEnabled(enabled) {
  playToggle.disabled = !enabled;
  stepBack.disabled = !enabled;
  stepForward.disabled = !enabled;
  scrubber.disabled = !enabled;
  markScene.disabled = !enabled;
  if (analyze) analyze.disabled = !enabled;
}

function syncPlayState() {
  const playing = !clip.paused && !clip.ended;
  iconPlay.hidden = playing;
  iconPause.hidden = !playing;
  playToggle.setAttribute("aria-label", playing ? "Pause video" : "Play video");
}

function syncTimeline() {
  const duration = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration : 0;
  const current = Number.isFinite(clip.currentTime) ? clip.currentTime : 0;
  timeReadout.textContent = `${formatClock(current)} / ${formatClock(duration)}`;
  scrubber.max = duration ? String(duration) : "100";
  scrubber.value = String(current);
  const pct = duration > 0 ? Math.min(100, Math.max(0, (current / duration) * 100)) : 0;
  scrubber.style.setProperty("--progress", `${pct}%`);
}

function seekToScene(targetScene) {
  if (!targetScene || clip.hidden || !Number.isFinite(targetScene.seconds)) return;
  clip.pause();
  const maxTime = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration : targetScene.seconds;
  clip.currentTime = Math.min(maxTime, Math.max(0, targetScene.seconds));
  scene = targetScene;
  sceneStatus.textContent = `Scene saved at ${scene.seconds.toFixed(1)} seconds.`;
  syncTimeline();
  drawSavedScenes();
}

function drawSavedScenes() {
  savedScenesEl.replaceChildren();
  for (const item of savedScenes) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "scene-chip";
    chip.textContent = formatClock(item.seconds);
    const isActive = scene && Math.abs(scene.seconds - item.seconds) < 0.05 && scene.file === item.file;
    chip.setAttribute("aria-pressed", isActive ? "true" : "false");
    chip.setAttribute("aria-label", `Jump to saved scene at ${item.seconds.toFixed(1)} seconds`);
    chip.addEventListener("click", () => seekToScene(item));
    savedScenesEl.append(chip);
  }
}

function triggerVideoPicker() {
  fileInput.click();
}

openVideoBtn.addEventListener("click", triggerVideoPicker);
for (const btn of stageOpenTriggers) {
  btn.addEventListener("click", triggerVideoPicker);
}

fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  if (!file) return;
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  scene = undefined;
  savedScenes.length = 0;
  switchSource(true);
  drawSavedScenes();
  analysisController?.abort();
  if (analyze) {
    analysisStatus.textContent = "Preview and compare on this device.";
  }
  setVideoControlsEnabled(false);
  videoEmpty.hidden = true;
  videoError.hidden = true;
  videoStage.dataset.state = "loading";
  sceneStatus.textContent = "No scene selected.";
  videoStatus.textContent = "Loading video…";
  videoUrl = URL.createObjectURL(file);
  clip.hidden = false;
  clip.src = videoUrl;
  syncTimeline();
  syncPlayState();
});

clip.addEventListener("loadeddata", () => {
  videoStage.dataset.state = "ready";
  videoEmpty.hidden = true;
  videoError.hidden = true;
  setVideoControlsEnabled(true);
  videoStatus.textContent = "Video ready.";
  syncTimeline();
  syncPlayState();
});

clip.addEventListener("durationchange", syncTimeline);
clip.addEventListener("timeupdate", syncTimeline);
clip.addEventListener("seeked", syncTimeline);
clip.addEventListener("play", syncPlayState);
clip.addEventListener("pause", syncPlayState);
clip.addEventListener("ended", syncPlayState);

clip.addEventListener("click", () => {
  if (clip.hidden || playToggle.disabled) return;
  if (clip.paused) {
    clip.play().catch(() => {});
  } else {
    clip.pause();
  }
});

clip.addEventListener("error", () => {
  analysisController?.abort();
  setVideoControlsEnabled(false);
  scene = undefined;
  savedScenes.length = 0;
  drawSavedScenes();
  clip.hidden = true;
  videoEmpty.hidden = true;
  videoError.hidden = false;
  videoStage.dataset.state = "error";
  sceneStatus.textContent = "No scene selected.";
  videoStatus.textContent = "This video format could not be played.";
  syncTimeline();
  syncPlayState();
});

playToggle.addEventListener("click", () => {
  if (clip.paused) {
    clip.play().catch(() => {});
  } else {
    clip.pause();
  }
});

stepBack.addEventListener("click", () => {
  clip.currentTime = Math.max(0, clip.currentTime - 5);
  syncTimeline();
});

stepForward.addEventListener("click", () => {
  const duration = Number.isFinite(clip.duration) ? clip.duration : clip.currentTime + 5;
  clip.currentTime = Math.min(duration, clip.currentTime + 5);
  syncTimeline();
});

scrubber.addEventListener("input", () => {
  const nextTime = Number(scrubber.value);
  if (Number.isFinite(nextTime)) {
    clip.currentTime = nextTime;
    syncTimeline();
  }
});

function saveScene() {
  clip.pause();
  const fileName = fileInput.files[0]?.name || "video";
  const rounded = Math.round(clip.currentTime * 10) / 10;
  const existing = savedScenes.find((s) => s.file === fileName && Math.abs(s.seconds - rounded) < 0.05);
  scene = existing || { file: fileName, seconds: rounded };
  if (!existing) {
    savedScenes.push(scene);
    savedScenes.sort((a, b) => a.seconds - b.seconds);
  }
  sceneStatus.textContent = `Scene saved at ${scene.seconds.toFixed(1)} seconds.`;
  drawSavedScenes();
}

markScene.addEventListener("click", saveScene);

const canvas = $("#preview");
const crop = $("#crop");
function previewCrop() {
  const w = clip.videoWidth / $("#zoom").value;
  const h = clip.videoHeight / $("#zoom").value;
  const x = (clip.videoWidth - w) * $("#pan-x").value / 100;
  const y = (clip.videoHeight - h) * $("#pan-y").value / 100;
  const scale = Math.min(1, 512 / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext("2d").drawImage(clip, x, y, w, h, 0, 0, canvas.width, canvas.height);
}

analyze?.addEventListener("click", () => {
  if (clip.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || clip.seeking) return;
  clip.pause();
  $("#zoom").value = 1;
  $("#pan-x").value = $("#pan-y").value = 50;
  previewCrop();
  crop.showModal();
});
crop?.addEventListener("input", previewCrop);
$("#send")?.addEventListener("click", async () => {
  crop.close();
  const capturedScene = {
    file: fileInput.files[0].name,
    seconds: Math.round(clip.currentTime * 10) / 10,
  };
  const frame = canvas.toDataURL("image/jpeg", 0.72);
  if (atob(frame.split(",")[1]).length > 140000) {
    analysisStatus.textContent = "Image is too large. Zoom in on a smaller area and try again.";
    return;
  }
  const controller = new AbortController();
  analysisController = controller;
  analyze.disabled = true;
  analysisStatus.textContent = "Analyzing frame…";
  try {
    const response = await fetch(analyze.dataset.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frame }),
      signal: controller.signal,
    });
    const data = await response.json();
    if (controller.signal.aborted) return;
    if (!response.ok) {
      analysisStatus.textContent = data.error || "Frame analysis failed. Use catalog search.";
      return;
    }
    if (!data.q) {
      analysisStatus.textContent = "No retail item was identified. Move to another frame or search the catalog.";
      return;
    }
    analysisStatus.textContent = `Searching for “${data.q}”. Confirm the item before adding it.`;
    searchForm.elements.q.value = data.q;
    runSearch(capturedScene, true);
  } catch {
    if (!controller.signal.aborted) analysisStatus.textContent = "Frame analysis failed. Use catalog search.";
  } finally {
    if (!controller.signal.aborted) analyze.disabled = false;
  }
});

function categoryCode(category) {
  const parts = String(category || "Item").split("|");
  const leaf = (parts[parts.length - 1] || "Item").trim();
  return leaf.slice(0, 3).toUpperCase();
}

function productThumb(product) {
  const thumb = document.createElement("div");
  thumb.className = "product-thumb";
  thumb.setAttribute("aria-hidden", "true");
  const i = sheet.indexOf(product.id.split("-")[1]);
  if (isDemo && i >= 0) {
    thumb.style.backgroundPosition = (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%";
  } else {
    thumb.classList.add("neutral");
    thumb.textContent = categoryCode(product.category);
  }
  return thumb;
}

function formatPrice(paise) {
  return paise === null || paise === undefined
    ? "Price unavailable"
    : currency.format(paise / 100);
}

function drawCart() {
  $("#quantity").textContent = cartItems.size;
  $("#keep").hidden = !cartItems.size;
  $("#keep").textContent = "Sync with bag";
  results.querySelectorAll("button").forEach(btn => {
    const added = cartItems.has(btn.dataset.id);
    btn.textContent = added ? "✓" : "+";
    btn.classList.toggle("added", added);
    btn.setAttribute("aria-label", added ? "View cart with " + btn.dataset.name : "Add " + btn.dataset.name + " to cart");
  });
  let subtotal = 0;
  let pricedCount = 0;
  cart.replaceChildren();
  for (const { product, selection } of cartItems.values()) {
    const row = document.createElement("li");
    row.className = "cart-item";

    const info = document.createElement("div");
    info.className = "product-info";

    const name = document.createElement("strong");
    name.className = "product-name";
    name.textContent = product.name;

    const meta = document.createElement("div");
    meta.className = "cart-item-meta";

    const price = document.createElement("span");
    price.className = "product-price";
    price.textContent = formatPrice(product.recorded_sale_price_paise);
    meta.append(price);

    if (selection) {
      const tsBtn = document.createElement("button");
      tsBtn.type = "button";
      tsBtn.className = "timestamp-link";
      tsBtn.textContent = `${selection.file} · ${selection.seconds.toFixed(1)}s`;
      tsBtn.setAttribute("aria-label", `Jump to ${selection.file} at ${selection.seconds.toFixed(1)} seconds`);
      tsBtn.addEventListener("click", () => { $("#basket").close(); seekToScene(selection); });
      meta.append(tsBtn);
    }

    info.append(name, meta);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-secondary btn-remove";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${product.name}`);
    remove.addEventListener("click", () => {
      cartItems.delete(product.id);
      syncCart([product.id],false);
      drawCart();
      $("#basket .close").focus();
    });

    row.append(productThumb(product), info, remove);
    if (product.recorded_sale_price_paise !== null && product.recorded_sale_price_paise !== undefined) {
      subtotal += product.recorded_sale_price_paise;
      pricedCount += 1;
    }
    cart.append(row);
  }

  if (!cartItems.size) {
    cartEmptyBox.classList.remove("has-items");
    cartStatus.textContent = "No items saved yet";
    cartSubtotalBadge.hidden = true;
    cartSubtotalBadge.textContent = "";
  } else {
    const formattedSubtotal = currency.format(subtotal / 100);
    cartEmptyBox.classList.add("has-items");
    cartStatus.textContent = `${cartItems.size} selected · recorded subtotal for ${pricedCount} priced items ${formattedSubtotal}`;
    cartSubtotalBadge.hidden = false;
    cartSubtotalBadge.textContent = formattedSubtotal;
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  stopTour();
  selectTab(false);
  analysisController?.abort();
  if (analyze && !clip.hidden && videoStage.dataset.state === "ready") {
    analyze.disabled = false;
    analysisStatus.textContent = "";
  }
  rememberQuery();
  runSearch(scene);
});

clearSearchBtn.addEventListener("click", () => {
  searchForm.elements.q.value = "";
  searchForm.elements.q.focus();
  rememberQuery();
  runSearch(scene);
});

retrySearchBtn.addEventListener("click", () => {
  runSearch(scene, lastVisual);
});

async function runSearch(selection, visual = false) {
  resetMix();
  lastVisual = visual;
  searchController?.abort();
  const controller = new AbortController();
  searchController = controller;
  const query = new URLSearchParams(new FormData(searchForm));
  if (visual) query.set("mode", "visual");
  highlight(-1);
  results.replaceChildren();
  resultsEmpty.hidden = true;
  resultsError.hidden = true;
  searchSubmit.disabled = true;
  resultsStatus.textContent = "Searching…";
  results.setAttribute("aria-busy", "true");
  try {
    const response = await fetch(`${searchForm.dataset.endpoint}?${query}`, { signal: controller.signal });
    if (!response.ok) throw new Error("Catalog request failed");
    const data = await response.json();
    if (controller.signal.aborted) return;

    if (featured) {
      data.matches = sheet.slice(0, 4).map(code =>
        data.matches.find(product => product.id.split("-")[1] === code)).filter(Boolean);
      data.total = data.matches.length;
    }
    $("#suggestion").hidden = !data.suggestion;
    $("#suggestion").textContent = "Search for “" + data.suggestion + "”";
    $("#suggestion").onclick = () => browse(false, data.suggestion);
    if (!data.total) {
      resultsStatus.textContent = "No matching products. Try a shorter search.";
      resultsEmpty.hidden = false;
      return;
    }

    setCandidates(data.matches, selection);
    resultsStatus.textContent = `Showing ${data.matches.length} of ${data.total} matches`;
    for (const product of data.matches) {
      const row = document.createElement("li");
      row.className = "product-card";
      if (isDemo && !videoEmpty.hidden) {
        const spotIndex = sheet.indexOf(product.id.split("-")[1]);
        if (spotIndex >= 0 && spotIndex < spots.length) {
          row.dataset.spot = spotIndex;
          linkPreview(row, spotIndex);
        }
      }

      const thumb = productThumb(product);

      const info = document.createElement("div");
      info.className = "product-info";

      const name = document.createElement("strong");
      name.className = "product-name";
      name.textContent = product.name;

      const price = document.createElement("span");
      price.className = "product-price";
      price.textContent = formatPrice(product.recorded_sale_price_paise);

      const source = document.createElement("span");
      source.className = "product-source";
      const leafCategory = String(product.category || "").split("|").pop();
      source.textContent = leafCategory ? `${priceSourceLabel} · ${leafCategory}` : priceSourceLabel;

      info.append(name, price, source);

      const add = document.createElement("button");
      add.type = "button";
      add.className = "btn btn-mint btn-sm";
      add.dataset.id = product.id;
      add.dataset.name = product.name;
      add.setAttribute("aria-label", `Add ${product.name} to cart`);
      add.addEventListener("click", () => {
        if (cartItems.has(product.id)) return $("#view-cart").click();
        cartItems.set(product.id, { product, selection: selection ?? scene });
        syncCart([product.id],true);
        $("#view-cart").animate([{transform:"scale(1.08)"}, {transform:"scale(1)"}],
          matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260);
        drawCart();
      });

      row.append(thumb, info, add);
      row.style.animationDelay = results.children.length * 32 + "ms";
      results.append(row);
    }
    drawCart();
  } catch {
    if (!controller.signal.aborted) {
      resultsStatus.textContent = "Catalog search failed. Try again.";
      resultsError.hidden = false;
    }
  } finally {
    if (!controller.signal.aborted) {
      results.setAttribute("aria-busy", "false");
      searchSubmit.disabled = false;
    }
  }
}

syncTimeline();
function rememberQuery(){
  const value=searchForm.elements.q.value.trim();
  history.replaceState(null,"",value?"/studio?q="+encodeURIComponent(value):"/studio");
  void workspace.search(value,"studio");
}
let writes=0,rollback=false;
function restoreCart(){
  if(writes)return;
  const products=workspace.library.bag.filter(p=>p.studio);
  const retained=new Set(products.map(p=>p.id));
  for(const key of cartItems.keys())if(!retained.has(key))cartItems.delete(key);
  for(const row of products)if(!cartItems.has(row.id)){
    cartItems.set(row.id,{product:{...row,category:row.kind,recorded_sale_price_paise:row.price}});
  }
  drawCart();
}
async function syncCart(ids,active){
  writes++;
  try{
    for(let i=0;i<ids.length;i+=18)await workspace.change("bag",ids.slice(i,i+18),active);
    $("#keep").textContent="Added to bag · Sync again";
  }catch{
    rollback=true;
    cartStatus.textContent="Bag unavailable. Retry or reload.";
  }finally{
    writes--;
    if(!writes&&rollback){
      rollback=false;
      restoreCart();
      cartStatus.textContent="Update failed. Restored the last synced bag. Retry the change.";
    }
  }
}
document.addEventListener("DOMContentLoaded",async()=>{
  await workspace.ready;
  restoreCart();
  window.addEventListener("listschange",restoreCart);
  const q=new URLSearchParams(location.search).get("q");
  if(q)browse(false,q.slice(0,120));else runSearch();
});
$("#keep").onclick=()=>syncCart([...cartItems.keys()],true);
