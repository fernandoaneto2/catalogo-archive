export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (n) => (n == null ? "sob consulta" : "R$" + Number(n).toLocaleString("pt-BR"));
export const pad = (n) => String(n).padStart(2, "0");
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
// "2026-12-09" -> "09/12/2026"
export const dateBR = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
export const isValidFutureISO = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso || "") && iso >= todayISO() && !Number.isNaN(Date.parse(iso));
export const slugify = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
