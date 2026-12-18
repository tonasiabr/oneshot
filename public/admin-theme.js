// Resolve before CSS/body paint; blocked storage must never stop the Admin.
(() => {
  const key = "boltlink-theme";
  const valid = value => value === "light" || value === "dark";
  let preference = null;
  let system = null;
  try {
    const saved = localStorage.getItem(key);
    if (valid(saved)) preference = saved;
  } catch {}
  try { system = window.matchMedia("(prefers-color-scheme: light)"); } catch {}
  const apply = theme => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === "light" ? "#f3f5f8" : "#09090b";
    document.querySelectorAll("[data-theme-choice]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.themeChoice === theme));
    });
  };
  const resolve = () => preference || (system?.matches ? "light" : "dark");
  apply(resolve());
  document.addEventListener("DOMContentLoaded", () => {
    apply(resolve());
    document.querySelectorAll("[data-theme-choice]").forEach(button => {
      button.addEventListener("click", () => {
        const theme = button.dataset.themeChoice;
        if (!valid(theme)) return;
        preference = theme;
        try { localStorage.setItem(key, theme); } catch {}
        apply(theme);
      });
    });
  }, { once: true });
  system?.addEventListener("change", () => { if (!preference) apply(resolve()); });
})();
