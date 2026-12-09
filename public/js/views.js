import { getProducts, getProduct } from "./data.js";
import { CATEGORIES, SIZES, WHATSAPP_NUMBER, INSTAGRAM_URL } from "./config.js";
import { esc, money } from "./util.js";
import { bag } from "./store.js";
import { frame, card, aluguel, clip, pin, rings, badge, toast } from "./ui.js";

const catName = (slug) => CATEGORIES.find((c) => c.slug === slug)?.name;
const slugOf = (name) => CATEGORIES.find((c) => c.name === name)?.slug;

/* ---------------------------------------------------------------- HOME */
export async function home() {
  const all = await getProducts();
  const blocks = CATEGORIES.map((c, i) => {
    const items = all.filter((p) => p.category === c.name);
    const pick = items.slice(0, c.slug === "headpieces" || c.slug === "bolsas" ? 3 : 3);
    let body;
    if (c.slug === "bolsas") {
      body = `<div class="collage">${pick.map((p, k) => `<a href="/produto/${p.id}" class="collage__p r${k}">${pin("p" + k)}<img src="${p.images[0]}" alt="${esc(p.name)}" loading="lazy"></a>`).join("")}</div>`;
    } else if (c.slug === "headpieces") {
      body = `<div class="binder">${rings(4)}${items.slice(0, 2).map((p) => `<a href="/produto/${p.id}"><img src="${p.images[0]}" alt="${esc(p.name)}" loading="lazy"></a>`).join("")}</div>`;
    } else {
      body = `<div class="trio">${pick.map((p) => `<a href="/produto/${p.id}"><img src="${p.images[0]}" alt="${esc(p.name)}" loading="lazy"></a>`).join("")}</div>`;
    }
    body += `<a class="frame__cta label" href="/colecao/${c.slug}">VER ${c.name.toUpperCase()} →</a>`;
    return frame({ br: c.name.toUpperCase(), cls: `frame--cat frame--${c.slug}`, body });
  }).join("");

  return {
    title: "ARCHIVE LSN — Aluguel de roupas e acessórios · Drop 01",
    description: "ARCHIVE LSN: acervo de moda para aluguel. Kimonos, conjuntos, vestidos, calças, tops, bolsas e headpieces do Drop 01. Peças únicas, reserva pelo WhatsApp.",
    html: `
<div class="hero">${frame({ tl: "WELCOME", br: "", cls: "frame--hero", body: `<div class="hero__bg" style="background-image:url(/images/drop01.jpg)"></div><h1 class="hero__title">DROP 01</h1><a class="hero__cta label" href="/colecao">VER A COLEÇÃO</a>` })}</div>
<div class="catalogo">${frame({ cls: "frame--index", body: `
  <div class="index"><img class="index__img" src="/images/catalogo-modelo.jpg" alt="Kimono patchwork jacquard" loading="lazy">
  <nav class="index__list" aria-label="Categorias">${CATEGORIES.map((c) => `<a href="/colecao/${c.slug}">${c.name.toUpperCase()}</a>`).join("")}<a class="index__all label" href="/colecao">VER TUDO</a></nav></div>` })}</div>
${blocks}
<section class="how-teaser"><p class="serif">Peças únicas. Reserve pelo WhatsApp, confirmamos a disponibilidade para a sua data.</p><a class="btn btn--line" href="/como-funciona">COMO FUNCIONA O ALUGUEL</a></section>`,
  };
}

/* --------------------------------------------------------- LISTAGEM */
const ORDERS = { padrao: "PADRÃO DO CATÁLOGO", menor: "MENOR PREÇO", maior: "MAIOR PREÇO" };
const dens = (() => { try { return JSON.parse(localStorage.getItem("archivelsn:grid")) || {}; } catch { return {}; } })();

export async function category({ slug, query }) {
  const all = await getProducts();
  const cat = slug ? CATEGORIES.find((c) => c.slug === slug) : null;
  if (slug && !cat) return notFound();
  const st = { tam: query.get("tam") || "", disp: query.get("disp") === "1", ord: query.get("ord") || "padrao" };
  const title = cat ? cat.name.toUpperCase() : "VER TUDO";

  const html = `
<div class="list-head">${frame({ br: title, cls: `frame--listhead frame--${slug || "todos"}`, body: `<h1 class="list-title">${title}</h1>${slug === "headpieces" ? rings(3) : ""}` })}</div>
<nav class="catnav" aria-label="Categorias"><a href="/colecao" class="${!slug ? "on" : ""}">TODOS</a>${CATEGORIES.map((c) => `<a href="/colecao/${c.slug}" class="${c.slug === slug ? "on" : ""}">${c.name.toUpperCase()}</a>`).join("")}</nav>
<div class="toolbar" role="group" aria-label="Filtros">
  <div class="toolbar__g"><span class="label">TAMANHO</span>${SIZES.map((s) => `<button type="button" class="chip" data-tam="${s}" aria-pressed="false">${s.toUpperCase()}</button>`).join("")}</div>
  <label class="check"><input type="checkbox" data-disp><span class="label">SOMENTE DISPONÍVEIS</span></label>
  <label class="toolbar__g"><span class="label">ORDENAR</span><select data-ord>${Object.entries(ORDERS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
  <div class="dens" role="group" aria-label="Densidade da grade"><span class="label">GRADE</span>
    <span class="dens__m">${[1, 2].map((n) => `<button type="button" data-d="m" data-n="${n}" aria-label="${n} coluna(s)">${n}</button>`).join("")}</span>
    <span class="dens__d">${[2, 4, 6].map((n) => `<button type="button" data-d="d" data-n="${n}" aria-label="${n} colunas">${n}</button>`).join("")}</span></div>
</div>
<p class="count small muted" aria-live="polite"></p>
<div class="grid" data-grid></div>
<p class="empty serif" hidden>Nenhuma peça encontrada com esses filtros.</p>`;

  return {
    title: `${cat ? cat.name : "Coleção completa"} — ARCHIVE LSN · Drop 01`,
    description: `${cat ? cat.name : "Todas as peças"} para aluguel no Drop 01 da ARCHIVE LSN.`,
    html,
    mount(root) {
      const grid = root.querySelector("[data-grid]");
      const apply = () => {
        let list = all.filter((p) => (!cat || p.category === cat.name) && (!st.tam || p.sizes.includes(st.tam)) && (!st.disp || p.available));
        if (st.ord === "menor") list = [...list].sort((a, b) => a.price - b.price);
        if (st.ord === "maior") list = [...list].sort((a, b) => b.price - a.price);
        grid.innerHTML = list.map(card).join("");
        root.querySelector(".empty").hidden = list.length > 0;
        root.querySelector(".count").textContent = `${list.length} ${list.length === 1 ? "peça" : "peças"}`;
        root.querySelectorAll("[data-tam]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tam === st.tam));
        root.querySelector("[data-disp]").checked = st.disp; root.querySelector("[data-ord]").value = st.ord;
        const q = new URLSearchParams(); if (st.tam) q.set("tam", st.tam); if (st.disp) q.set("disp", "1"); if (st.ord !== "padrao") q.set("ord", st.ord);
        history.replaceState(null, "", location.pathname + (q.size ? "?" + q : ""));
      };
      const density = () => {
        const m = dens.m || 2, d = dens.d || 4;
        grid.style.setProperty("--cm", m); grid.style.setProperty("--cd", d);
        root.querySelectorAll("[data-d]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.n === (b.dataset.d === "m" ? m : d))));
      };
      root.addEventListener("click", (e) => {
        const t = e.target.closest("[data-tam]"), d = e.target.closest("[data-d]");
        if (t) { st.tam = st.tam === t.dataset.tam ? "" : t.dataset.tam; apply(); }
        if (d) { dens[d.dataset.d] = +d.dataset.n; localStorage.setItem("archivelsn:grid", JSON.stringify(dens)); density(); }
      });
      root.querySelector("[data-disp]").addEventListener("change", (e) => { st.disp = e.target.checked; apply(); });
      root.querySelector("[data-ord]").addEventListener("change", (e) => { st.ord = e.target.value; apply(); });
      apply(); density();
    },
  };
}

/* ---------------------------------------------------------- PRODUTO */
export async function product({ id }) {
  const p = await getProduct(id);
  if (!p) return notFound();
  const cat = p.category, multi = p.sizes.length > 1;
  const imgs = p.images.map((src, i) => `<figure class="pimg" data-cat="${esc(cat)}"><img src="${esc(src)}" alt="${esc(p.name)}${i ? " — foto " + (i + 1) : ""}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></figure>`).join("");
  const bagsCls = cat === "Bolsas" ? "pimgs--pins" : cat === "Headpieces" ? "pimgs--binder" : "";

  return {
    title: `${p.name} (${p.id}) — ARCHIVE LSN`,
    description: `${p.name}. Aluguel ${money(p.price)}. ${p.description}`.slice(0, 160),
    html: `
<article class="pdp ${p.available ? "" : "is-off"}">
  <div class="pwrap"><div class="pimgs ${bagsCls}" tabindex="0" aria-label="Fotos de ${esc(p.name)}">${imgs}</div>${p.images.length > 1 ? `<div class="pdots" aria-hidden="true">${p.images.map((_, i) => `<i class="${i ? "" : "on"}"></i>`).join("")}</div>` : ""}</div>
  <div class="pinfo"><div class="pinfo__in">
    <nav class="crumbs label" aria-label="Você está em"><a href="/colecao">COLEÇÃO</a> / <a href="/colecao/${slugOf(cat)}">${esc(cat.toUpperCase())}</a></nav>
    <div class="folder">
      <div class="folder__tab label">ARCHIVE LSN _ ${esc(p.drop.toUpperCase())}</div>
      <div class="folder__back"><span class="folder__code">${esc(p.id)}</span></div>
      <div class="folder__front">${clip}
        <h1 class="pname">${esc(p.name)}</h1>
        <ul class="tags hand">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        ${aluguel(p.price)}
      </div>
    </div>
    <p class="status label ${p.available ? "ok" : "off"}"><i></i>${p.available ? "DISPONÍVEL" : "INDISPONÍVEL"}${p.unique ? " · PEÇA ÚNICA" : ""}</p>
    <p class="pdesc serif">${esc(p.description)}</p>
    ${p.brand ? `<p class="small">Marca: ${esc(p.brand)}</p>` : ""}
    <dl class="meas serif"><dt>Tamanho</dt><dd>${esc(p.size)}</dd>${p.measurements.map((m) => { const [k, ...v] = m.split(": "); return `<dt>${esc(k)}</dt><dd>${esc(v.join(": "))}</dd>`; }).join("")}</dl>
    ${multi ? `<fieldset class="sizes"><legend class="label">ESCOLHA O TAMANHO</legend>${p.sizes.map((s) => `<label><input type="radio" name="size" value="${esc(s)}"><span>${esc(s)}</span></label>`).join("")}</fieldset>` : ""}
    <button class="btn btn--solid" type="button" data-add ${p.available ? "" : "disabled"}>${p.available ? "ADICIONAR À SACOLA" : "INDISPONÍVEL NO MOMENTO"}</button>
    <p class="error" role="alert" data-msg></p>
  </div></div>
</article>`,
    mount(root, { openBag }) {
      const msg = root.querySelector("[data-msg]");
      root.querySelector("[data-add]").addEventListener("click", () => {
        msg.textContent = "";
        let size = p.sizes[0];
        if (multi) { size = root.querySelector('input[name="size"]:checked')?.value; if (!size) { msg.textContent = "Escolha o tamanho antes de adicionar."; return; } }
        if (bag.add(p.id, size) === "duplicate") { msg.textContent = "Esta peça já está na sua sacola."; toast("Esta peça já está na sua sacola"); return; }
        openBag();
      });
      const box = root.querySelector(".pimgs"), dots = root.querySelectorAll(".pdots i");
      if (dots.length) box.addEventListener("scroll", () => { const i = Math.round(box.scrollLeft / box.clientWidth); dots.forEach((d, k) => d.classList.toggle("on", k === i)); }, { passive: true });
    },
  };
}

/* ----------------------------------------------------------- OUTRAS */
export function bagPage() {
  return { title: "Sacola — ARCHIVE LSN", description: "Revise suas peças e solicite o aluguel pelo WhatsApp.", html: `<section class="page narrow"><h1 class="page__title">SACOLA</h1><div data-bagpage></div></section>`, mountBag: true };
}
export function how() {
  return { title: "Como funciona o aluguel — ARCHIVE LSN", description: "Como alugar na ARCHIVE LSN: reserva pelo WhatsApp, confirmação de disponibilidade, retirada e devolução.",
    html: `<section class="page narrow"><h1 class="page__title">COMO FUNCIONA</h1>
  <ol class="steps serif">
    <li><span class="hand">1</span><div><h2 class="label">ESCOLHA AS PEÇAS</h2><p>Navegue pelo Drop 01 e adicione à sacola as peças que quiser. Cada peça é única: há apenas um exemplar.</p></div></li>
    <li><span class="hand">2</span><div><h2 class="label">SOLICITE PELO WHATSAPP</h2><p>Informe seu nome e a data do evento. Abrimos uma mensagem pronta para a ARCHIVE LSN, sem pagamento online.</p></div></li>
    <li><span class="hand">3</span><div><h2 class="label">CONFIRMAMOS A DISPONIBILIDADE</h2><p>Respondemos pelo WhatsApp confirmando se as peças estão livres na sua data e combinando valores e prazos. <em>[texto editável]</em></p></div></li>
    <li><span class="hand">4</span><div><h2 class="label">RETIRADA E DEVOLUÇÃO</h2><p>Combinamos o local e o horário de retirada e a data de devolução da peça. <em>[texto editável]</em></p></div></li>
  </ol>
  <a class="btn btn--line" href="/colecao">VER A COLEÇÃO</a></section>` };
}
export function admin() {
  return { title: "Área da loja — ARCHIVE LSN", description: "Área reservada.", html: `<section class="page narrow center"><h1 class="page__title">ÁREA DA LOJA</h1><p class="serif">Em breve.</p></section>` };
}
export function notFound() {
  return { title: "Página não encontrada — ARCHIVE LSN", description: "", html: `<section class="page narrow center"><h1 class="page__title">404</h1><p class="serif">Essa página não existe no acervo.</p><a class="btn btn--line" href="/">VOLTAR AO INÍCIO</a></section>` };
}
