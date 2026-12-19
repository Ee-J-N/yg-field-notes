"use strict";
(() => {
  const find = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  const drop = find(".nav-drop");
  const disclosure = find(".nav-disclosure", drop);
  const menu = find(".nav-flyout", drop);
  const setMenu = open => {
    menu.hidden = !open;
    disclosure.setAttribute("aria-expanded", String(open));
  };
  disclosure.hidden = false;
  drop.addEventListener("pointerenter", e => {
    if (e.pointerType === "mouse") setMenu(true);
  });
  drop.addEventListener("pointerleave", e => {
    if (e.pointerType === "mouse" && !menu.contains(document.activeElement)) setMenu(false);
  });
  drop.addEventListener("focusout", e => {
    if (e.relatedTarget && !drop.contains(e.relatedTarget)) setMenu(false);
  });
  disclosure.addEventListener("click", () => setMenu(menu.hidden));
  drop.addEventListener("click", e => {
    if (e.target.closest("a,[data-jump]")) setMenu(false);
  });
  drop.addEventListener("keydown", e => {
    if (e.key === "Escape" && !menu.hidden) {
      e.preventDefault();
      setMenu(false);
      disclosure.focus();
    }
  });
  document.addEventListener("pointerdown", e => {
    if (!drop.contains(e.target)) setMenu(false);
  });

  const rail = find("#topic-rail");
  const [left, right] = all("[data-pan]");
  const railState = () => {
    left.disabled = rail.scrollLeft < 2;
    right.disabled = rail.scrollWidth - rail.clientWidth - rail.scrollLeft < 2;
  };
  function pan(direction) {
    const step = rail.firstElementChild.offsetWidth + (parseFloat(getComputedStyle(rail).columnGap) || 0);
    rail.scrollBy({left: step * direction, behavior: reduced.matches ? "instant" : "smooth"});
  }
  [left, right].forEach(button => button.addEventListener("click", () => pan(Number(button.dataset.pan))));
  rail.addEventListener("scroll", railState, {passive:true});
  rail.addEventListener("keydown", e => {
    if (e.target !== rail || !["ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    pan(e.key === "ArrowRight" ? 1 : -1);
  });
  addEventListener("resize", railState);
  railState();

  const ticker = find(".ticker");
  const tickerToggle = find(".ticker-toggle", ticker);
  const tickerCopy = find(".ticker-set", ticker).cloneNode(true);
  tickerCopy.setAttribute("aria-hidden", "true");
  find(".ticker-track", ticker).append(tickerCopy);
  tickerToggle.addEventListener("click", () => {
    const paused = ticker.classList.toggle("is-paused");
    tickerToggle.setAttribute("aria-pressed", String(paused));
    tickerToggle.textContent = paused ? "继续" : "暂停";
  });

  const consoleView = find(".story-console");
  const consoleWindow = find(".story-window", consoleView);
  const storyIndex = find("#story-counter", consoleView);
  const storyMeter = all(".story-meter i", consoleView);
  const storySteps = all(".story-step");
  const storyFrames = storySteps.map(step => {
    const frame = document.createElement("div");
    const label = find(".story-label", step).cloneNode(true);
    const code = document.createElement("code");
    frame.className = "story-frame";
    code.textContent = find(".story-example", step).textContent;
    frame.append(label, code);
    return frame;
  });
  const stage = find("#card-stage");
  const story = find("#method");
  let activeStep = -1, inStory = true, inStage = true, frameRequest = 0;
  function showStep(index) {
    if (index === activeStep) return;
    activeStep = index;
    storyIndex.textContent = String(index + 1).padStart(2, "0") + " / 03";
    consoleWindow.replaceChildren(storyFrames[index]);
    storySteps.forEach((step, i) => {
      if (i === index) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
      storyMeter[i].classList.toggle("is-active", i <= index);
    });
  }
  function updateScroll() {
    frameRequest = 0;
    if (reduced.matches) return;
    const height = innerHeight;
    if (inStage) {
      const rect = stage.getBoundingClientRect();
      const offset = (rect.top + rect.height * .5 - height * .5) / height;
      stage.style.setProperty("--paper-shift", Math.max(-12, Math.min(12, offset * 25)).toFixed(1) + "px");
    }
    if (inStory) {
      const line = Math.max(height * .63, 213);
      let selectedStep = 0;
      for (let i = 1; i < storySteps.length; i++) {
        if (storySteps[i].getBoundingClientRect().top <= line) selectedStep = i;
      }
      showStep(selectedStep);
    }
  }
  const schedule = () => {
    if (!frameRequest && !reduced.matches && (inStage || inStory)) frameRequest = requestAnimationFrame(updateScroll);
  };
  addEventListener("scroll", schedule, {passive:true});
  addEventListener("resize", schedule);

  const zones = all("[data-reveal]");
  function reveal(zone) {
    if (zone.classList.contains("unveiled")) return;
    const type = zone.dataset.reveal;
    if (type === "tiles" || type === "rows") {
      [...zone.children].forEach((child, i) => child.style.setProperty("--reveal-delay", Math.min(i, 6) * 55 + "ms"));
    }
    zone.classList.add("unveiled");
  }
  if ("IntersectionObserver" in window) {
    if (!reduced.matches) {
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
      find(".archive-tools").addEventListener("click", () => reveal(find("#article-list")));
      find(".collection").addEventListener("focusin", () => reveal(rail));
    }
    const inView = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === ticker) ticker.classList.toggle("is-in-view", entry.isIntersecting);
        if (entry.target === stage) inStage = entry.isIntersecting;
        if (entry.target === story) inStory = entry.isIntersecting;
      }
      schedule();
    });
    [ticker,stage,story].forEach(node => inView.observe(node));
  } else {
    ticker.classList.add("is-in-view");
  }
  function syncMotion() {
    ticker.classList.toggle("is-ready", !reduced.matches);
    tickerToggle.hidden = reduced.matches;
    consoleView.hidden = reduced.matches;
    if (reduced.matches) {
      zones.forEach(reveal);
      storySteps.forEach(step => step.removeAttribute("aria-current"));
      stage.style.removeProperty("--paper-shift");
      activeStep = -1;
    } else {
      showStep(0);
      schedule();
    }
  }
  reduced.addEventListener("change", syncMotion);
  syncMotion();
})();
