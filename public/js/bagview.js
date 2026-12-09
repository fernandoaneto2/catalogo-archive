import { bag } from "./store.js";
import { getProducts } from "./data.js";
import { esc, money, todayISO, dateBR, isValidFutureISO } from "./util.js";
import { toast } from "./ui.js";
import { buildMessage, openWhatsapp } from "./whatsapp.js";

// Renderiza a sacola (usada no painel lateral e na página /sacola).
export async function renderBag(root, { onNavigate } = {}) {
  const all = await getProducts();
  const gone = bag.items.filter((i) => !all.some((p) => p.id === i.id));
  if (gone.length) { gone.forEach((i) => bag.remove(i.id)); toast("Uma peça da sua sacola não está mais disponível."); }
  const rows = bag.items.map((i) => ({ ...i, product: all.find((p) => p.id === i.id) })).filter((r) => r.product);
  const hasOff = rows.some((r) => !r.product.available);
  const total = rows.reduce((s, r) => s + (r.product.price || 0), 0);

  if (!rows.length) {
    root.innerHTML = `<div class="bag-empty"><p class="serif">Sua sacola está vazia.</p><a class="btn btn--line" href="/colecao" data-close>VER COLEÇÃO</a></div>`;
    return;
  }
  root.innerHTML = `
  <ul class="bag-list">${rows.map(({ product: p, size }) => `
    <li class="bag-item ${p.available ? "" : "is-off"}">
      <a href="/produto/${esc(p.id)}" data-close class="bag-item__img" data-cat="${esc(p.category)}"><img src="${esc(p.images[0])}" alt="${esc(p.name)}" loading="lazy"></a>
      <div class="bag-item__info">
        <span class="label">${esc(p.id)}</span>
        <a href="/produto/${esc(p.id)}" data-close class="bag-item__name">${esc(p.name)}</a>
        ${p.sizes.length > 1 && size ? `<span class="small">Tam. ${esc(size)}</span>` : `<span class="small">Tam. ${esc(p.size)}</span>`}
        <span class="small">Aluguel ${money(p.price)}</span>
        ${p.available ? "" : `<span class="warn">Indisponível no momento — remova para continuar.</span>`}
        <button class="link" type="button" data-remove="${esc(p.id)}">remover</button>
      </div>
    </li>`).join("")}</ul>
  <div class="bag-total"><span class="label">TOTAL ESTIMADO</span><span>${money(total)}</span></div>
  <p class="small muted">Valor apenas informativo. A disponibilidade e o valor final são confirmados pelo WhatsApp.</p>
  <form class="bag-form" novalidate>
    <label class="field"><span class="label">NOME COMPLETO</span><input name="nome" autocomplete="name" placeholder="Ex.: Letícia Souza" required value="${esc(bag.nome)}"></label>
    <label class="field"><span class="label">DATA DO EVENTO</span><input name="data" type="date" min="${todayISO()}" required value="${esc(bag.data)}"><span class="small muted" data-echo>${bag.data ? "Data: " + dateBR(bag.data) : "Formato: DD/MM/AAAA"}</span></label>
    <p class="error" role="alert" data-error></p>
    <button class="btn btn--solid" type="submit" ${hasOff ? "disabled" : ""}>SOLICITAR ALUGUEL VIA WHATSAPP</button>
    <button class="link center" type="button" data-clear>Limpar sacola</button>
  </form>`;

  const form = root.querySelector("form"), err = root.querySelector("[data-error]"), echo = root.querySelector("[data-echo]");
  form.nome.addEventListener("input", () => bag.setField("nome", form.nome.value));
  form.data.addEventListener("input", () => { bag.setField("data", form.data.value); echo.textContent = form.data.value ? "Data: " + dateBR(form.data.value) : "Formato: DD/MM/AAAA"; });
  root.querySelectorAll("[data-remove]").forEach((b) => b.addEventListener("click", () => bag.remove(b.dataset.remove)));
  root.querySelector("[data-clear]").addEventListener("click", () => { if (confirm("Remover todas as peças da sacola?")) bag.clear(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim(), dataISO = form.data.value;
    if (nome.split(/\s+/).filter(Boolean).length < 2) { err.textContent = "Informe seu nome completo (nome e sobrenome)."; form.nome.focus(); return; }
    if (!dataISO) { err.textContent = "Informe a data do evento."; form.data.focus(); return; }
    if (!isValidFutureISO(dataISO)) { err.textContent = "A data do evento não pode ser no passado."; form.data.focus(); return; }
    err.textContent = "";
    openWhatsapp(buildMessage({ nome, dataISO, items: rows }));
  });
}
