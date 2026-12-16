/* AmoCart.ai shell behaviour: logo reveal, tab indicator, theme toggle, command palette,
   scroll state, reveal-on-scroll. No dependencies. Existing workspace.js owns data and dialogs. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* logo draws once per browser session */
  try { if (!sessionStorage.getItem("amo-logo") && !reduced) { root.classList.add("logo-reveal"); sessionStorage.setItem("amo-logo", "1"); setTimeout(() => root.classList.remove("logo-reveal"), 2000); } } catch { /* ignore */ }

  /* moving active indicator */
  function placeIndicators() {
    $$(".tabs,.dock").forEach((box) => {
      const ind = $(".ind", box), cur = $("[aria-current]", box);
      if (!ind) return;
      if (!cur || !box.offsetParent) { ind.style.opacity = "0"; return; }
      ind.style.opacity = "1";
      ind.style.setProperty("--x", cur.offsetLeft + "px");
      ind.style.setProperty("--w", cur.offsetWidth + "px");
    });
  }
  placeIndicators();
  addEventListener("resize", placeIndicators);
  document.fonts?.ready.then(placeIndicators);
  $$(".tabs .tab,.dock .tab").forEach((tab) => {
    tab.addEventListener("pointerenter", () => { const ind = $(".ind", tab.parentElement); if (!ind || reduced) return; ind.style.setProperty("--x", tab.offsetLeft + "px"); ind.style.setProperty("--w", tab.offsetWidth + "px"); });
    tab.parentElement.addEventListener("pointerleave", placeIndicators);
  });
  /* the mobile dock's Compare button proxies the desktop control that workspace.js owns */
  $$("[data-proxy]").forEach((b) => b.addEventListener("click", () => document.getElementById(b.dataset.proxy)?.click()));

  /* theme toggle */
  const toggle = $("#theme-toggle");
  const syncToggle = () => { const t = root.dataset.theme; toggle?.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode"); toggle?.setAttribute("aria-pressed", String(t === "light")); };
  toggle?.addEventListener("click", () => window.amoTheme.toggle());
  addEventListener("themechange", syncToggle); syncToggle();

  /* header border once the page scrolls */
  const shell = $("[data-shell]");
  const onScroll = () => shell?.classList.toggle("scrolled", scrollY > 4);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* reveal on scroll */
  const items = $$("[data-reveal]");
  if (items.length) {
    if ("IntersectionObserver" in window && !reduced) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
      items.forEach((el, i) => { el.style.setProperty("--i", i % 6); io.observe(el); });
    } else items.forEach((el) => el.classList.add("in"));
  }

  /* command palette */
  const dlg = $("#palette"), input = $("#pal-q"), list = $("#pal-list");
  if (!dlg) return;
  const click = (id) => () => document.getElementById(id)?.click();
  const go = (href) => () => { location.href = href; };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({
    discover: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>', lens: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3.5"/>',
    studio: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16M3 10h6M3 15h6"/>', compare: '<path d="M8 4v16M16 4v16M4 8h4M16 16h4"/>',
    vault: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', bag: '<path d="M5 8h14l-1 12H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5"/>', theme: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'
  })[n]}</svg>`;
  const base = [
    { t: "Discover", k: "Page", i: "discover", run: go("/") }, { t: "Lens", k: "Page", i: "lens", run: go("/lens") }, { t: "Studio", k: "Page", i: "studio", run: go("/studio") },
    { t: "Compare shortlist", k: "Action", i: "compare", run: click("shortlist") }, { t: "Vault: saved products", k: "Page", i: "vault", run: go("/?panel=saved") },
    { t: "Bag", k: "Page", i: "bag", run: go("/?panel=bag") }, { t: "Account", k: "Action", i: "user", run: click("account") },
    { t: "Toggle light and dark theme", k: "Action", i: "theme", run: () => window.amoTheme.toggle() }
  ];
  let shown = [], idx = 0;
  const render = () => {
    const q = input.value.trim().toLowerCase();
    shown = base.filter((a) => !q || a.t.toLowerCase().includes(q));
    if (q) shown.push({ t: `Search the catalog for “${input.value.trim()}”`, k: "Search", i: "search", run: go("/?q=" + encodeURIComponent(input.value.trim())) });
    idx = Math.min(idx, shown.length - 1);
    list.innerHTML = shown.map((a, n) => `<li role="option" id="pal-${n}" aria-selected="${n === idx}" data-n="${n}">${ic(a.i)}<span>${a.t.replace(/[<>&]/g, "")}</span><small>${a.k}</small></li>`).join("") || '<li class="none">No matches</li>';
    input.setAttribute("aria-activedescendant", shown.length ? "pal-" + idx : "");
  };
  const open = () => { input.value = ""; idx = 0; render(); if (!dlg.open) dlg.showModal(); input.focus(); };
  const run = (n) => { const a = shown[n]; if (!a) return; dlg.close(); a.run(); };
  $("#palette-open")?.addEventListener("click", open);
  addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); dlg.open ? dlg.close() : open(); }
    else if (e.key === "/" && !typing && !dlg.open && !$("dialog[open]")) { e.preventDefault(); open(); }
  });
  input.addEventListener("input", () => { idx = 0; render(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); idx = (idx + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % Math.max(shown.length, 1); render(); $(`#pal-${idx}`)?.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter") { e.preventDefault(); run(idx); }
  });
  list.addEventListener("click", (e) => { const li = e.target.closest("li[data-n]"); if (li) run(+li.dataset.n); });
  list.addEventListener("pointermove", (e) => { const li = e.target.closest("li[data-n]"); if (li && +li.dataset.n !== idx) { idx = +li.dataset.n; $$("li", list).forEach((x, n) => x.setAttribute("aria-selected", String(n === idx))); } });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
})();
