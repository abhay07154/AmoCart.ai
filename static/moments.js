// Greedy k-center on small RGB grids. Time breaks ties in near-static footage.
function representatives(features, count) {
  if (features.length <= count) return features.map((_, i) => i);
  const last = features.length - 1;
  const selected = new Set([0, last]);
  while (selected.size < count) {
    let winner = 0;
    let best = -1;
    features.forEach((grid, i) => {
      if (selected.has(i)) return;
      let nearest = Infinity;
      for (const j of selected) {
        const visual = grid.reduce((sum, value, k) => sum + Math.abs(value - features[j][k]), 0);
        const distance = visual / grid.length + 12 * Math.abs(i - j) / last;
        nearest = Math.min(nearest, distance);
      }
      if (nearest > best) {
        best = nearest;
        winner = i;
      }
    });
    selected.add(winner);
  }
  return [...selected].sort((a, b) => a - b);
}

if (typeof module !== "undefined") module.exports = {representatives};

function bindFilmstrip(player, strip) {
  let cancel = () => {};
  function clear() {
    cancel();
    strip.replaceChildren();
    strip.hidden = true;
  }
  player.addEventListener("emptied", clear);
  player.addEventListener("error", clear);
  player.addEventListener("loadeddata", () => {
    clear();
    const duration = player.duration;
    if (!Number.isFinite(duration) || duration <= 0 || !player.src.startsWith("blob:")) return;
    const probe = document.createElement("video");
    probe.muted = probe.playsInline = true;
    const buffer = document.createElement("canvas");
    buffer.width = 12;
    buffer.height = 8;
    const context = buffer.getContext("2d", {willReadFrequently:true});
    const samples = [];
    const features = [];
    const count = Math.min(24, Math.max(5, Math.ceil(duration * 2)));
    const timer = setTimeout(finish, 12000);
    let closed = false;
    cancel = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      probe.onloadedmetadata = probe.onseeked = probe.onerror = null;
      probe.removeAttribute("src");
      probe.load();
    };
    function finish() {
      if (closed) return;
      cancel();
      if (!samples.length) return;
      strip.hidden = false;
      strip.replaceChildren(...representatives(features, 5).map(i => samples[i]));
    }
    function seek() {
      probe.currentTime = duration * (samples.length + 0.25) / count;
    }
    probe.onloadedmetadata = seek;
    probe.onerror = finish;
    probe.onseeked = () => {
      if (closed) return;
      const seconds = probe.currentTime;
      context.drawImage(probe, 0, 0, 12, 8);
      features.push([...context.getImageData(0, 0, 12, 8).data].filter((_, i) => i % 4 !== 3));
      const image = document.createElement("canvas");
      image.width = 240;
      image.height = 150;
      const scale = Math.min(240 / probe.videoWidth, 150 / probe.videoHeight);
      const width = probe.videoWidth * scale;
      const height = probe.videoHeight * scale;
      image.getContext("2d").drawImage(probe, (240-width)/2, (150-height)/2, width, height);
      const button = document.createElement("button");
      const time = document.createElement("span");
      time.textContent = duration < 10 ? seconds.toFixed(1) + "s" : formatClock(seconds);
      button.setAttribute("aria-label", "Preview frame at " + seconds.toFixed(1) + " seconds");
      button.append(image, time);
      button.onclick = () => {
        player.pause();
        player.currentTime = seconds;
        for (const sibling of strip.children) sibling.setAttribute("aria-pressed", String(button === sibling));
      };
      samples.push(button);
      if (samples.length >= count) finish();
      else seek();
    };
    probe.src = player.src;
  });
}

if (typeof document !== "undefined") bindFilmstrip(document.querySelector("#clip"), document.querySelector("#moments"));
