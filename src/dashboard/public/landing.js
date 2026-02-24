const THEME_KEY = "zgc.public.theme";

function getTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return "dark";
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  const toggle = document.getElementById("themeToggleBtn");
  if (toggle) {
    toggle.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
  }
}

function bindThemeToggle() {
  const toggle = document.getElementById("themeToggleBtn");
  if (!toggle) return;
  toggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    setTheme(current === "dark" ? "light" : "dark");
  });
}

function bindPricingCycle() {
  const buttons = Array.from(document.querySelectorAll(".cycle-btn"));
  const cards = Array.from(document.querySelectorAll(".price-card"));
  if (!buttons.length || !cards.length) return;

  const applyCycle = (cycle) => {
    buttons.forEach((btn) => btn.classList.toggle("active", btn.dataset.cycle === cycle));
    cards.forEach((card) => {
      const value = card.getAttribute(`data-${cycle}`);
      const priceNode = card.querySelector(".price-value");
      if (priceNode && value) {
        priceNode.textContent = value;
      }
    });
  };

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const cycle = button.dataset.cycle || "monthly";
      applyCycle(cycle);
    });
  });
}

function bindCardTilt() {
  if (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  document.querySelectorAll(".compare-card, .feature-grid article, .price-card, .platform-grid article, .hero-panel").forEach((card) => {
    if (!(card instanceof HTMLElement)) return;
    card.style.transformStyle = "preserve-3d";
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (event.clientY - rect.top) / Math.max(1, rect.height);
      const rotY = (nx - 0.5) * 6;
      const rotX = (0.5 - ny) * 5;
      card.style.transform = `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-1px)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}

function bindSmoothAnchors() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;
      const target = document.querySelector(href);
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  setTheme(getTheme());
  bindThemeToggle();
  bindPricingCycle();
  bindCardTilt();
  bindSmoothAnchors();
});
