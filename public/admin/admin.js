import { auth, rest, rpc, publicUrl, upload, removeFiles, isAdmin } from "/admin/sb.js";

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => (n == null ? "sob consulta" : "R$" + Number(n).toLocaleString("pt-BR"));
const root = $("#root");
const STATUS = { available: "Disponível", unavailable: "Alugada / Indisponível", hidden: "Oculta", archived: "Arquivada" };
const SIZES = ["Único", "PP", "P", "M", "G", "GG"];
const MEAS = ["Busto", "Tórax", "Cintura", "Quadril", "Comprimento"];

let toastT;
function toast(msg, { undo, bad } = {}) {
  const el = $("#toast"); el.className = bad ? "bad" : ""; el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button">Desfazer</button>` : ""}`;
  requestAnimationFrame(() => el.classList.add("on"));
  if (undo) el.querySelector("button").onclick = () => { el.classList.remove("on"); undo(); };
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), undo ? 6000 : 3200);
}
const fail = (e) => { console.error(e); if (e?.status === 401) { auth.logout(); go("/admin/login"); return; } toast(friendly(e), { bad: true }); };
function friendly(e) {
  const m = String(e?.message || "");
  if (/duplicate key|unique/i.test(m)) return "Já existe uma peça com esse código.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem conexão. Verifique a internet e tente de novo.";
  if (/row-level security|permission denied/i.test(m)) return "Você não tem permissão para essa ação.";
  return m || "Algo deu errado. Tente de novo.";
}
function modal({ title, body, ok = "CONFIRMAR", danger = false, check }) {
  return new Promise((res) => {
    const m = $("#modal"); const prev = document.activeElement;
    m.hidden = false;
    m.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="mt"><h2 id="mt">${esc(title)}</h2><div>${body}</div>
      <div class="row"><button class="btn" data-no>CANCELAR</button><button class="btn ${danger ? "btn--danger" : "btn--solid"}" data-ok ${check ? "disabled" : ""}>${esc(ok)}</button></div></div>`;
    const okb = $("[data-ok]", m), inp = $("input", m);
    if (inp) { inp.focus(); inp.addEventListener("input", () => (okb.disabled = inp.value.trim().toUpperCase() !== check)); } else okb.focus();
    const close = (v) => { m.hidden = true; m.innerHTML = ""; document.removeEventListener("keydown", key); prev?.focus?.(); res(v); };
    const key = (e) => { if (e.key === "Escape") close(false); };
    document.addEventListener("keydown", key);
    $("[data-no]", m).onclick = () => close(false); okb.onclick = () => close(true);
    m.onclick = (e) => { if (e.target === m) close(false); };
  });
}

/* ---------- navegação ---------- */
let dirty = false;
window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
async function go(path, replace = false) {
  if (dirty && !replace && !(await modal({ title: "Sair sem salvar?", body: "<p>As alterações desta peça ainda não foram salvas.</p>", ok: "SAIR SEM SALVAR", danger: true }))) return;
  dirty = false;
  history[replace ? "replaceState" : "pushState"](null, "", path); render();
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-link]"); if (!a || e.metaKey || e.ctrlKey || a.target === "_blank") return;
  e.preventDefault(); go(a.getAttribute("href"));
});
let lastPath = location.pathname;
window.addEventListener("popstate", async () => {
  if (dirty) { const np = location.pathname + location.search; history.pushState(null, "", lastPath); if (!(await modal({ title: "Sair sem salvar?", body: "<p>As alterações desta peça ainda não foram salvas.</p>", ok: "SAIR SEM SALVAR", danger: true }))) return; dirty = false; history.pushState(null, "", np); }
  render();
});

/* ---------- dados ---------- */
let adminOk = false, busy = 0;
const S = { cats: [], drops: [], products: null };
const loadMeta = async () => { [S.cats, S.drops] = await Promise.all([rest("categories?select=*&order=sort_order"), rest("drops?select=*&order=sort_order")]); };
const loadProducts = async () => {
  S.products = await rest("products?select=*,category:categories(name,code_prefix),drop:drops(name),sizes:product_sizes(*),images:product_images(*)&order=created_at.desc");
  S.products.forEach((p) => { p.images.sort((a, b) => a.sort_order - b.sort_order); p.sizes.sort((a, b) => a.size.localeCompare(b.size)); });
};
const cover = (p) => (p.images[0] ? publicUrl(p.images[0].storage_path) : "");

/* ---------- casca (menu) ---------- */
const NAV = [["/admin", "Início"], ["/admin/pecas", "Peças"], ["/admin/categorias", "Categorias"], ["/admin/drops", "Drops"], ["/admin/conta", "Conta"]];
function shell(inner, path) {
  const cur = (h) => (h === "/admin" ? path === "/admin" : path.startsWith(h)) ? ' aria-current="page"' : "";
  root.innerHTML = `<div class="shell">
    <aside class="side"><img src="/logo.svg" alt="ARCHIVE LSN">
      ${NAV.map(([h, t]) => `<a href="${h}" data-link${cur(h)}>${t}</a>`).join("")}<a href="/admin/ajuda" data-link${cur("/admin/ajuda")}>Ajuda</a><span class="sp"></span>
      <a href="/" target="_blank" rel="noopener">Ver site ↗</a><a href="#" data-logout>Sair</a></aside>
    <div><div class="mobhead"><img src="/logo.svg" alt="ARCHIVE LSN"><a class="link" href="/" target="_blank" rel="noopener">Ver site ↗</a></div>
    <main class="main" id="main" tabindex="-1">${inner}</main></div>
    <nav class="bnav" aria-label="Menu do painel">${NAV.map(([h, t]) => `<a href="${h}" data-link${cur(h)}>${t}</a>`).join("")}</nav></div>`;
  $("[data-logout]").onclick = (e) => { e.preventDefault(); adminOk = false; auth.logout(); go("/admin/login", true); };
}

/* ---------- login ---------- */
function loginView(msg = "") {
  document.title = "Entrar · Painel ARCHIVE LSN";
  root.innerHTML = `<div class="login"><form class="login__box" novalidate>
    <img class="login__logo" src="/logo.svg" alt="ARCHIVE LSN"><h1>Painel da loja</h1>
    <label class="field"><span class="label">E-MAIL</span><input type="email" name="email" autocomplete="username" required></label>
    <label class="field"><span class="label">SENHA</span><input type="password" name="password" autocomplete="current-password" required></label>
    <p class="err" role="alert">${esc(msg)}</p>
    <button class="btn btn--solid" type="submit">ENTRAR</button>
    <p class="help" style="margin-top:12px;text-align:center">Esqueceu a senha? Fale com quem cuida do site para redefinir.</p></form></div>`;
  const f = $("form"), er = $(".err");
  f.onsubmit = async (e) => {
    e.preventDefault(); er.textContent = "";
    if (!f.email.value.trim() || !f.password.value) { er.textContent = "Informe e-mail e senha."; return; }
    const b = $("button", f); b.disabled = true; b.textContent = "ENTRANDO…";
    try {
      await auth.login(f.email.value.trim(), f.password.value);
      if (!(await isAdmin())) { auth.logout(); throw new Error("Acesso negado: esta conta não é administradora."); }
      go("/admin", true);
    } catch (x) { er.textContent = friendly(x); b.disabled = false; b.textContent = "ENTRAR"; }
  };
  f.email.focus();
}

/* ---------- início ---------- */
async function homeView() {
  document.title = "Início · Painel ARCHIVE LSN";
  shell(`<h1>Olá!</h1><p class="muted" style="margin:6px 0 22px">Resumo do acervo.</p><div class="skel" style="aspect-ratio:5/1"></div>`, "/admin");
  await Promise.all([loadMeta(), loadProducts()]);
  const act = S.products.filter((p) => p.status !== "archived");
  const n = (s) => S.products.filter((p) => p.status === s).length;
  const bycat = S.cats.map((c) => ({ c, n: act.filter((p) => p.category_id === c.id).length }));
  const max = Math.max(1, ...bycat.map((x) => x.n));
  const recent = [...S.products].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5);
  shell(`<div class="top"><div><h1>Olá!</h1><p class="muted">Resumo do acervo.</p></div>
    <div class="row"><a class="btn btn--solid" href="/admin/pecas/nova" data-link>+ NOVA PEÇA</a><a class="btn" href="/admin/pecas" data-link>VER TODAS AS PEÇAS</a><a class="btn" href="/" target="_blank" rel="noopener">VER SITE ↗</a></div></div>
    <div class="stats"><div class="stat"><b>${n("available") + n("unavailable")}</b><span>No site</span></div><div class="stat"><b>${n("available")}</b><span>Disponíveis</span></div>
      <div class="stat"><b>${n("unavailable")}</b><span>Alugadas / indisp.</span></div><div class="stat"><b>${n("hidden")}</b><span>Ocultas</span></div></div>
    <div class="cols"><section class="box"><h2>Peças por categoria</h2><ul class="bars">${bycat.map(({ c, n }) => `<li><span>${esc(c.name)}</span><span><i style="width:${(n / max) * 100}%"></i></span><b>${n}</b></li>`).join("")}</ul></section>
    <section class="box"><h2>Últimas editadas</h2><ul class="recent">${recent.map((p) => `<li><img src="${esc(cover(p))}" alt=""><div class="grow"><b>${esc(p.code)}</b> · ${esc(p.name)}<br><span class="small muted">${new Date(p.updated_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span></div><a class="link" href="/admin/pecas/${p.id}" data-link>Editar</a></li>`).join("") || '<li class="muted">Nenhuma peça ainda.</li>'}</ul></section></div>`, "/admin");
}

/* ---------- lista de peças ---------- */
const F = { q: "", cat: "", drop: "", status: "ativas", size: "", sort: "recentes", view: localStorage.getItem("archivelsn:admin:view") || "grid" };
const sel = new Set();
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
// mesma regra do site: primeiro a ordem da categoria (menu), depois a ordem da peça dentro dela
const catOrder = (id) => S.cats.find((c) => c.id === id)?.sort_order ?? 1e6;
const byOrder = (a, b) => catOrder(a.category_id) - catOrder(b.category_id) || a.sort_order - b.sort_order || a.code.localeCompare(b.code);
function filtered() {
  const q = norm(F.q);
  let l = S.products.filter((p) =>
    (F.status === "ativas" ? p.status !== "archived" : F.status === "todas" || p.status === F.status) &&
    (!F.cat || p.category_id === F.cat) && (!F.drop || p.drop_id === F.drop) && (!F.size || p.sizes.some((s) => s.size === F.size)) &&
    (!q || norm(p.name + " " + p.code + " " + p.tags.join(" ")).includes(q)));
  const cmp = { recentes: (a, b) => b.created_at.localeCompare(a.created_at), codigo: (a, b) => a.code.localeCompare(b.code), nome: (a, b) => a.name.localeCompare(b.name), preco: (a, b) => (a.price ?? 1e9) - (b.price ?? 1e9), ordem: byOrder }[F.sort];
  return l.sort(cmp);
}
const sizesTxt = (p) => p.sizes.map((s) => `${s.size}${s.quantity !== 1 ? " ×" + s.quantity : ""}${s.is_available ? "" : " (indisp.)"}`).join(", ");
const canToggle = (p) => p.status === "available" || p.status === "unavailable";
const toggleHtml = (p) => `<label class="sw"><input type="checkbox" data-toggle="${p.id}" ${p.status === "available" ? "checked" : ""} ${canToggle(p) ? "" : "disabled"} aria-label="Disponível: ${esc(p.name)}"><i></i><span>${p.status === "available" ? "Disponível" : p.status === "unavailable" ? "Alugada" : STATUS[p.status]}</span></label>`;
const ordHtml = (p, l) => {
  if (F.sort !== "ordem") return "";
  const same = l.filter((x) => x.category_id === p.category_id), i = same.indexOf(p);
  return `<span class="ord" role="group" aria-label="Posição no site"><button class="btn btn--sm" data-mv="${p.id}" data-dir="-1" ${i <= 0 ? "disabled" : ""} aria-label="Subir ${esc(p.code)} na ordem do site" title="Subir">▲</button><button class="btn btn--sm" data-mv="${p.id}" data-dir="1" ${i === same.length - 1 ? "disabled" : ""} aria-label="Descer ${esc(p.code)} na ordem do site" title="Descer">▼</button></span>`;
};
// move a peça uma posição dentro da própria categoria; renumera 1..n para nunca haver empate
async function moveProduct(id, dir) {
  const l = filtered(), p = S.products.find((x) => x.id === id);
  const vis = l.filter((x) => x.category_id === p.category_id), j = vis.indexOf(p) + dir;
  if (j < 0 || j >= vis.length) return;
  const all = S.products.filter((x) => x.category_id === p.category_id).sort(byOrder);
  const a = all.indexOf(p), b = all.indexOf(vis[j]);
  [all[a], all[b]] = [all[b], all[a]];
  const changes = all.map((x, n) => [x, n + 1]).filter(([x, n]) => x.sort_order !== n);
  try {
    await Promise.all(changes.map(([x, n]) => rest(`products?id=eq.${x.id}`, { method: "PATCH", body: { sort_order: n } })));
    changes.forEach(([x, n]) => (x.sort_order = n));
    toast(`${p.code} movida para ${dir < 0 ? "antes" : "depois"} de ${vis[j].code}.`);
  } catch (e) { fail(e); }
  drawList();
}
const menuHtml = (p) => `<span class="menu"><button class="btn btn--sm" data-menu="${p.id}" aria-haspopup="true" aria-expanded="false">MAIS ⋯</button></span>`;

async function setStatus(ids, status, label) {
  const prev = ids.map((id) => [id, S.products.find((p) => p.id === id).status]);
  try {
    await rest(`products?id=in.(${ids.join(",")})`, { method: "PATCH", body: { status } });
    ids.forEach((id) => (S.products.find((p) => p.id === id).status = status));
    toast(label, { undo: async () => { try { for (const [id, st] of prev) await rest(`products?id=eq.${id}`, { method: "PATCH", body: { status: st } }); prev.forEach(([id, st]) => (S.products.find((p) => p.id === id).status = st)); drawList(); toast("Desfeito."); } catch (e) { fail(e); } } });
  } catch (e) { fail(e); }
  drawList();
}
function closeMenus() { $$(".menu__list").forEach((m) => m.remove()); $$("[data-menu]").forEach((b) => b.setAttribute("aria-expanded", "false")); }
document.addEventListener("click", (e) => { if (!e.target.closest(".menu")) closeMenus(); });

async function pecasView() {
  document.title = "Peças · Painel ARCHIVE LSN";
  shell(`<div class="top"><h1>Peças</h1><a class="btn btn--solid" href="/admin/pecas/nova" data-link>+ NOVA PEÇA</a></div><div class="grid">${'<div class="skel"></div>'.repeat(4)}</div>`, "/admin/pecas");
  try { if (!S.cats.length) await loadMeta(); await loadProducts(); } catch (e) { return fail(e); }
  sel.clear();
  const opt = (arr, v, all) => `<option value="">${all}</option>` + arr.map((x) => `<option value="${x.id || x}" ${(x.id || x) === v ? "selected" : ""}>${esc(x.name || x)}</option>`).join("");
  const allSizes = [...new Set(S.products.flatMap((p) => p.sizes.map((s) => s.size)))];
  shell(`<div class="top"><h1>Peças</h1><a class="btn btn--solid" href="/admin/pecas/nova" data-link>+ NOVA PEÇA</a></div>
    <div class="filters"><label class="search"><span class="label" hidden>Buscar</span><input type="search" id="fq" placeholder="Buscar por nome, código ou tag" value="${esc(F.q)}"></label>
      <select id="fc" aria-label="Categoria">${opt(S.cats, F.cat, "Todas as categorias")}</select>
      <select id="fd" aria-label="Drop">${opt(S.drops, F.drop, "Todos os drops")}</select>
      <select id="fs" aria-label="Status">${[["ativas", "Ativas"], ["available", "Disponíveis"], ["unavailable", "Alugadas"], ["hidden", "Ocultas"], ["archived", "Arquivadas"], ["todas", "Todas"]].map(([v, t]) => `<option value="${v}" ${F.status === v ? "selected" : ""}>${t}</option>`).join("")}</select>
      <select id="fz" aria-label="Tamanho">${opt(allSizes, F.size, "Todos os tamanhos")}</select></div>
    <div class="bar"><div class="row"><select id="fo" aria-label="Ordenar" style="width:auto">${[["recentes", "Mais recentes"], ["codigo", "Código"], ["nome", "Nome"], ["preco", "Preço"], ["ordem", "Ordem no site (com setas)"]].map(([v, t]) => `<option value="${v}" ${F.sort === v ? "selected" : ""}>${t}</option>`).join("")}</select><span class="muted small" id="cnt"></span></div>
      <div class="seg" role="group" aria-label="Visualização"><button data-v="grid" aria-pressed="${F.view === "grid"}">Grade</button><button data-v="list" aria-pressed="${F.view === "list"}">Lista</button></div></div>
    <div id="list"></div><div id="bulk"></div>`, "/admin/pecas");
  // campo de busca: só "input" (o "change" ao sair do campo redesenhava a lista e engolia o primeiro toque em MAIS ⋯)
  const bind = (id, k) => { const h = (e) => { F[k] = e.target.value; drawList(); }; $(id).oninput = h; if ($(id).tagName === "SELECT") $(id).onchange = h; };
  bind("#fq", "q"); bind("#fc", "cat"); bind("#fd", "drop"); bind("#fs", "status"); bind("#fz", "size"); bind("#fo", "sort");
  $$("[data-v]").forEach((b) => (b.onclick = () => { F.view = b.dataset.v; localStorage.setItem("archivelsn:admin:view", F.view); $$("[data-v]").forEach((x) => x.setAttribute("aria-pressed", x === b)); drawList(); }));
  drawList();
}
function drawList() {
  const box = $("#list"); if (!box) return;
  const l = filtered(); $("#cnt").textContent = `${l.length} peça${l.length === 1 ? "" : "s"}`;
  if (!l.length) { box.innerHTML = `<div class="empty"><p class="serif">Nenhuma peça encontrada.</p><a class="btn btn--solid" href="/admin/pecas/nova" data-link>+ CADASTRAR PEÇA</a></div>`; drawBulk(); return; }
  const chk = (p) => `<label class="pc__sel"><input type="checkbox" data-sel="${p.id}" ${sel.has(p.id) ? "checked" : ""} aria-label="Selecionar ${esc(p.code)}"></label>`;
  if (F.view === "grid") {
    box.innerHTML = `<div class="grid">${l.map((p) => `<article class="pc ${p.status === "unavailable" ? "is-off" : ""} ${p.status === "archived" ? "is-arch" : ""}">
      <a class="pc__img" href="/admin/pecas/${p.id}" data-link>${chk(p)}${cover(p) ? `<img src="${esc(cover(p))}" alt="" loading="lazy">` : ""}</a>
      <div class="pc__body"><span class="pc__code">${esc(p.code)} · ${esc(p.category.name)} · ${esc(p.drop.name)}</span><a class="pc__name" href="/admin/pecas/${p.id}" data-link>${esc(p.name)}</a>
        <span class="pc__meta">${money(p.price)} · ${esc(sizesTxt(p))}</span><span><span class="tag tag--${p.status}">${STATUS[p.status]}</span></span>
        <div class="pc__act">${toggleHtml(p)}${ordHtml(p, l)}${menuHtml(p)}</div></div></article>`).join("")}</div>`;
  } else {
    box.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th></th><th></th><th>Código</th><th>Nome</th><th>Categoria</th><th>Drop</th><th>Preço</th><th>Tamanhos</th><th>Status</th><th>Disp.</th><th></th></tr></thead><tbody>${l.map((p) => `<tr>
      <td><input type="checkbox" data-sel="${p.id}" ${sel.has(p.id) ? "checked" : ""} aria-label="Selecionar ${esc(p.code)}"></td><td>${cover(p) ? `<img src="${esc(cover(p))}" alt="">` : ""}</td>
      <td>${esc(p.code)}</td><td><a href="/admin/pecas/${p.id}" data-link><b>${esc(p.name)}</b></a></td><td>${esc(p.category.name)}</td><td>${esc(p.drop.name)}</td><td>${money(p.price)}</td><td>${esc(sizesTxt(p))}</td>
      <td><span class="tag tag--${p.status}">${STATUS[p.status]}</span></td><td>${toggleHtml(p)}</td><td>${ordHtml(p, l)}${menuHtml(p)}</td></tr>`).join("")}</tbody></table></div>`;
  }
  $$("[data-toggle]", box).forEach((i) => (i.onchange = () => setStatus([i.dataset.toggle], i.checked ? "available" : "unavailable", i.checked ? "Peça marcada como disponível." : "Peça marcada como indisponível.")));
  $$("[data-mv]", box).forEach((b) => (b.onclick = () => moveProduct(b.dataset.mv, Number(b.dataset.dir))));
  $$("[data-sel]", box).forEach((i) => (i.onchange = () => { i.checked ? sel.add(i.dataset.sel) : sel.delete(i.dataset.sel); drawBulk(); }));
  $$("[data-menu]", box).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const open = b.nextElementSibling; closeMenus(); if (open) return; openMenu(b); }));
  drawBulk();
}
function openMenu(b) {
  const p = S.products.find((x) => x.id === b.dataset.menu); b.setAttribute("aria-expanded", "true");
  const el = document.createElement("div"); el.className = "menu__list"; el.setAttribute("role", "menu");
  el.innerHTML = `<a role="menuitem" href="/admin/pecas/${p.id}" data-link>Editar</a><a role="menuitem" href="/admin/pecas/nova?de=${p.id}" data-link>Duplicar</a>
    <a role="menuitem" href="/produto/${esc(p.code)}" target="_blank" rel="noopener">Ver no site ↗</a>
    <button role="menuitem" data-a="arch">${p.status === "archived" ? "Restaurar" : "Arquivar"}</button><button role="menuitem" class="danger" data-a="del">Excluir definitivamente</button>`;
  b.parentElement.append(el); $("a,button", el).focus();
  el.onkeydown = (e) => { if (e.key === "Escape") { closeMenus(); b.focus(); } };
  $("[data-a=arch]", el).onclick = () => { closeMenus(); p.status === "archived" ? setStatus([p.id], "unavailable", "Peça restaurada (indisponível até você ligar).") : setStatus([p.id], "archived", "Peça arquivada. Ela saiu do site."); };
  $("[data-a=del]", el).onclick = () => { closeMenus(); deleteProduct(p); };
}
function drawBulk() {
  const b = $("#bulk"); if (!b) return;
  if (!sel.size) { b.innerHTML = ""; return; }
  b.innerHTML = `<div class="bulk"><b>${sel.size} selecionada${sel.size > 1 ? "s" : ""}</b><button class="btn btn--sm" data-b="available">Disponível</button><button class="btn btn--sm" data-b="unavailable">Indisponível</button><button class="btn btn--sm" data-b="hidden">Ocultar</button><button class="btn btn--sm" data-b="archived">Arquivar</button><button class="btn btn--sm" data-b="x">Limpar</button></div>`;
  $$("[data-b]", b).forEach((x) => (x.onclick = () => { if (x.dataset.b === "x") { sel.clear(); drawList(); return; } const ids = [...sel]; sel.clear(); setStatus(ids, x.dataset.b, `${ids.length} peça${ids.length > 1 ? "s" : ""}: ${STATUS[x.dataset.b].toLowerCase()}.`); }));
}
async function deleteProduct(p) {
  const ok = await modal({ title: "Excluir definitivamente", danger: true, ok: "EXCLUIR", check: p.code.toUpperCase(),
    body: `<p>Isso apaga <b>${esc(p.name)}</b>, os tamanhos e as fotos. <b>Não pode ser desfeito.</b> Para só tirar do site, use “Arquivar”.</p><p style="margin:10px 0 6px">Digite <b>${esc(p.code)}</b> para confirmar:</p><input type="text" autocomplete="off" aria-label="Código da peça">` });
  if (!ok) return;
  try { await removeFiles(p.images.map((i) => i.storage_path)); await rest(`products?id=eq.${p.id}`, { method: "DELETE" }); S.products = S.products.filter((x) => x.id !== p.id); toast("Peça excluída."); if (location.pathname.startsWith("/admin/pecas/") ) go("/admin/pecas", true); else drawList(); } catch (e) { fail(e); }
}

/* ---------- formulário de peça ---------- */
async function compress(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  let blob = await new Promise((r) => c.toBlob(r, "image/webp", 0.8));
  if (!blob || blob.type !== "image/webp") blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
  return blob;
}
const blank = () => ({ id: null, code: "", codeTouched: false, name: "", category_id: "", drop_id: S.drops.find((d) => d.is_active)?.id || S.drops[0]?.id || "", price: "", description: "", tags: [], measurements: [], brand: "", status: "available", is_featured: false, internal_notes: "", sizes: [{ size: "Único", quantity: 1, is_available: true }], images: [] });

async function formView(id, dupId) {
  shell(`<h1>${id ? "Editar peça" : "Nova peça"}</h1><div class="skel" style="aspect-ratio:3/1;margin-top:20px"></div>`, "/admin/pecas");
  try { await loadMeta(); if (!S.products) await loadProducts(); } catch (e) { return fail(e); }
  let f = blank(), orig = null;
  if (id) {
    const p = S.products.find((x) => x.id === id); if (!p) return notFound();
    orig = p;
    f = { id: p.id, code: p.code, codeTouched: true, name: p.name, category_id: p.category_id, drop_id: p.drop_id, price: p.price ?? "", description: p.description, tags: [...p.tags], measurements: [...p.measurements], brand: p.brand || "", status: p.status, is_featured: p.is_featured, internal_notes: p.internal_notes || "",
      sizes: p.sizes.map((s) => ({ id: s.id, size: s.size, quantity: s.quantity, is_available: s.is_available })), images: p.images.map((i) => ({ id: i.id, path: i.storage_path, url: publicUrl(i.storage_path) })) };
  } else if (dupId) {
    const p = S.products.find((x) => x.id === dupId);
    if (p) f = { ...blank(), name: p.name, category_id: p.category_id, drop_id: p.drop_id, price: p.price ?? "", description: p.description, tags: [...p.tags], measurements: [...p.measurements], brand: p.brand || "", sizes: p.sizes.map((s) => ({ size: s.size, quantity: s.quantity, is_available: true })) };
  }
  document.title = (id ? "Editar " + f.code : "Nova peça") + " · Painel ARCHIVE LSN";
  const mark = () => { dirty = true; };
  const suggest = async () => { if (f.id || f.codeTouched || !f.category_id) return; try { f.code = await rpc("next_product_code", { p_category: f.category_id }); const i = $("#code"); if (i) i.value = f.code; } catch (e) { fail(e); } };
  const draw = () => {
    const sizeOpts = (v) => SIZES.concat(SIZES.includes(v) || !v ? [] : [v]).map((s) => `<option ${s === v ? "selected" : ""}>${esc(s)}</option>`).join("") + `<option value="__o">Outro…</option>`;
    $("#main").innerHTML = `<div class="top"><h1>${id ? "Editar peça" : "Nova peça"}</h1>${id ? `<a class="link" href="/produto/${esc(f.code)}" target="_blank" rel="noopener">Ver no site ↗</a>` : ""}</div>
    <form class="form" novalidate>
      <section class="sec"><h2>Fotos</h2>
        <div class="drop" id="drop"><p>Arraste as fotos aqui</p><label class="btn btn--sm" for="files">ESCOLHER FOTOS</label><input id="files" type="file" accept="image/*" multiple hidden><span class="help">Até 8 fotos. A primeira é a capa. Elas são reduzidas automaticamente (WebP, máx. 1600 px).</span></div>
        <div class="thumbs">${f.images.map((im, i) => `<div class="th"><img src="${esc(im.url)}" alt="Foto ${i + 1}">${i === 0 ? '<span class="cover">CAPA</span>' : ""}${im.progress != null ? `<progress max="100" value="${im.progress}"></progress>` : ""}<div class="acts"><button type="button" data-im="l" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Mover para antes">←</button><button type="button" data-im="r" data-i="${i}" ${i === f.images.length - 1 ? "disabled" : ""} aria-label="Mover para depois">→</button><button type="button" data-im="x" data-i="${i}" aria-label="Remover foto">✕</button></div></div>`).join("")}</div></section>
      <section class="sec"><h2>Informações</h2>
        <label class="field"><span class="label">NOME *</span><input type="text" id="name" value="${esc(f.name)}" maxlength="140"><span class="err" data-e="name"></span></label>
        <div class="two"><label class="field"><span class="label">CATEGORIA *</span><select id="cat"><option value="">Escolha…</option>${S.cats.map((c) => `<option value="${c.id}" ${c.id === f.category_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select><span class="err" data-e="cat"></span></label>
          <label class="field"><span class="label">DROP *</span><select id="drop_id">${S.drops.map((d) => `<option value="${d.id}" ${d.id === f.drop_id ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></label></div>
        <div class="two"><label class="field"><span class="label">CÓDIGO *</span><input type="text" id="code" value="${esc(f.code)}" maxlength="12" autocapitalize="characters"><span class="help">Gerado sozinho ao escolher a categoria. Pode editar.</span><span class="err" data-e="code"></span></label>
          <label class="field"><span class="label">PREÇO DO ALUGUEL (R$)</span><input type="text" id="price" inputmode="decimal" value="${esc(f.price)}" placeholder="vazio = sob consulta"><span class="err" data-e="price"></span></label></div>
        <label class="field"><span class="label">DESCRIÇÃO</span><textarea id="desc" maxlength="1500">${esc(f.description)}</textarea><span class="help" id="dc">${f.description.length}/1500</span></label>
        <div class="field"><span class="label">TAGS (palavras manuscritas)</span><div class="chips">${f.tags.map((t, i) => `<span class="chip">${esc(t)}<button type="button" data-tag="${i}" aria-label="Remover ${esc(t)}">✕</button></span>`).join("")}</div><input type="text" id="tagin" placeholder="Digite e aperte Enter"></div>
        <label class="field"><span class="label">MARCA (opcional)</span><input type="text" id="brand" value="${esc(f.brand)}"></label></section>
      <section class="sec"><h2>Tamanhos e quantidades</h2><div class="lines">${f.sizes.map((s, i) => `<div class="line sizeline"><select data-sz="${i}" aria-label="Tamanho">${sizeOpts(s.size)}</select><input type="number" min="0" max="99" data-q="${i}" value="${s.quantity}" aria-label="Quantidade"><label class="sw"><input type="checkbox" data-av="${i}" ${s.is_available ? "checked" : ""} aria-label="Disponível"><i></i></label><button type="button" class="rm" data-rs="${i}" aria-label="Remover tamanho" ${f.sizes.length < 2 ? "disabled" : ""}>✕</button></div>`).join("")}</div>
        <span class="err" data-e="sizes"></span><button type="button" class="btn btn--sm" id="addsize">+ ADICIONAR TAMANHO</button></section>
      <section class="sec"><h2>Medidas</h2><div class="lines">${f.measurements.map((m, i) => `<div class="line"><input type="text" data-m="${i}" value="${esc(m)}" placeholder="Ex.: Busto: 90 cm" aria-label="Medida ${i + 1}"><span class="row" style="gap:4px"><button type="button" class="rm" data-mu="${i}" aria-label="Subir" ${i === 0 ? "disabled" : ""}>↑</button><button type="button" class="rm" data-rm="${i}" aria-label="Remover">✕</button></span></div>`).join("")}</div>
        <div class="quick">${MEAS.map((m) => `<button type="button" data-qm="${m}">+ ${m}</button>`).join("")}<button type="button" data-qm="">+ Outra</button></div></section>
      <section class="sec"><h2>Publicação</h2>
        <label class="field"><span class="label">STATUS</span><select id="status">${Object.entries(STATUS).map(([v, t]) => `<option value="${v}" ${v === f.status ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="sw" style="margin-bottom:14px"><input type="checkbox" id="feat" ${f.is_featured ? "checked" : ""}><i></i><span>Destacar na home</span></label>
        <label class="field"><span class="label">ANOTAÇÕES INTERNAS (só você vê)</span><textarea id="notes" style="min-height:80px">${esc(f.internal_notes)}</textarea></label></section>
      <section class="sec"><h2>Como vai aparecer</h2><div class="preview"><img id="pimg" src="${esc(f.images[0]?.url || "")}" alt=""><div><span class="label">${esc(f.code || "CÓDIGO")}</span><div class="serif" style="font-size:22px">${esc(f.name || "Nome da peça")}</div><div class="muted">${f.price === "" ? "sob consulta" : money(Number(String(f.price).replace(",", ".")))}</div></div></div></section>
      <p class="err" id="gerr" role="alert"></p>
      <div class="sticky"><button type="button" class="btn" id="cancel">CANCELAR</button>${id ? "" : '<button type="button" class="btn" id="saveNew">SALVAR E CADASTRAR OUTRA</button>'}<button type="button" class="btn btn--solid" id="save">SALVAR</button></div>
    </form>`;
    wire();
  };
  const wire = () => {
    const form = $("form"); const val = (id, k, fn = (v) => v) => ($(id).oninput = (e) => { f[k] = fn(e.target.value); mark(); });
    val("#name", "name"); val("#desc", "description"); val("#brand", "brand"); val("#notes", "internal_notes"); val("#price", "price");
    $("#desc").addEventListener("input", (e) => ($("#dc").textContent = `${e.target.value.length}/1500`));
    $("#code").oninput = (e) => { f.code = e.target.value.toUpperCase().replace(/\s/g, ""); f.codeTouched = true; e.target.value = f.code; mark(); };
    $("#cat").onchange = async (e) => { f.category_id = e.target.value; mark(); await suggest(); };
    $("#drop_id").onchange = (e) => { f.drop_id = e.target.value; mark(); };
    $("#status").onchange = (e) => { f.status = e.target.value; mark(); };
    $("#feat").onchange = (e) => { f.is_featured = e.target.checked; mark(); };
    const ti = $("#tagin"); ti.onkeydown = (e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); const v = ti.value.trim(); if (v && !f.tags.includes(v)) { f.tags.push(v); mark(); draw(); $("#tagin").focus(); } } };
    $$("[data-tag]").forEach((b) => (b.onclick = () => { f.tags.splice(+b.dataset.tag, 1); mark(); draw(); }));
    $$("[data-sz]").forEach((s) => (s.onchange = () => { let v = s.value; if (v === "__o") { v = (prompt("Qual tamanho? (ex.: M forma grande)") || "").trim(); if (!v) { draw(); return; } } f.sizes[+s.dataset.sz].size = v; mark(); draw(); }));
    $$("[data-q]").forEach((s) => (s.oninput = () => { f.sizes[+s.dataset.q].quantity = Math.max(0, parseInt(s.value || "0", 10) || 0); mark(); }));
    $$("[data-av]").forEach((s) => (s.onchange = () => { f.sizes[+s.dataset.av].is_available = s.checked; mark(); }));
    $$("[data-rs]").forEach((b) => (b.onclick = () => { f.sizes.splice(+b.dataset.rs, 1); mark(); draw(); }));
    $("#addsize").onclick = () => { const used = f.sizes.map((s) => s.size); f.sizes.push({ size: SIZES.find((s) => !used.includes(s)) || "Único", quantity: 1, is_available: true }); mark(); draw(); };
    $$("[data-m]").forEach((s) => (s.oninput = () => { f.measurements[+s.dataset.m] = s.value; mark(); }));
    $$("[data-rm]").forEach((b) => (b.onclick = () => { f.measurements.splice(+b.dataset.rm, 1); mark(); draw(); }));
    $$("[data-mu]").forEach((b) => (b.onclick = () => { const i = +b.dataset.mu; [f.measurements[i - 1], f.measurements[i]] = [f.measurements[i], f.measurements[i - 1]]; mark(); draw(); }));
    $$("[data-qm]").forEach((b) => (b.onclick = () => { f.measurements.push(b.dataset.qm ? b.dataset.qm + ": " : ""); mark(); draw(); const ins = $$("[data-m]"); ins[ins.length - 1].focus(); }));
    $$("[data-im]").forEach((b) => (b.onclick = () => { const i = +b.dataset.i, k = b.dataset.im; if (k === "x") f.images.splice(i, 1); else { const j = k === "l" ? i - 1 : i + 1;[f.images[i], f.images[j]] = [f.images[j], f.images[i]]; } mark(); draw(); }));
    const add = async (files) => {
      const imgs = [...files].filter((x) => x.type.startsWith("image/") || /\.(heic|heif)$/i.test(x.name));
      if (f.images.length + imgs.length > 8) { toast("Máximo de 8 fotos por peça.", { bad: true }); }
      for (const file of imgs.slice(0, 8 - f.images.length)) {
        if (file.size > 25 * 1024 * 1024) { toast(`“${file.name}” é grande demais.`, { bad: true }); continue; }
        try { const blob = await compress(file); f.images.push({ blob, url: URL.createObjectURL(blob) }); mark(); } catch { toast(`Não consegui ler “${file.name}”. Use JPG, PNG ou WebP.`, { bad: true }); }
      }
      draw();
    };
    $("#files").onchange = (e) => { add(e.target.files); e.target.value = ""; };
    const dz = $("#drop");
    ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("is-over"); }));
    ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("is-over"); }));
    dz.addEventListener("drop", (e) => add(e.dataTransfer.files));
    $("#cancel").onclick = () => go("/admin/pecas");
    $("#save").onclick = () => save(false); const sn = $("#saveNew"); if (sn) sn.onclick = () => save(true);
    form.onsubmit = (e) => e.preventDefault();
  };
  const validate = () => {
    const E = {}; const price = String(f.price).trim().replace(",", ".");
    if (!f.name.trim()) E.name = "Informe o nome da peça.";
    if (!f.category_id) E.cat = "Escolha a categoria.";
    if (!/^[A-Z]{2,5}\d{3,}$/.test(f.code)) E.code = "Use letras e números, ex.: VES005.";
    if (price !== "" && !(Number(price) >= 0)) E.price = "Informe um valor válido, ex.: 120.";
    const names = f.sizes.map((s) => s.size.trim().toLowerCase());
    if (!f.sizes.length || names.some((n) => !n)) E.sizes = "Informe ao menos um tamanho."; else if (new Set(names).size !== names.length) E.sizes = "Há tamanhos repetidos.";
    $$("[data-e]").forEach((el) => (el.textContent = E[el.dataset.e] || ""));
    if (Object.keys(E).length) { const first = $("[data-e]:not(:empty)"); first?.scrollIntoView({ block: "center", behavior: "smooth" }); $("#gerr").textContent = "Confira os campos destacados."; return false; }
    $("#gerr").textContent = ""; return true;
  };
  let saving = false;
  const save = async (again) => {
    if (saving || !validate()) return; saving = true;
    const btns = $$(".sticky .btn"); btns.forEach((b) => (b.disabled = true)); $("#save").textContent = "SALVANDO…";
    try {
      const price = String(f.price).trim().replace(",", ".");
      const row = { code: f.code, name: f.name.trim(), category_id: f.category_id, drop_id: f.drop_id, price: price === "" ? null : Number(price), description: f.description.trim(), tags: f.tags, measurements: f.measurements.map((m) => m.trim()).filter(Boolean), brand: f.brand.trim() || null, status: f.status, is_featured: f.is_featured, internal_notes: f.internal_notes.trim() || null };
      let pid = f.id;
      // peça nova (ou que mudou de categoria) entra no FIM da sua categoria no site
      if (!pid || (orig && orig.category_id !== f.category_id)) {
        const [last] = await rest(`products?select=sort_order&category_id=eq.${f.category_id}&order=sort_order.desc&limit=1`);
        row.sort_order = (last?.sort_order ?? 0) + 1;
      }
      if (pid) await rest(`products?id=eq.${pid}`, { method: "PATCH", body: row });
      else { const [r] = await rest("products?select=id", { method: "POST", prefer: "return=representation", body: row }); pid = r.id; f.id = pid; }
      // tamanhos
      const keep = f.sizes.map((s) => s.size.trim());
      const old = orig?.sizes || [];
      const drop = old.filter((o) => !keep.includes(o.size));
      if (drop.length) await rest(`product_sizes?id=in.(${drop.map((d) => d.id).join(",")})`, { method: "DELETE" });
      await rest("product_sizes?on_conflict=product_id,size", { method: "POST", prefer: "resolution=merge-duplicates", body: f.sizes.map((s) => ({ product_id: pid, size: s.size.trim(), quantity: s.quantity, is_available: s.is_available })) });
      // fotos
      const oldImgs = orig?.images || [];
      const kept = f.images.filter((i) => i.id).map((i) => i.id);
      const gone = oldImgs.filter((o) => !kept.includes(o.id));
      if (gone.length) { await rest(`product_images?id=in.(${gone.map((g) => g.id).join(",")})`, { method: "DELETE" }); await removeFiles(gone.map((g) => g.storage_path)).catch(() => {}); }
      const stamp = Date.now();
      for (const [n, im] of f.images.entries()) {
        if (im.id) { await rest(`product_images?id=eq.${im.id}`, { method: "PATCH", body: { sort_order: n } }); continue; }
        im.progress = 10; draw();
        const ext = im.blob.type === "image/webp" ? "webp" : "jpg", path = `${f.code}/${f.code}-${n + 1}-${stamp}.${ext}`;
        await upload(path, im.blob);
        await rest("product_images", { method: "POST", body: { product_id: pid, storage_path: path, alt: row.name, sort_order: n } });
      }
      dirty = false; S.products = null; toast("Peça salva. Já está no site.");
      if (again) go("/admin/pecas/nova", true); else go("/admin/pecas", true);
    } catch (e) { saving = false; draw(); fail(e); const b = $("#save"); if (b) b.textContent = "SALVAR"; return; }
    saving = false;
  };
  draw();
  if (!id) await suggest(), draw();
}

/* ---------- categorias e drops ---------- */
async function catsView() {
  document.title = "Categorias · Painel ARCHIVE LSN";
  shell(`<h1>Categorias</h1><div class="skel" style="aspect-ratio:4/1;margin-top:20px"></div>`, "/admin/categorias");
  try { await Promise.all([loadMeta(), loadProducts()]); } catch (e) { return fail(e); }
  const count = (id) => S.products.filter((p) => p.category_id === id).length;
  shell(`<div class="top"><h1>Categorias</h1></div><p class="muted" style="margin-bottom:14px">A ordem define o menu do site. O prefixo forma o código das peças novas (ex.: VES005). Categorias sem peças visíveis não aparecem no site.</p>
    <div class="box" style="overflow-x:auto"><table class="ctab"><thead><tr><th>Nome</th><th>Prefixo</th><th>Ordem</th><th>Peças</th><th></th></tr></thead><tbody>
    ${[...S.cats, { id: "", name: "", code_prefix: "", sort_order: (S.cats.at(-1)?.sort_order || 0) + 1 }].map((c) => `<tr data-id="${c.id}"><td><input type="text" data-k="name" value="${esc(c.name)}" placeholder="Nova categoria" aria-label="Nome"></td><td class="sm"><input type="text" data-k="code_prefix" value="${esc(c.code_prefix)}" maxlength="5" placeholder="ABC" aria-label="Prefixo"></td><td class="sm"><input type="number" data-k="sort_order" value="${c.sort_order}" aria-label="Ordem"></td><td>${c.id ? count(c.id) : ""}</td>
      <td><button class="btn btn--sm btn--solid" data-save>${c.id ? "SALVAR" : "CRIAR"}</button> ${c.id ? `<button class="btn btn--sm btn--danger" data-del ${count(c.id) ? 'disabled title="Há peças nesta categoria"' : ""}>EXCLUIR</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`, "/admin/categorias");
  $$("tr[data-id]").forEach((tr) => {
    const get = () => ({ name: $("[data-k=name]", tr).value.trim(), code_prefix: $("[data-k=code_prefix]", tr).value.trim().toUpperCase(), sort_order: parseInt($("[data-k=sort_order]", tr).value || "0", 10) || 0 });
    $("[data-save]", tr).onclick = async () => {
      const b = get(); if (!b.name || !/^[A-Z]{2,5}$/.test(b.code_prefix)) return toast("Informe o nome e um prefixo de 2 a 5 letras.", { bad: true });
      try { if (tr.dataset.id) await rest(`categories?id=eq.${tr.dataset.id}`, { method: "PATCH", body: b }); else await rest("categories", { method: "POST", body: { ...b, slug: b.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") } }); toast("Categoria salva."); catsView(); } catch (e) { fail(e); }
    };
    const d = $("[data-del]", tr); if (d) d.onclick = async () => { if (!(await modal({ title: "Excluir categoria", body: "<p>Excluir esta categoria vazia?</p>", ok: "EXCLUIR", danger: true }))) return; try { await rest(`categories?id=eq.${tr.dataset.id}`, { method: "DELETE" }); toast("Categoria excluída."); catsView(); } catch (e) { fail(e); } };
  });
}
async function dropsView() {
  document.title = "Drops · Painel ARCHIVE LSN";
  shell(`<h1>Drops</h1><div class="skel" style="aspect-ratio:4/1;margin-top:20px"></div>`, "/admin/drops");
  try { await loadMeta(); } catch (e) { return fail(e); }
  shell(`<div class="top"><h1>Drops</h1></div><p class="muted" style="margin-bottom:14px">O nome do drop aparece na mensagem do WhatsApp. Drops desativados somem do site.</p>
    <div class="box" style="overflow-x:auto"><table class="ctab"><thead><tr><th>Nome</th><th>Ordem</th><th>Ativo</th><th></th></tr></thead><tbody>
    ${[...S.drops, { id: "", name: "", sort_order: (S.drops.at(-1)?.sort_order || 0) + 1, is_active: true }].map((d) => `<tr data-id="${d.id}"><td><input type="text" data-k="name" value="${esc(d.name)}" placeholder="Ex.: Drop 02" aria-label="Nome"></td><td class="sm"><input type="number" data-k="sort_order" value="${d.sort_order}" aria-label="Ordem"></td><td><label class="sw"><input type="checkbox" data-k="is_active" ${d.is_active ? "checked" : ""} aria-label="Ativo"><i></i></label></td><td><button class="btn btn--sm btn--solid" data-save>${d.id ? "SALVAR" : "CRIAR"}</button></td></tr>`).join("")}</tbody></table></div>`, "/admin/drops");
  $$("tr[data-id]").forEach((tr) => ($("[data-save]", tr).onclick = async () => {
    const b = { name: $("[data-k=name]", tr).value.trim(), sort_order: parseInt($("[data-k=sort_order]", tr).value || "0", 10) || 0, is_active: $("[data-k=is_active]", tr).checked };
    if (!b.name) return toast("Informe o nome do drop.", { bad: true });
    try { if (tr.dataset.id) await rest(`drops?id=eq.${tr.dataset.id}`, { method: "PATCH", body: b }); else await rest("drops", { method: "POST", body: { ...b, slug: b.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") } }); toast("Drop salvo."); dropsView(); } catch (e) { fail(e); }
  }));
}

/* ---------- conta e ajuda ---------- */
function contaView() {
  document.title = "Conta · Painel ARCHIVE LSN";
  shell(`<div class="top"><h1>Conta</h1></div><div class="box" style="max-width:460px"><p class="muted" style="margin-bottom:16px">Você está logada como <b>${esc(auth.email || "")}</b>.</p>
    <form novalidate><h2>Trocar senha</h2><br><label class="field"><span class="label">NOVA SENHA (mín. 8 caracteres)</span><input type="password" name="p1" autocomplete="new-password"></label>
    <label class="field"><span class="label">REPITA A NOVA SENHA</span><input type="password" name="p2" autocomplete="new-password"></label><p class="err" role="alert"></p><button class="btn btn--solid" type="submit">SALVAR SENHA</button></form>
    <hr style="border:0;border-top:1px solid var(--line);margin:22px 0"><div class="row"><button class="btn" data-logout2>SAIR</button><a class="link" href="/admin/ajuda" data-link>Como usar o painel</a></div></div>`, "/admin/conta");
  const f = $("form"), er = $(".err");
  f.onsubmit = async (e) => { e.preventDefault(); er.textContent = ""; if (f.p1.value.length < 8) { er.textContent = "A senha precisa ter ao menos 8 caracteres."; return; } if (f.p1.value !== f.p2.value) { er.textContent = "As senhas não são iguais."; return; }
    try { await auth.changePassword(f.p1.value); f.reset(); toast("Senha alterada."); } catch (x) { er.textContent = friendly(x); } };
  $("[data-logout2]").onclick = () => { adminOk = false; auth.logout(); go("/admin/login", true); };
}
function ajudaView() {
  document.title = "Ajuda · Painel ARCHIVE LSN";
  shell(`<div class="top"><h1>Como usar o painel</h1></div><div class="help-doc box">
    <h2>Cadastrar uma peça</h2><ol><li>Toque em <b>+ Nova peça</b>.</li><li>Adicione as fotos (a primeira é a capa; use as setas para mudar a ordem).</li><li>Preencha nome, categoria e drop. O código aparece sozinho.</li><li>Informe o preço, a descrição, os tamanhos (e quantas unidades) e as medidas.</li><li>Toque em <b>Salvar</b>. A peça já aparece no site.</li></ol>
    <h2>Marcar como alugada ou disponível</h2><ul><li>Na lista de peças, use o interruptor de cada peça: verde = disponível, laranja = alugada.</li><li>Se errar, toque em <b>Desfazer</b> no aviso que aparece embaixo.</li><li>Quando alugada, a peça continua no site, mas com o selo “Indisponível”.</li></ul>
    <h2>Editar</h2><ul><li>Toque na peça (ou em <b>Mais → Editar</b>), mude o que precisar e salve.</li><li><b>Duplicar</b> copia os dados para cadastrar uma peça parecida mais rápido.</li></ul>
    <h2>Ocultar, arquivar e excluir</h2><ul><li><b>Oculta</b>: some do site, mas continua na lista (bom para peças ainda não lançadas).</li><li><b>Arquivar</b>: tira do site e da lista padrão, guardando tudo. Dá para restaurar depois (filtro “Arquivadas”).</li><li><b>Excluir definitivamente</b>: apaga tudo, inclusive as fotos. Exige digitar o código e não tem volta.</li></ul>
    <h2>Várias peças de uma vez</h2><ul><li>Marque as peças na lista e use a barra preta que aparece: disponível, indisponível, ocultar ou arquivar.</li></ul>
    <h2>Ordem das peças no site</h2><ul><li>Peça nova entra sempre no <b>fim da sua categoria</b>.</li><li>Para mudar, abra <b>Peças</b>, escolha ordenar por <b>Ordem no site (com setas)</b> e use ▲ ▼ em cada peça. As categorias seguem a ordem da aba Categorias.</li></ul>
    <h2>Categorias e drops</h2><ul><li>Em <b>Categorias</b> você muda nome e ordem do menu. Em <b>Drops</b> cria o Drop 02 e liga/desliga cada drop.</li></ul></div>`, "/admin/ajuda");
}
const notFound = () => { shell(`<h1>Página não encontrada</h1><p style="margin:14px 0"><a class="btn" href="/admin" data-link>VOLTAR AO INÍCIO</a></p>`, ""); };

/* ---------- roteador ---------- */

async function render() {
  lastPath = location.pathname; closeMenus();
  const path = location.pathname.replace(/\/+$/, "") || "/admin";
  if (!auth.logged) { if (path !== "/admin/login") return go("/admin/login", true); return loginView(); }
  if (path === "/admin/login") return go("/admin", true);
  const my = ++busy;
  try { if (!adminOk && !(adminOk = await isAdmin())) { auth.logout(); return loginView("Acesso negado: esta conta não é administradora."); } } catch (e) { return fail(e); }
  if (my !== busy) return;
  let m;
  if (path === "/admin") return homeView();
  if (path === "/admin/pecas") return pecasView();
  if (path === "/admin/pecas/nova") return formView(null, new URLSearchParams(location.search).get("de"));
  if ((m = path.match(/^\/admin\/pecas\/([0-9a-f-]{36})$/))) return formView(m[1]);
  if (path === "/admin/categorias") return catsView();
  if (path === "/admin/drops") return dropsView();
  if (path === "/admin/conta") return contaView();
  if (path === "/admin/ajuda") return ajudaView();
  notFound();
}
render();
