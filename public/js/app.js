import { CATEGORIES, WHATSAPP_NUMBER, INSTAGRAM_URL, SITE_URL } from "./config.js";
import { getProducts } from "./data.js";
import { bag } from "./store.js";
import { makePanel, card, icon } from "./ui.js";
import { renderBag } from "./bagview.js";
import { esc, slugify } from "./util.js";
import * as V from "./views.js";

const $ = (s) => document.querySelector(s);
const app = $("#app"), metaDesc = $('meta[name="description"]');
const head = (sel, make) => document.head.querySelector(sel) || document.head.appendChild(make());
const el = (tag, attrs) => Object.assign(document.createElement(tag), attrs);
const canonical = head('link[rel="canonical"]', () => el("link", { rel: "canonical" }));
const ogUrl = head('meta[property="og:url"]', () => el("meta", { content: "" }));
const ogTitle = head('meta[property="og:title"]', () => el("meta"));
const ogDesc = head('meta[property="og:description"]', () => el("meta"));
const ogImg = head('meta[property="og:image"]', () => el("meta"));
const robots = head('meta[name="robots"]', () => Object.assign(el("meta"), { name: "robots" }));
const ld = head("script#ld-route", () => el("script", { id: "ld-route", type: "application/ld+json" }));

/* ---- painéis ---- */
const menu = makePanel($("#menu"));
const bagPanel = makePanel($("#bagpanel"), { onOpen: () => paintBagPanel() });
const search = makePanel($("#search"), { onOpen: () => { $("#q").value = ""; paintSearch(""); } });
const paintBagPanel = () => renderBag($("#bagpanel [data-bag]")).catch(() => {});

/* ---- contador ---- */
const count = () => { document.querySelectorAll("[data-count]").forEach((n) => (n.textContent = bag.count)); };
bag.subscribe(() => { count(); if (bagPanel.isOpen) paintBagPanel(); const bp = app.querySelector("[data-bagpage]"); if (bp) renderBag(bp).catch(() => {}); });
count();

/* ---- busca ---- */
async function paintSearch(q) {
  const all = await getProducts(), t = slugify(q.trim());
  const list = !t ? [] : all.filter((p) => slugify([p.id, p.name, p.category, ...p.tags].join(" ")).includes(t));
  $("#results").innerHTML = !t ? "" : list.length ? list.map(card).join("") : `<p class="serif">Nenhum resultado para “${esc(q)}”.</p>`;
}
$("#q").addEventListener("input", (e) => paintSearch(e.target.value));

/* ---- rotas ---- */
const routes = [
  [/^\/?$/, () => V.home()],
  [/^\/colecao\/?$/, (_, q) => V.category({ slug: null, query: q })],
  [/^\/colecao\/([\w-]+)\/?$/, (m, q) => V.category({ slug: m[1], query: q })],
  [/^\/produto\/([\w-]+)\/?$/, (m) => V.product({ id: m[1] })],
  [/^\/sacola\/?$/, () => V.bagPage()],
  [/^\/como-funciona\/?$/, () => V.how()],
  [/^\/admin\/?$/, () => V.admin()],
];
let token = 0;
async function render() {
  const my = ++token, path = location.pathname, q = new URLSearchParams(location.search);
  document.body.dataset.route = path === "/" ? "home" : path.split("/")[1];
  let view;
  try {
    const hit = routes.find(([re]) => re.test(path));
    view = hit ? await hit[1](path.match(hit[0]), q) : V.notFound();
  } catch (e) {
    console.error(e);
    view = { title: "ARCHIVE LSN", html: `<section class="page narrow center"><p class="serif">Não foi possível carregar o catálogo agora. Tente novamente em instantes.</p><button class="btn btn--line" onclick="location.reload()">RECARREGAR</button></section>` };
  }
  if (my !== token) return;
  document.title = view.title; metaDesc.content = view.description || "";
  canonical.href = SITE_URL + (location.pathname === "/" ? "/" : location.pathname.replace(/\/+$/, ""));
  ogUrl.setAttribute("content", canonical.href);
  ogTitle.setAttribute("content", view.title); ogDesc.setAttribute("content", view.description || "");
  ogImg.setAttribute("content", view.image ? (view.image.startsWith("http") ? view.image : SITE_URL + view.image) : SITE_URL + "/images/drop01.jpg");
  robots.setAttribute("content", view.noindex ? "noindex,follow" : "index,follow,max-image-preview:large");
  ld.textContent = view.jsonld ? JSON.stringify(view.jsonld) : "";
  app.innerHTML = view.html;
  window.scrollTo(0, 0);
  view.mount?.(app, { openBag: bagPanel.open });
  if (view.mountBag) renderBag(app.querySelector("[data-bagpage]")).catch(() => {});
  app.focus({ preventScroll: true });
}
export function go(url) { history.pushState(null, "", url); render(); }
addEventListener("popstate", render);
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a) return;
  if (a.target || a.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || /\.\w{2,5}$/.test(u.pathname)) return;
  e.preventDefault();
  if (a.closest("#menu")) menu.close();
  if (a.closest("#bagpanel")) bagPanel.close();
  if (a.closest("#search")) search.close();
  go(u.pathname + u.search);
});
$("[data-open-menu]").addEventListener("click", menu.open);
$("[data-open-search]").addEventListener("click", search.open);
$("[data-open-bag]").addEventListener("click", bagPanel.open);

/* ---- menu: links de contato ---- */
const wa = /^\d+$/.test(WHATSAPP_NUMBER) ? `https://wa.me/${WHATSAPP_NUMBER}` : "https://wa.me/";
document.querySelectorAll("[data-wa]").forEach((a) => (a.href = wa));
document.querySelectorAll("[data-ig]").forEach((a) => (a.href = INSTAGRAM_URL));
const renderCatLinks = () => ($("#catlinks").innerHTML = CATEGORIES.map((c) => `<a href="/colecao/${c.slug}">${c.name.toUpperCase()}</a>`).join("") + `<a href="/colecao" class="all">VER TUDO</a>`);
renderCatLinks();
getProducts().then(renderCatLinks).catch(() => {});

/* ---- cabeçalho ---- */
const hdr = $(".hdr");
const onScroll = () => hdr.classList.toggle("scrolled", scrollY > 8);
addEventListener("scroll", onScroll, { passive: true }); onScroll();

/* ---- abertura (logo) uma vez por sessão, só na home ---- */
const splash = $("#splash");
const skip = sessionStorage.getItem("archivelsn:splash") || location.pathname !== "/" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const endSplash = () => { sessionStorage.setItem("archivelsn:splash", "1"); splash.classList.add("out"); document.body.classList.remove("lock"); setTimeout(() => splash.remove(), 900); };
if (skip) splash.remove(); else { document.body.classList.add("lock"); setTimeout(endSplash, 1900); splash.addEventListener("click", endSplash); }

render();
