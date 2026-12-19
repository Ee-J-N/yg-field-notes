"use strict";
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const posts = window.FIELD_POSTS;
const featured = posts.filter(post => post.cover);
const deck = $("#card-stage");
const search = $("#search-dialog");
const reader = $("#reader");
const query = $("#query");
const archive = $("#archive");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const mod = (n, total) => (n % total + total) % total;
const clean = str => String(str).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const link = id => "?post=" + encodeURIComponent(id);

const drawings = {
  trace: '<path d="M5 54h181v84h65M34 25v137h169V64M17 106h216M95 9v173"/><circle cx="95" cy="54" r="26"/><circle cx="186" cy="106" r="23"/><path d="M95 43v22M84 54h22m80 41v22m-11-11h22M13 176h47m153-164h29" stroke-width="2"/>',
  binary: '<rect x="33" y="10" width="197" height="167"/><path d="M33 42h197m-197 34h197m-197 34h197m-197 34h197m-157-134v167m40-167v167m40-167v167m40-167v167"/><path d="M73 42h40v34H73zM153 76h40v34h-40zM193 110h37v34h-37z" fill="currentColor" opacity=".52"/>',
  radar: '<g transform="translate(135 93)"><circle r="85"/><circle r="66"/><circle r="47"/><circle r="21"/><path d="M-93 0H94M0-93V93m-61-61L61 61m0-122L-61 61"/><path d="M0 0v-85a85 85 0 0 1 73 42Z" fill="currentColor" opacity=".32"/><circle cx="45" cy="-44" r="5" fill="currentColor"/></g>',
  boundary: '<path d="M9 120 120 50l124 25L139 153Z M9 90 120 20l124 25L139 123Z M9 149l111-70 124 25-105 78Z"/><path d="M9 90v59m130-26v59m105-137v59M120 20v59m62-47L71 106v61M60 58l129 26v60" stroke-dasharray="4 3"/>',
  wave: '<path d="M0 94h250M0 35h250M0 154h250M34 10v168m57-168v168m57-168v168m57-168v168" opacity=".5"/><path d="M0 95h29l11-32 13 52 13-42 14 24h28l12-62 19 119 16-70 12 13h29l11-42 14 61 10-22h20" stroke-width="2.6"/><circle cx="120" cy="35" r="6"/><circle cx="139" cy="154" r="6"/>'
};
let selected = 0, filter = "全部", activePost, openFrom, dragState, suppressClickUntil = 0;
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem("yg-field-notes:saved") || "[]")); } catch {}
const button = (id, label, extra = "") => '<button type="button" data-open="' + clean(id) + '"' + extra + '>' + label + '</button>';

deck.innerHTML = featured.map((post, i) => {
  const [word, color, ink, drawing] = post.cover;
  return button(post.id,
    '<span class="card-face"><span class="cover-art" aria-hidden="true"><span class="cover-index"><span>YG / FILE ' + clean(post.no) + '</span><span>✳</span></span><svg viewBox="0 0 250 190" fill="none" stroke="currentColor">' + drawings[drawing] + '</svg><span class="cover-word">' + clean(word) + '</span></span>'
    + '<span class="cover-details"><small>' + clean(post.type + " / " + post.topic + " / " + post.minutes + " MIN") + '</small><strong>' + clean(post.title) + '</strong><span class="card-open">READ FILE ↗</span></span></span>',
    ' class="deck-card" data-slide="' + i + '" style="--cover:' + color + ';--cover-ink:' + ink + '"');
}).join("");
$("#deck-dots").innerHTML = featured.map((p, i) => '<button data-dot="' + i + '" aria-label="' + clean("切换至：" + p.title) + '"></button>').join("");
const cards = $$(".deck-card");
const dots = $$("[data-dot]");
function choose(i, announce = true) {
  selected = mod(i, featured.length);
  cards.forEach((card, j) => {
    const d = mod(j - selected + Math.floor(featured.length / 2), featured.length) - Math.floor(featured.length / 2);
    card.style.setProperty("--d", d);
    card.style.setProperty("--abs", Math.abs(d));
    card.dataset.active = d === 0;
    card.tabIndex = d === 0 ? 0 : -1;
    card.setAttribute("aria-label", (d === 0 ? "阅读：" : "切换至：") + featured[j].title);
    dots[j].setAttribute("aria-current", d === 0 ? "true" : "false");
  });
  if (announce) $("#deck-status").textContent = (selected + 1) + " / " + featured.length + "：" + featured[selected].title;
}
choose(0, false);
$("#previous").addEventListener("click", () => choose(selected - 1));
$("#next").addEventListener("click", () => choose(selected + 1));
$(".carousel").addEventListener("keydown", e => {
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  e.preventDefault();
  choose(selected + (e.key === "ArrowLeft" ? -1 : 1));
  if (e.target.matches(".deck-card")) cards[selected].focus({preventScroll:true});
  if (e.target.matches("[data-dot]")) dots[selected].focus({preventScroll:true});
});
deck.addEventListener("pointerdown", e => {
  if (!e.isPrimary || e.button !== 0) return;
  dragState = {id:e.pointerId, x:e.clientX, y:e.clientY, delta:0, moved:false};
});
deck.addEventListener("pointermove", e => {
  if (dragState?.id !== e.pointerId) return;
  const dx = e.clientX - dragState.x;
  const dy = e.clientY - dragState.y;
  if (!dragState.moved) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { dragState = null; return; }
    if (Math.abs(dx) < 8) return;
    dragState.moved = true;
    deck.setPointerCapture(e.pointerId);
    deck.classList.add("is-dragging");
  }
  dragState.delta = dx;
  if (!reduce.matches) deck.style.setProperty("--drag", Math.max(-200, Math.min(200, dx * .7)) + "px");
});
function stopDrag(e) {
  if (e.type === "lostpointercapture" && e.target !== deck) return;
  if (dragState?.id !== e.pointerId) return;
  if (dragState.moved) {
    suppressClickUntil = performance.now() + 170;
    if (e.type === "pointerup" && Math.abs(dragState.delta) > 38) choose(selected + (dragState.delta < 0 ? 1 : -1));
    deck.classList.remove("is-dragging");
    deck.style.removeProperty("--drag");
  }
  dragState = null;
}
for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) deck.addEventListener(event, stopDrag);
deck.addEventListener("dragstart", e => e.preventDefault());

function applyFilter(next = filter) {
  filter = next;
  const entries = posts.filter(p => filter === "全部" || (filter === "已收藏" ? saved.has(p.id) : p.type === filter));
  $$("[data-filter]").forEach(btn => btn.setAttribute("aria-pressed", btn.dataset.filter === filter));
  $("#archive-count").textContent = String(entries.length).padStart(2, "0") + " 篇";
  $("#article-list").innerHTML = entries.map(p => '<a class="archive-row" data-open="' + clean(p.id) + '" href="' + link(p.id) + '"><small class="mono">' + p.no + " / " + clean(p.type) + '</small><span><strong>' + clean(p.title) + '</strong><span class="summary">' + clean(p.excerpt) + '</span></span><time class="mono" datetime="' + clean(p.date) + '">' + clean(p.date) + '</time><span class="row-arrow" aria-hidden="true">↗</span></a>').join("") || '<p class="empty">还没有收藏文章。打开一篇文章，再点「收藏」。</p>';
}
applyFilter();

function searchPosts() {
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = posts.filter(p => {
    const corpus = [p.title,p.excerpt,p.type,p.topic,...p.sections.flat()].join(" ").toLowerCase();
    return terms.every(term => corpus.includes(term));
  });
  $("#search-results").innerHTML = '<p class="mono" role="status">' + (terms.length ? "匹配 " + matches.length + " 篇" : "浏览全部示例文章") + '</p>' + (matches.map(p => '<a href="' + link(p.id) + '" class="result-row" data-open="' + clean(p.id) + '"><strong>' + clean(p.title) + '</strong><small>' + clean(p.type) + '</small><span aria-hidden="true" class="row-arrow">↗</span></a>').join("") || '<p class="empty">没找到对应文章，可以试试更短的关键词。</p>');
}
query.addEventListener("input", searchPosts);
function openSearch() {
  if (reader.open) return;
  if (!search.open) {
    query.value = "";
    searchPosts();
    search.showModal();
  }
  query.focus();
}
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !reader.open) {
    e.preventDefault();
    openSearch();
  }
});
query.addEventListener("keydown", e => {
  if (e.key === "ArrowDown" && $(".result-row")) { e.preventDefault(); $(".result-row").focus(); }
  if (e.key === "Enter" && $(".result-row")) { e.preventDefault(); $(".result-row").click(); }
});
function postUrl(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set("post", id);
  else url.searchParams.delete("post");
  return url;
}
function renderReader(post) {
  if (search.open) search.close();
  activePost = post;
  const bookmarked = saved.has(post.id);
  $("#article-body").innerHTML =
    '<span class="mono">' + clean(post.type + " / " + post.topic + " / " + post.minutes + " MIN") + '</span>'
    + '<h2 id="read-title">' + clean(post.title) + '</h2><span class="mono">示例文章 / ' + clean(post.date) + '</span>'
    + '<p class="lede">' + clean(post.excerpt) + '</p>'
    + post.sections.map(([title, content]) => '<h3>' + clean(title) + '</h3><p>' + clean(content) + '</p>').join("")
    + '<div class="reader-actions"><button id="save-post" aria-pressed="' + bookmarked + '">' + (bookmarked ? "已收藏 ★" : "收藏 ☆") + '</button><button id="copy-link">复制文章链接 ↗</button><span role="status"></span></div>';
  if (!reader.open) reader.showModal();
  reader.scrollTop = 0;
  $("[data-close]",reader).focus({preventScroll:true});
}
function read(id, from) {
  const post = posts.find(p => p.id === id);
  if (!post) return;
  openFrom = search.open ? null : from;
  if (location.protocol !== "file:") history.pushState({fieldPost:true}, "", postUrl(id));
  else {
    try { history.pushState({fieldPost:true}, "", postUrl(id)); } catch {}
  }
  renderReader(post);
}
function syncReader() {
  const id = new URL(location.href).searchParams.get("post");
  const post = posts.find(p => p.id === id);
  if (post) renderReader(post);
  else if (reader.open) reader.close("popstate");
}
window.addEventListener("popstate", syncReader);
syncReader();
reader.addEventListener("close", () => {
  if (reader.returnValue !== "popstate" && new URL(location.href).searchParams.has("post")) {
    if (history.state?.fieldPost) history.back();
    else history.replaceState(null, "", postUrl(null));
  }
  reader.returnValue = "";
  activePost = null;
  if (openFrom?.isConnected) openFrom.focus({preventScroll:true});
});
for (const dialog of [search,reader]) dialog.addEventListener("click", e => {
  if (e.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
});
async function copyLink() {
  if (!activePost) return;
  const url = postUrl(activePost.id).href;
  try {
    await navigator.clipboard.writeText(url);
    $(".reader-actions [role=status]").textContent = "链接已复制";
  } catch {
    const status = $(".reader-actions [role=status]");
    const input = document.createElement("input");
    input.readOnly = true;
    input.value = url;
    input.setAttribute("aria-label","文章链接");
    status.replaceChildren(input);
    input.select();
  }
}
document.addEventListener("click", e => {
  const el = e.target.closest("[data-open],[data-search],[data-jump],[data-filter],[data-dot],[data-close],#save-post,#copy-link");
  if (!el) return;
  if (el.matches("[data-open]")) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (el.hasAttribute("data-slide")) {
      if (performance.now() < suppressClickUntil) return;
      if (+el.dataset.slide !== selected) { choose(+el.dataset.slide); return; }
    }
    read(el.dataset.open, el);
  } else if (el.matches("[data-dot]")) choose(+el.dataset.dot);
  else if (el.matches("[data-search]")) openSearch();
  else if (el.matches("[data-close]")) el.closest("dialog").close();
  else if (el.matches("[data-filter]")) applyFilter(el.dataset.filter);
  else if (el.matches("[data-jump]")) {
    applyFilter(el.dataset.jump);
    archive.scrollIntoView({behavior:reduce.matches ? "instant" : "smooth"});
    $('[data-filter="' + el.dataset.jump + '"]').focus({preventScroll:true});
  } else if (el.id === "copy-link") copyLink();
  else if (el.id === "save-post" && activePost) {
    const id = activePost.id;
    const add = !saved.has(id);
    if (add) saved.add(id); else saved.delete(id);
    try { localStorage.setItem("yg-field-notes:saved", JSON.stringify([...saved])); } catch {}
    el.setAttribute("aria-pressed", add);
    el.textContent = add ? "已收藏 ★" : "收藏 ☆";
    applyFilter();
  }
});

const orbit = $(".orbit");
const hero = $(".hero");
hero.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || reduce.matches) return;
  orbit.style.setProperty("--ox", ((e.clientX / innerWidth - .5) * 38) + "px");
  orbit.style.setProperty("--oy", ((e.clientY / innerHeight - .5) * 26) + "px");
});
hero.addEventListener("pointerleave", () => {
  orbit.style.removeProperty("--ox"); orbit.style.removeProperty("--oy");
});
const navLinks = $$(".topline nav a");
const sectionTargets = navLinks.map(a => $(a.hash));
let pending = false;
function updateScroll() {
  pending = false;
  const root = document.documentElement;
  const max = root.scrollHeight - root.clientHeight;
  $("#progress").style.transform = "scaleX(" + (max ? scrollY / max : 0) + ")";
  const active = [...sectionTargets].reverse().find(section => section.getBoundingClientRect().top <= 100);
  navLinks.forEach((a, i) => sectionTargets[i] === active ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"));
}
addEventListener("scroll", () => {
  if (!pending) { pending = true; requestAnimationFrame(updateScroll); }
}, {passive:true});
addEventListener("resize", updateScroll);
updateScroll();
