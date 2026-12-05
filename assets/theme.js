(() => {
  const KEY = "ten15-theme";
  const THEMES = {
    light: "#fbfbfd",
    dark: "#000000",
    sanctuary: "#fffaf1",
    holiday: "#07120d"
  };
  const root = document.documentElement;
  const stored = () => {
    try { const v = localStorage.getItem(KEY); return Object.prototype.hasOwnProperty.call(THEMES, v) ? v : null; } catch { return null; }
  };
  const store = (theme) => {
    try { localStorage.setItem(KEY, theme); return true; } catch { return false; }
  };
  const current = () => stored() ?? "light";
  const apply = (theme) => {
    const next = Object.prototype.hasOwnProperty.call(THEMES, theme) ? theme : "light";
    root.dataset.theme = next;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", THEMES[next]));
    document.querySelectorAll(".theme-select").forEach((select) => { select.value = next; });
    document.querySelectorAll('a[href^="https://ten15-app.mccastellano.workers.dev/"]').forEach((link) => {
      const url = new URL(link.href);
      url.searchParams.set("theme", next);
      link.href = url.toString();
    });
  };
  apply(current());
  document.addEventListener("DOMContentLoaded", () => {
    apply(current());
    document.querySelectorAll(".theme-select").forEach((select) => {
      select.addEventListener("change", () => {
        const next = select.value;
        store(next);
        apply(next);
      });
    });
  });
})();
