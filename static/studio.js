// Curated scene positions are independent of the optional vision provider.
const $ = (selector) => document.querySelector(selector);
const spots = [...document.querySelectorAll(".spot")];
const sheet = ["AUD", "LMP", "MSE", "STD", "USB", "BTL"];
const isDemo = !$("#filters").hidden;
const frames = [...document.querySelectorAll("#strip button")];
const sequence = frames.map(frame => Number(frame.dataset.view));
let featured = isDemo;
let view = 0;
let tourTimer;

function stopTour() {
  clearInterval(tourTimer);
  tourTimer = null;
  $("#tour-play").setAttribute("aria-label", "Play scene tour");
  $("#tour-play path").setAttribute("d", "M7 4v16l13-8Z");
}

function setView(next) {
  view = (next + spots.length + 1) % (spots.length + 1);
  frames.forEach(button =>
    button.setAttribute("aria-pressed", String(Number(button.dataset.view) === view)));
  const target = spots[view - 1];
  $("#photo").style.transformOrigin = target ? target.style.left + " " + target.style.top : "center";
  $("#photo").style.transform = target ? "scale(1.65)" : "none";
  $("#tour-title").textContent = target?.dataset.term || "Golden hour";
  $("#ticks").replaceChildren(...Array.from({length: spots.length + 1}, (_, i) => {
    const tick = document.createElement("i");
    if (i === sequence.indexOf(view)) tick.className = "active";
    return tick;
  }));
  spots.forEach(spot => {
    spot.hidden = Boolean(target && target !== spot);
    spot.classList.toggle("zoomed", Boolean(target));
  });
}

function selectTab(active) {
  featured = active;
  $("#featured").setAttribute("aria-pressed", String(active));
  $("#all").setAttribute("aria-pressed", String(!active));
}

function browse(active, query = "") {
  selectTab(active);
  $("#query").value = query;
  workspace.links(query);
  runSearch(scene);
}

function findSpot(index) {
  setView(index);
  highlight(-1);
  const term = spots[index - 1]?.dataset.term;
  browse(!term && isDemo, term || "");
}

spots.forEach((spot, i) => spot.onclick = () => {
  stopTour();
  findSpot(i + 1);
  rememberQuery();
  if (!$(".editor-column").classList.contains("cinema") && matchMedia("(max-width: 900px)").matches) $("#catalog-heading").scrollIntoView();
});
$("#query").addEventListener("focus", stopTour);
function step(direction) {
  findSpot(sequence[(sequence.indexOf(view) + direction + frames.length) % frames.length]);
}
frames.forEach(frame => frame.onclick = () => { stopTour(); findSpot(Number(frame.dataset.view)); });
$("#prev").onclick = () => { stopTour(); step(-1); };
$("#next").onclick = () => { stopTour(); step(1); };
$("#tour-play").onclick = () => {
  if (tourTimer) return stopTour();
  $("#tour-play").setAttribute("aria-label", "Pause scene tour");
  $("#tour-play path").setAttribute("d", "M8 5v14m8-14v14");
  const advance = () => {
    step(1);
    if (!view) stopTour();
  };
  tourTimer = setInterval(advance, 3400);
  advance();
};
setView(0);
$("#featured").onclick = () => { stopTour(); setView(0); browse(true); };
$("#all").onclick = () => { stopTour(); setView(0); browse(false); };
$("#view-cart").onclick = () => { stopTour(); clip.pause(); $("#basket").showModal(); };
document.querySelectorAll(".close").forEach(btn => btn.onclick = () => btn.closest("dialog").close());

function switchSource(local) {
  stopTour();
  setView(0);
  $("#tour").hidden = local;
  $("#strip").hidden = local;
  cinema(false);
  $(".timeline-card").hidden = !local;
  $("#back-sample").hidden = !local;
  $("#filters").hidden = local || !isDemo;
  $("#hint").textContent = local
    ? "Video stays local. Save a timestamp, then search the catalog." +
      (analyze ? " Use Find visually for on-device matching." : " AI search is off.")
    : "Select a tag to find a product, or open your own video.";
  for (const item of cartItems.values()) item.selection = undefined;
  drawCart();
  browse(!local && isDemo);
}

$("#back-sample").onclick = () => {
  analysisController?.abort();
  clip.pause();
  clip.removeAttribute("src");
  clip.load();
  URL.revokeObjectURL(videoUrl);
  fileInput.value = "";
  clip.hidden = videoError.hidden = true;
  videoEmpty.hidden = false;
  scene = undefined;
  savedScenes.length = 0;
  switchSource(false);
};


function cinema(enabled) {
  $(".editor-column").classList.toggle("cinema", enabled);
  $("#wide").setAttribute("aria-pressed", String(enabled));
  $(".side-panel").inert = enabled;
  $(".shell").inert = enabled; $(".scene-tools").inert = enabled;
  $("footer").inert = enabled;
}
$("#wide").onclick = () => cinema(!$(".editor-column").classList.contains("cinema"));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && $(".editor-column").classList.contains("cinema")) cinema(false);
});
$("#home").onclick = () => {
  if (!$("#back-sample").hidden) return $("#back-sample").click();
  stopTour();
  findSpot(0);
};

// A pointer or keyboard focus previews the corresponding item without changing results.
function highlight(index) {
  spots.forEach((spot, i) => spot.classList.toggle("linked", i === index));
  document.querySelectorAll(".product-card").forEach(row =>
    row.classList.toggle("linked", index >= 0 && Number(row.dataset.spot) === index));
}
function linkPreview(node, index) {
  for (const type of ["pointerenter", "focusin"]) node.addEventListener(type, () => highlight(index));
  for (const type of ["pointerleave", "focusout"]) node.addEventListener(type, () => highlight(-1));
}
if (isDemo) spots.forEach(linkPreview);
