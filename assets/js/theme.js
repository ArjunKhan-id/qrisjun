(() => {
  const root = document.documentElement;
  const button = document.getElementById("themeToggle");
  const storageKey = "arpay-theme";

  function readSavedTheme() {
    try {
      const value = localStorage.getItem(storageKey);
      return value === "dark" || value === "light" ? value : "";
    } catch { return ""; }
  }

  function applyTheme(theme, persist = true) {
    const next = theme === "dark" ? "dark" : "light";
    root.dataset.theme = next;
    const dark = next === "dark";
    if (button) {
      button.setAttribute("aria-label", dark ? "Aktifkan mode terang" : "Aktifkan mode gelap");
      button.setAttribute("aria-pressed", String(dark));
      const label = button.querySelector(".theme-label");
      if (label) label.textContent = dark ? "Terang" : "Gelap";
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? "#0b1425" : "#101d3a";
    if (persist) {
      try { localStorage.setItem(storageKey, next); } catch {}
    }
  }

  const saved = readSavedTheme();
  const preferred = saved || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(preferred, false);

  if (button) {
    button.addEventListener("click", () => {
      applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
    });
  }
})();