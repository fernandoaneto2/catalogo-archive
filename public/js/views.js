import { getProducts, getProduct } from "./data.js";
import { CATEGORIES, SIZES, WHATSAPP_NUMBER, INSTAGRAM_URL, SITE_URL } from "./config.js";
import { esc, money, todayISO, dateBR, isValidFutureISO } from "./util.js";
import { buildMessage, openWhatsapp } from "./whatsapp.js";
import { bag } from "./store.js";
import { openLightbox } from "./lightbox.js";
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
<section class="intro" aria-label="Apresentação">
  <span class="lab lab--tl label">ARCHIVE LSN</span><span class="lab lab--tr label">DROP 01</span>
  <div class="intro__grid">
    <div class="intro__media">
      <a class="intro__main" href="/produto/HEA001" aria-label="Ver HEA001"><img src="/images/HEA001-1.jpg" alt="Modelo usando headpiece de cristais e correntes" fetchpriority="high"></a>
      <a class="intro__sub" href="/produto/TOP001" aria-label="Ver TOP001"><img src="/images/TOP001-1.jpg" alt="Modelo usando top de paetês" loading="eager"></a>
    </div>
    <div class="intro__copy">
      <p class="intro__text">Uma seleção independente de peças <em>statement</em>, escolhidas especialmente para transformar a maneira como você se expressa e vive cada ocasião</p>
      <a class="intro__cta label" href="/colecao">VER A COLEÇÃO <span aria-hidden="true">→</span></a>
    </div>
  </div>
</section>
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
  const imgs = p.images.map((src, i) => `<figure class="pimg" data-i="${i}" data-cat="${esc(cat)}"><img src="${esc(src)}" alt="${esc(p.name)}${i ? " — foto " + (i + 1) : ""}" tabindex="0" role="button" aria-label="Ampliar foto ${i + 1} de ${p.images.length}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}></figure>`).join("");
  const bagsCls = cat === "Bolsas" ? "pimgs--pins" : cat === "Headpieces" ? "pimgs--binder" : "";

  return {
    title: `${p.name} (${p.id}) — ARCHIVE LSN`,
    image: p.images[0],
    jsonld: {
      "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.id, description: p.description || p.name,
      image: p.images, category: p.category, ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
      ...(p.price != null ? { offers: { "@type": "Offer", priceCurrency: "BRL", price: p.price, availability: p.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: SITE_URL + "/produto/" + p.id } } : {}),
    },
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
    ${p.available ? "" : `<p class="status label off"><i></i>INDISPONÍVEL NO MOMENTO</p>`}
    ${multi ? `<fieldset class="sizes"><legend class="label">ESCOLHA O TAMANHO</legend>${p.sizeInfo.map((s) => `<label><input type="radio" name="size" value="${esc(s.size)}" ${s.available ? "" : "disabled"}><span ${s.available ? "" : 'class="off" title="Indisponível"'}>${esc(s.size)}</span></label>`).join("")}</fieldset>` : ""}
    <p class="pdesc serif">${esc(p.description)}</p>
    ${p.brand ? `<p class="small">Marca: ${esc(p.brand)}</p>` : ""}
    <dl class="meas serif"><dt>Tamanho</dt><dd>${esc(p.size)}</dd>${p.measurements.map((m) => { const [k, ...v] = m.split(": "); return `<dt>${esc(k)}</dt><dd>${esc(v.join(": "))}</dd>`; }).join("")}</dl>
    <div class="actions">
      <button class="btn btn--solid addbtn" type="button" data-add ${p.available ? "" : "disabled"}><span class="addbtn__t">${p.available ? "ADICIONAR À SACOLA" : "INDISPONÍVEL NO MOMENTO"}</span><span class="addbtn__bar" aria-hidden="true"></span></button>
      <button class="btn btn--line" type="button" data-wa-toggle aria-expanded="false" ${p.available ? "" : "disabled"}>SOLICITAR ALUGUEL VIA WHATSAPP</button>
    </div>
    <form class="quick bag-form" data-quick hidden novalidate>
      <p class="small muted">Pedido só desta peça. Para pedir várias, use “Adicionar à sacola”.</p>
      <label class="field"><span class="label">NOME COMPLETO</span><input name="nome" autocomplete="name" placeholder="Ex.: Letícia Souza" required value="${esc(bag.nome)}"></label>
      <label class="field"><span class="label">DATA DO EVENTO</span><input name="data" type="date" min="${todayISO()}" value="${esc(bag.data)}"><span class="small muted" data-echo>${bag.data ? "Data: " + dateBR(bag.data) : "Formato: DD/MM/AAAA"}</span></label>
      <button class="btn btn--solid" type="submit">ENVIAR PELO WHATSAPP</button>
    </form>
    <p class="error" role="alert" data-msg></p>
  </div></div>
</article>`,
    mount(root, { openBag }) {
      const msg = root.querySelector("[data-msg]"), addBtn = root.querySelector("[data-add]"), label = addBtn.querySelector(".addbtn__t");
      const chosen = () => {
        if (!multi) return p.sizes[0];
        const v = root.querySelector('input[name="size"]:checked')?.value;
        if (!v) msg.textContent = "Escolha o tamanho antes de continuar.";
        return v;
      };
      const fly = () => {
        const from = addBtn.getBoundingClientRect(), to = document.querySelector("[data-open-bag]").getBoundingClientRect();
        const c = document.createElement("img"); c.src = p.images[0]; c.alt = "";
        Object.assign(c.style, { position: "fixed", left: from.left + from.width / 2 - 36 + "px", top: from.top + from.height / 2 - 48 + "px", width: "72px", height: "96px", objectFit: "cover", zIndex: 70, pointerEvents: "none", boxShadow: "0 2px 10px rgba(0,0,0,.25)" });
        document.body.append(c);
        const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
        return c.animate([{ transform: "scale(1)", opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 60}px) scale(.7)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.08)`, opacity: 0.3 }], { duration: 800, easing: "cubic-bezier(.45,0,.55,1)" }).finished.then(() => c.remove());
      };
      let busy = false;
      addBtn.addEventListener("click", async () => {
        if (busy) return; msg.textContent = "";
        const size = chosen(); if (!size) return;
        if (bag.has(p.id)) { msg.textContent = "Esta peça já está na sua sacola."; toast("Esta peça já está na sua sacola"); return; }
        busy = true; addBtn.classList.add("is-adding"); label.textContent = "ADICIONANDO…";
        await fly();
        bag.add(p.id, size);
        const cnt = document.querySelector(".hdr [data-count]").parentElement; cnt.classList.remove("bump"); void cnt.offsetWidth; cnt.classList.add("bump");
        addBtn.classList.remove("is-adding"); addBtn.classList.add("is-done"); label.textContent = "ADICIONADA ✓";
        setTimeout(() => { openBag(); }, 500);
        setTimeout(() => { addBtn.classList.remove("is-done"); label.textContent = "ADICIONAR À SACOLA"; busy = false; }, 1600);
      });
      const quick = root.querySelector("[data-quick]"), tog = root.querySelector("[data-wa-toggle]");
      tog.addEventListener("click", () => { msg.textContent = ""; if (quick.hidden && !chosen()) return; quick.hidden = !quick.hidden; tog.setAttribute("aria-expanded", String(!quick.hidden)); if (!quick.hidden) quick.nome.focus(); });
      quick.data.addEventListener("input", () => { bag.setField("data", quick.data.value); quick.querySelector("[data-echo]").textContent = quick.data.value ? "Data: " + dateBR(quick.data.value) : "Formato: DD/MM/AAAA"; });
      quick.nome.addEventListener("input", () => bag.setField("nome", quick.nome.value));
      quick.addEventListener("submit", (e) => {
        e.preventDefault();
        const size = chosen(); if (!size) return;
        const nome = quick.nome.value.trim(), dataISO = quick.data.value;
        if (nome.split(/\s+/).filter(Boolean).length < 2) { msg.textContent = "Informe seu nome completo (nome e sobrenome)."; quick.nome.focus(); return; }
        if (!dataISO) { msg.textContent = "Informe a data do evento."; quick.data.focus(); return; }
        if (!isValidFutureISO(dataISO)) { msg.textContent = "A data do evento não pode ser no passado."; quick.data.focus(); return; }
        msg.textContent = "";
        openWhatsapp(buildMessage({ nome, dataISO, items: [{ product: p, size }] }));
      });
      const figs = [...root.querySelectorAll(".pimg img")];
      const open = (k) => openLightbox(figs.map((f) => ({ src: f.src, alt: f.alt })), k);
      figs.forEach((f, k) => { f.addEventListener("click", () => open(k)); f.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(k); } }); });
      const box = root.querySelector(".pimgs"), dots = root.querySelectorAll(".pdots i");
      if (dots.length) box.addEventListener("scroll", () => { const i = Math.round(box.scrollLeft / box.clientWidth); dots.forEach((d, k) => d.classList.toggle("on", k === i)); }, { passive: true });
    },
  };
}

/* ----------------------------------------------------------- OUTRAS */
export function bagPage() {
  return { noindex: true, title: "Sacola — ARCHIVE LSN", description: "Revise suas peças e solicite o aluguel pelo WhatsApp.", html: `<section class="page narrow"><h1 class="page__title">SACOLA</h1><div data-bagpage></div></section>`, mountBag: true };
}
export function how() {
  return { title: "Como funciona o aluguel — ARCHIVE LSN", description: "Como alugar na ARCHIVE LSN: reserva pelo WhatsApp, confirmação de disponibilidade, retirada e devolução.",
    html: `<section class="page narrow"><h1 class="page__title">COMO FUNCIONA</h1>
  <ol class="steps serif">
    <li><span class="hand">1</span><div><h2 class="label">ESCOLHA AS SUAS PEÇAS</h2><p>Explore o DROP 01 e adicione à sacola as peças que despertarem o seu interesse.</p></div></li>
    <li><span class="hand">2</span><div><h2 class="label">SOLICITE A SUA RESERVA</h2><p>Ao finalizar a seleção, informe o seu nome e a data do evento. Você será direcionada ao WhatsApp da ARCHIVE LSN para dar continuidade à solicitação.</p></div></li>
    <li><span class="hand">3</span><div><h2 class="label">CONFIRMAÇÃO DE DISPONIBILIDADE</h2><p>Verificaremos a disponibilidade das peças para a data desejada e entraremos em contato para confirmar os valores e as condições da locação.</p></div></li>
    <li><span class="hand">4</span><div><h2 class="label">RETIRADA E DEVOLUÇÃO</h2><p>Com a sua reserva confirmada mediante o pagamento, combinaremos os detalhes de retirada e devolução.</p></div></li>
  </ol>
  <a class="btn btn--line" href="/colecao">VER A COLEÇÃO</a></section>` };
}
export function admin() {
  return { noindex: true, title: "Área da loja — ARCHIVE LSN", description: "Área reservada.", html: `<section class="page narrow center"><h1 class="page__title">ÁREA DA LOJA</h1><p class="serif">Em breve.</p></section>` };
}
export function notFound() {
  return { noindex: true, title: "Página não encontrada — ARCHIVE LSN", description: "", html: `<section class="page narrow center"><h1 class="page__title">404</h1><p class="serif">Essa página não existe no acervo.</p><a class="btn btn--line" href="/">VOLTAR AO INÍCIO</a></section>` };
}
