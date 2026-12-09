import { PRODUCTS_URL, CATEGORIES } from "./config.js";
import { slugify } from "./util.js";

// ÚNICO ponto de leitura dos produtos. Para migrar para Supabase/Firebase,
// troque o corpo desta função mantendo o formato retornado (lista de peças).
let cache = null, at = 0;
export async function getProducts({ fresh = false } = {}) {
  if (!fresh && cache && Date.now() - at < 30000) return cache;
  const r = await fetch(PRODUCTS_URL, { cache: "no-cache" });
  if (!r.ok) throw new Error("Não foi possível carregar o catálogo.");
  const j = await r.json();
  cache = (Array.isArray(j) ? j : j.products).map((p) => ({ ...p, sizes: p.sizes?.length ? p.sizes : [p.size] }));
  at = Date.now();
  return cache;
}
export const getProduct = async (id) => (await getProducts()).find((p) => p.id.toLowerCase() === String(id).toLowerCase());
export const categorySlug = (name) => slugify(name);
export const categoryBySlug = (slug) => CATEGORIES.find((c) => c.slug === slug);
