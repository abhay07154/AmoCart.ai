// Server-safe: imported by the root layout, so it must not live in a "use client" module.
export const THEME_KEY = "amocart-theme"; // shared with the legacy app so the choice follows the user across both

/** Inline script run before first paint: applies the stored or system theme and flags the one-time logo reveal. */
export const THEME_INIT_SCRIPT = `(function(){try{var k="${THEME_KEY}",s=localStorage.getItem(k),t=(s==="light"||s==="dark")?s:(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"),d=document.documentElement;d.dataset.theme=t;d.style.colorScheme=t;if(!sessionStorage.getItem("amo-logo")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("amo-logo","1");d.classList.add("logo-reveal");setTimeout(function(){d.classList.remove("logo-reveal")},2000)}}catch(e){}})();`;

