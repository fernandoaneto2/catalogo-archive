import { makePanel } from "./ui.js";

// Visualizador de fotos: setas/teclado/deslize para passar, clique para zoom.
const el = document.getElementById("lightbox");
const img = el.querySelector(".lb__img"), count = el.querySelector(".lb__count");
const prev = el.querySelector(".lb__nav--prev"), next = el.querySelector(".lb__nav--next");
let list = [], i = 0, zoom = false;
const panel = makePanel(el, { onClose: () => reset() });

const reset = () => { zoom = false; img.style.transform = ""; el.classList.remove("zoomed"); };
function show(n) {
  i = (n + list.length) % list.length; reset();
  img.src = list[i].src; img.alt = list[i].alt;
  count.textContent = `${i + 1} / ${list.length}`;
  const many = list.length > 1; prev.hidden = next.hidden = !many;
}
export function openLightbox(items, start = 0) { list = items; show(start); panel.open(); }

prev.addEventListener("click", () => show(i - 1));
next.addEventListener("click", () => show(i + 1));
const frame = el.querySelector(".lb__frame"), ZOOM = 1.8;
const origin = (cx, cy) => { const r = frame.getBoundingClientRect(); const px = Math.min(100, Math.max(0, ((cx - r.left) / r.width) * 100)), py = Math.min(100, Math.max(0, ((cy - r.top) / r.height) * 100)); img.style.transformOrigin = `${px}% ${py}%`; };
img.addEventListener("click", (e) => {
  zoom = !zoom; el.classList.toggle("zoomed", zoom);
  if (zoom) { origin(e.clientX, e.clientY); img.style.transform = `scale(${ZOOM})`; } else img.style.transform = "";
});
img.addEventListener("mousemove", (e) => { if (zoom) origin(e.clientX, e.clientY); });
img.addEventListener("touchmove", (e) => { if (zoom) { e.preventDefault(); origin(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
document.addEventListener("keydown", (e) => { if (el.hidden) return; if (e.key === "ArrowLeft") show(i - 1); if (e.key === "ArrowRight") show(i + 1); });
let x0 = null;
el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
el.addEventListener("touchend", (e) => { if (x0 == null || zoom) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50 && list.length > 1) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
