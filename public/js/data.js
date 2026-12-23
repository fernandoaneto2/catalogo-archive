import { PRODUCTS_URL, CATEGORIES, SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import { slugify } from "./util.js";

// ÚNICO ponto de leitura dos produtos. Lê a view pública do Supabase e devolve o
// mesmo formato que o site sempre usou. Se o banco falhar, cai no JSON de reserva.
let cache = null, at = 0;

const fromJson = (j) => (Array.isArray(j) ? j : j.products).map((p) => ({
  ...p, sizes: p.sizes?.length ? p.sizes : [p.size], sizeInfo: (p.sizes?.length ? p.sizes : [p.size]).map((s) => ({ size: s, available: p.available })),
}));

const fromDb = (r) => {
  const info = (r.sizes || []).map((s) => ({ size: s.size, available: !!s.available }));
  const sizes = info.map((s) => s.size);
  return {
    id: r.code, drop: r.drop, category: r.category, name: r.name,
    tags: r.tags || [], price: r.price == null ? null : Number(r.price), description: r.description || "",
    size: sizes.join(" / "), sizes, sizeInfo: info, measurements: r.measurements || [], brand: r.brand || null,
    images: (r.images || []).map((i) => `${SUPABASE_URL}/storage/v1/object/public/products/${i.path}`),
    available: r.status === "available" && info.some((s) => s.available),
    featured: !!r.is_featured, order: r.sort_order,
  };
};

async function load() {
  try {
    const q = "select=*&order=sort_order.asc";
    const r = await fetch(`${SUPABASE_URL}/rest/v1/public_products?${q}`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } });
    if (!r.ok) throw new Error(r.status);
    const rows = await r.json();
    if (!Array.isArray(rows)) throw new Error("resposta inesperada");
    // ordem do site: primeiro a categoria (na ordem do menu), depois a ordem da peça dentro dela
    const cat = (n) => { const i = CATEGORIES.findIndex((c) => c.name === n); return i < 0 ? 999 : i; };
    return rows.filter((x) => x.images?.length).map(fromDb)
      .sort((a, b) => cat(a.category) - cat(b.category) || a.order - b.order || a.id.localeCompare(b.id));
  } catch (e) {
    console.warn("[ARCHIVE LSN] Supabase indisponível, usando JSON de reserva.", e);
    const r = await fetch(PRODUCTS_URL, { cache: "no-cache" });
    if (!r.ok) throw new Error("Não foi possível carregar o catálogo.");
    return fromJson(await r.json());
  }
}

export async function getProducts({ fresh = false } = {}) {
  if (!fresh && cache && Date.now() - at < 30000) return cache;
  cache = await load(); at = Date.now();
  return cache;
}
export const getProduct = async (id) => (await getProducts()).find((p) => p.id.toLowerCase() === String(id).toLowerCase());
export const categorySlug = (name) => slugify(name);
export const categoryBySlug = (slug) => CATEGORIES.find((c) => c.slug === slug);
