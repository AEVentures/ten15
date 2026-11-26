(() => {
  const KEY = "ten15-theme";
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const stored = () => {
    try { const v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : null; } catch { return null; }
  };
  const current = () => stored() ?? (media.matches ? "light" : "dark");
  const apply = (theme) => {
    root.dataset.theme = theme;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", theme === "light" ? "#fbfbfd" : "#000000"));
    const btn = document.querySelector(".theme-toggle");
    if (btn) {
      const next = theme === "light" ? "dark" : "light";
      btn.setAttribute("aria-label", `Switch to ${next} mode`);
      btn.setAttribute("title", `Switch to ${next} mode`);
    }
  };
  apply(current());
  media.addEventListener("change", () => { if (!stored()) apply(current()); });
  document.addEventListener("DOMContentLoaded", () => {
    apply(current());
    document.querySelector(".theme-toggle")?.addEventListener("click", () => {
      const next = current() === "light" ? "dark" : "light";
      try { localStorage.setItem(KEY, next); } catch { /* storage unavailable: theme applies for this page only */ }
      apply(next);
    });
  });
})();
