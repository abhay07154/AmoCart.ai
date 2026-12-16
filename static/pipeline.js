/* Discover: animated five-step visual-search pipeline and the hero detection readout.
   Pattern reference: Magic UI "Animated Beam" idea (a lit path that follows the active node), implemented natively. */
(() => {
  const flow = document.getElementById("flow"), detail = document.getElementById("flow-detail");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STEPS = [
    ["Open a clip or photo", "Drop a local video or image into Lens. Nothing is uploaded unless you choose an optional cloud step."],
    ["Select one object", "Pause the video, then drag a box around the object or tap to focus. Keyboard controls move and resize the box."],
    ["Identify on device", "A MobileNet model running in your browser suggests keywords you can edit. Optional cloud identification asks first."],
    ["Check retailers", "Search the bundled catalogue and any connected retailer listings, with direct links to Amazon.in and Flipkart."],
    ["Compare prices", "See lowest total, delivery and ratings side by side. Every price is labelled demo, historical or live. Nothing is invented."]
  ];
  if (flow && detail) {
    const buttons = [...flow.querySelectorAll("button[data-step]")];
    let step = 0, timer = 0, userPinned = false;
    const show = (n) => {
      step = n;
      buttons.forEach((b, i) => { b.setAttribute("aria-pressed", String(i === n)); b.closest("li").classList.toggle("done", i < n); });
      flow.style.setProperty("--p", n / (buttons.length - 1));
      detail.replaceChildren();
      const t = document.createElement("p"), d = document.createElement("p");
      t.className = "step-t"; t.textContent = STEPS[n][0]; d.className = "mute step-d"; d.textContent = STEPS[n][1];
      detail.append(t, d);
    };
    const tick = () => show((step + 1) % buttons.length);
    const start = () => { if (!reduced && !userPinned) { clearInterval(timer); timer = setInterval(tick, 2600); } };
    buttons.forEach((b, i) => {
      b.addEventListener("click", () => { userPinned = true; clearInterval(timer); show(i); });
      b.addEventListener("pointerenter", () => { if (!userPinned) { clearInterval(timer); show(i); } });
    });
    flow.addEventListener("pointerleave", start);
    flow.addEventListener("focusin", () => clearInterval(timer));
    new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : clearInterval(timer))), { threshold: .4 }).observe(flow);
    show(0);
  }

  /* hero: show what a detection box would search for */
  const readout = document.getElementById("readout");
  document.querySelectorAll(".stage .tag").forEach((tag) => {
    const label = () => tag.querySelector(".t")?.textContent.trim() || "object";
    const say = () => { if (readout) readout.textContent = `Identified: ${label()} · open to search the catalog`; };
    const reset = () => { if (readout) readout.textContent = "Select a box to search the catalog"; };
    tag.addEventListener("pointerenter", say); tag.addEventListener("focus", say);
    tag.addEventListener("pointerleave", reset); tag.addEventListener("blur", reset);
  });
})();
