"use strict";
(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const dismiss = () => root.classList.remove("with-intro");
  const opening = document.querySelector(".opening");
  opening.addEventListener("animationend", event => {
    if (event.target === opening) dismiss();
  });
  for (const event of ["pointerdown", "keydown", "wheel", "touchstart"]) {
    window.addEventListener(event, dismiss, {once:true, passive:true});
  }
  addEventListener("pagehide", dismiss);
  if (reduced.matches || !("IntersectionObserver" in window)) return;
  const zones = [...document.querySelectorAll("[data-reveal]")];
  const stage = document.querySelector("#card-stage");
  const originals = [...stage.querySelectorAll(".deck-card")];
  let visible = false;
  function reveal(zone) {
    if (zone.classList.contains("unveiled")) return;
    const type = zone.dataset.reveal;
    if (type === "deck") {
      originals.forEach(card => {
        const distance = Math.abs(Number(card.style.getPropertyValue("--d")));
        card.style.setProperty("--reveal-delay", (140 + distance * 85) + "ms");
      });
    } else if (type === "tiles" || type === "rows") {
      [...zone.children].forEach((child, i) => child.style.setProperty("--reveal-delay", Math.min(i, 6) * 55 + "ms"));
    }
    zone.classList.add("unveiled");
  }
  const watch = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal(entry.target);
      watch.unobserve(entry.target);
    }
  }, {rootMargin:"0px 0px -7% 0px", threshold:.12});
  zones.forEach(zone => {
    zone.classList.add("motion-" + zone.dataset.reveal);
    watch.observe(zone);
  });
  document.querySelector(".carousel").addEventListener("focusin", () => reveal(stage));
  document.querySelector(".archive-tools").addEventListener("click", () => reveal(document.querySelector("#article-list")));
  const parallax = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, {threshold:0});
  parallax.observe(stage);
  let frame = 0;
  addEventListener("scroll", () => {
    if (!visible || reduced.matches || frame) return;
    frame = requestAnimationFrame(() => {
      const box = stage.getBoundingClientRect();
      const relative = (box.top + box.height * .5 - innerHeight * .5) / innerHeight;
      stage.style.setProperty("--paper-shift", (Math.max(-1, Math.min(1, relative)) * 11).toFixed(1) + "px");
      frame = 0;
    });
  }, {passive:true});
  reduced.addEventListener("change", event => {
    if (event.matches) {
      dismiss();
      zones.forEach(reveal);
      watch.disconnect();
      parallax.disconnect();
      visible = false;
    }
  });
})();
