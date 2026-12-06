// Catchy motion: Framer-style springs with Motion (motion.dev, the vanilla build of Framer Motion).
// Everything is off when the user prefers reduced motion.
import { animate, stagger } from "https://cdn.jsdelivr.net/npm/motion@11.11.13/+esm";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!reduce) {
  const spring = { type: "spring", stiffness: 380, damping: 30 };
  const pop = (el, from = {}) => animate(el, { opacity: [0, 1], y: [from.y ?? 14, 0], scale: [from.scale ?? 0.98, 1] }, spring);

  // Screens: fade + rise, then their cards stagger in.
  const enter = (screen) => {
    pop(screen, { y: 10, scale: 1 });
    const cards = screen.querySelectorAll(":scope > .card, :scope > .btn, :scope .lead-card, :scope .stat-card, .me-tile, .me-hero, .me-qr-card");
    if (cards.length) animate(cards, { opacity: [0, 1], y: [18, 0] }, { delay: stagger(0.05), type: "spring", stiffness: 320, damping: 28 });
  };
  new MutationObserver((records) => {
    for (const r of records) if (r.attributeName === "hidden" && !r.target.hidden && r.target.classList.contains("screen")) enter(r.target);
  }).observe(document.querySelector(".app-main"), { subtree: true, attributes: true, attributeFilter: ["hidden"] });

  // New list items, agent messages and swipe cards spring in.
  const watchChildren = (sel, fn) => {
    const el = document.querySelector(sel);
    if (el) new MutationObserver((rs) => rs.forEach((r) => r.addedNodes.forEach((n) => n.nodeType === 1 && fn(n)))).observe(el, { childList: true });
  };
  watchChildren("#leads-list", (n) => pop(n));
  watchChildren("#agent-log", (n) => animate(n, { opacity: [0, 1], y: [10, 0], scale: [0.96, 1] }, spring));
  watchChildren("#swipe-deck", (n) => n.classList.contains("top") && animate(n, { scale: [0.9, 1], opacity: [0, 1], rotate: [-3, 0] }, { type: "spring", stiffness: 260, damping: 20 }));

  // Onboarding: sheet springs up; each step slides in; the bubble pops.
  const onb = document.getElementById("onboarding");
  if (onb) {
    new MutationObserver(() => {
      if (!onb.classList.contains("hidden")) animate(onb.querySelector(".onb-panel"), { y: [80, 0], opacity: [0, 1] }, { type: "spring", stiffness: 260, damping: 26 });
    }).observe(onb, { attributes: true, attributeFilter: ["class"] });
    onb.querySelectorAll(".onb-step").forEach((step) =>
      new MutationObserver(() => {
        if (step.classList.contains("hidden")) return;
        animate(step, { x: [40, 0], opacity: [0, 1] }, spring);
        const bubble = step.querySelector(".onb-bubble");
        if (bubble) animate(bubble, { scale: [0.85, 1], opacity: [0, 1] }, { type: "spring", stiffness: 420, damping: 18, delay: 0.08 });
      }).observe(step, { attributes: true, attributeFilter: ["class"] })
    );
  }

  // Toasts pop; sheets slide up.
  const toast = document.getElementById("toast");
  if (toast) new MutationObserver(() => {
    if (!toast.classList.contains("hidden")) animate(toast, { y: [24, 0], scale: [0.9, 1], opacity: [0, 1] }, { type: "spring", stiffness: 500, damping: 26 });
  }).observe(toast, { attributes: true, attributeFilter: ["class"] });
  const sheet = document.getElementById("agent-sheet");
  if (sheet) new MutationObserver(() => {
    if (!sheet.classList.contains("hidden")) animate(sheet.querySelector(".agent-panel"), { y: [120, 0] }, { type: "spring", stiffness: 300, damping: 30 });
  }).observe(sheet, { attributes: true, attributeFilter: ["class"] });

  // Every button and tab gets a springy press; the agent button breathes.
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button, .btn, .nav-tab, label.btn");
    if (b) animate(b, { scale: 0.94 }, { type: "spring", stiffness: 600, damping: 20 });
  });
  document.addEventListener("pointerup", (e) => {
    const b = e.target.closest("button, .btn, .nav-tab, label.btn");
    if (b) animate(b, { scale: 1 }, { type: "spring", stiffness: 500, damping: 14 });
  });
  const fab = document.getElementById("agent-fab");
  if (fab) animate(fab, { y: [0, -6, 0] }, { duration: 2.4, repeat: Infinity, easing: "ease-in-out" });

  // First paint: the current screen and header settle in.
  enter(document.querySelector(".screen:not([hidden])") || document.body);
  animate(".app-header", { y: [-20, 0], opacity: [0, 1] }, spring);
}
