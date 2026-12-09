import { esc, money } from "./util.js";

// Preço circulado à mão (marca do catálogo)
export const circled = (text, cls = "") => `<span class="circled ${cls}"><span class="circled__t">${esc(text)}</span><svg class="circled__o" viewBox="0 0 120 48" preserveAspectRatio="none" aria-hidden="true"><path d="M60 4C30 3 6 12 6 25c0 12 26 20 56 19 31-1 54-9 53-21C114 11 88 3 55 5"/><path d="M58 7C32 8 10 15 11 26c1 10 24 17 51 16 28-1 49-8 47-18-1-9-22-16-50-15"/></svg></span>`;
export const aluguel = (price, cls = "") => `<span class="aluguel ${cls}"><span class="hand">aluguel</span>${circled(money(price))}</span>`;

export const clip = `<svg class="clip" viewBox="0 0 34 70" aria-hidden="true"><path d="M10 50V15a7 7 0 0 1 14 0v38a11 11 0 0 1-22 0V22"/></svg>`;
export const pin = (cls = "") => `<svg class="pin ${cls}" viewBox="0 0 70 18" aria-hidden="true"><path d="M5 9h46c8 0 13-5 13-5s-3 10-13 10H11c-5 0-7-3-7-5s2-4 6-4"/><circle cx="6" cy="9" r="3"/></svg>`;
export const rings = (n = 4) => `<div class="rings" aria-hidden="true">${"<i></i>".repeat(n)}</div>`;

export const frame = ({ tl = "CATÁLOGO", tr = "DROP 01", bl = "ARCHIVE LSN", br = "", cls = "", body = "" }) => `
<section class="frame ${cls}">
  <span class="lab lab--tl">${esc(tl)}</span><span class="lab lab--tr">${esc(tr)}</span>
  <div class="frame__box">${body}</div>
  <span class="lab lab--bl">${esc(bl)}</span><span class="lab lab--br">${esc(br)}</span>
</section>`;

export const badge = (p) => (p.available ? "" : `<span class="badge">INDISPONÍVEL</span>`);

export function card(p) {
  const [a, b] = p.images;
  return `<a class="card ${p.available ? "" : "is-off"}" data-cat="${esc(p.category)}" href="/produto/${esc(p.id)}">
  <div class="card__img">
    <img class="a" src="${esc(a)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
    ${b ? `<img class="b" src="${esc(b)}" alt="" loading="lazy" decoding="async">` : ""}
    ${badge(p)}
    <span class="card__code">${esc(p.id)}</span>
  </div>
  <div class="card__meta"><span class="card__name">${esc(p.name)}</span><span class="card__price">${money(p.price)}</span></div>
</a>`;
}

export const icon = {
  menu: `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 8h18M3 16h18" stroke="currentColor" stroke-width="1.2" fill="none"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="1.2" fill="none"/></svg>`,
};

let toastT;
export function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2600);
}

// Painéis modais (menu, sacola, busca): foco preso, Esc fecha, foco volta.
export function makePanel(el, { onOpen, onClose } = {}) {
  let last = null;
  const focusables = () => [...el.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((n) => n.offsetParent !== null);
  const key = (e) => {
    if (e.key === "Escape") return close();
    if (e.key !== "Tab") return;
    const f = focusables(); if (!f.length) return;
    const first = f[0], lastEl = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
  };
  function open() {
    last = document.activeElement; el.hidden = false;
    requestAnimationFrame(() => { el.classList.add("open"); (el.querySelector("[data-autofocus]") || focusables()[0])?.focus(); });
    document.body.classList.add("lock"); document.addEventListener("keydown", key); onOpen?.();
  }
  function close() {
    if (el.hidden) return;
    el.classList.remove("open"); document.body.classList.remove("lock"); document.removeEventListener("keydown", key);
    setTimeout(() => { el.hidden = true; }, 280); last?.focus?.(); onClose?.();
  }
  el.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close(); });
  return { open, close, get isOpen() { return !el.hidden; } };
}
