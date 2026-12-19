"use strict";
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches || !("IntersectionObserver" in window)) return;
  const zones = [...document.querySelectorAll("[data-reveal]")];
  function reveal(zone) {
    if (zone.classList.contains("unveiled")) return;
    const type = zone.dataset.reveal;
    if (type === "tiles" || type === "rows") {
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
  document.querySelector(".archive-tools").addEventListener("click", () => reveal(document.querySelector("#article-list")));
  reduced.addEventListener("change", event => {
    if (event.matches) {
      zones.forEach(reveal);
      watch.disconnect();
    }
  });
})();
