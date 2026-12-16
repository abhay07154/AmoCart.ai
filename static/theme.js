/* Resolves and applies the theme before first paint (loaded synchronously in <head>).
   Preference is persisted in localStorage under "amocart-theme": "dark" | "light".
   With no stored choice the operating-system preference is used. */
(() => {
  const KEY = "amocart-theme", root = document.documentElement;
  const media = matchMedia("(prefers-color-scheme: light)");
  const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  /* ?theme=light|dark overrides for this page view only (useful for screenshots and links); it is not persisted */
  const forced = new URLSearchParams(location.search).get("theme");
  const resolve = () => { if (forced === "light" || forced === "dark") return forced; const s = stored(); return s === "light" || s === "dark" ? s : media.matches ? "light" : "dark"; };
  const apply = (t) => { root.dataset.theme = t; root.style.colorScheme = t; const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "dark" ? "#09090B" : "#F8FAFC"; };
  apply(resolve());
  window.amoTheme = {
    get: () => root.dataset.theme,
    set(t) {
      try { localStorage.setItem(KEY, t); } catch { /* storage may be blocked */ }
      root.classList.add("theming"); apply(t);
      setTimeout(() => root.classList.remove("theming"), 380);
      window.dispatchEvent(new CustomEvent("themechange", { detail: t }));
    },
    toggle() { this.set(root.dataset.theme === "dark" ? "light" : "dark"); }
  };
  media.addEventListener?.("change", () => { if (!stored()) apply(resolve()); });
  addEventListener("storage", (e) => { if (e.key === KEY) apply(resolve()); });
})();
