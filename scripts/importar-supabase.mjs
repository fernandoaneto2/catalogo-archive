// Importa public/data/products.json (+ fotos de public/images) para o Supabase.
// Pode rodar de novo sem duplicar (atualiza pelo código da peça).
//
// Uso (Node 18+):
//   SUPABASE_URL=... SUPABASE_ANON_KEY=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/importar-supabase.mjs
//   ou, com a chave de serviço:  SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/importar-supabase.mjs
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const { SUPABASE_URL: URL_, SUPABASE_ANON_KEY: ANON, SUPABASE_SERVICE_ROLE_KEY: SERVICE, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!URL_ || !(SERVICE || (ANON && ADMIN_EMAIL && ADMIN_PASSWORD))) {
  console.error("Defina SUPABASE_URL e (SUPABASE_SERVICE_ROLE_KEY) ou (SUPABASE_ANON_KEY + ADMIN_EMAIL + ADMIN_PASSWORD)."); process.exit(1);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

let apikey = SERVICE || ANON, bearer = SERVICE;
if (!SERVICE) {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey, "Content-Type": "application/json" }, body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }) });
  const j = await r.json(); if (!j.access_token) { console.error("Login falhou:", j.error_description || j.msg); process.exit(1); }
  bearer = j.access_token;
}
const H = (extra = {}) => ({ apikey, Authorization: `Bearer ${bearer}`, ...extra });
const rest = async (p, { method = "GET", body, prefer } = {}) => {
  const r = await fetch(`${URL_}/rest/v1/${p}`, { method, headers: H({ "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) }), body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${p}: ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json().catch(() => null);
};

const { products } = JSON.parse(await readFile(path.join(root, "data/products.json"), "utf8"));
const cats = Object.fromEntries((await rest("categories?select=id,name")).map((c) => [c.name, c.id]));
const drops = Object.fromEntries((await rest("drops?select=id,name")).map((d) => [d.name, d.id]));

const only = process.env.SOMENTE ? process.env.SOMENTE.split(",") : null; // ex.: SOMENTE=KIM002,VES001
for (const [i, p] of products.entries()) {
  if (only && !only.includes(p.id)) continue;
  if (!cats[p.category] || !drops[p.drop]) throw new Error(`${p.id}: categoria/drop desconhecido (${p.category} / ${p.drop})`);
  const [row] = await rest("products?on_conflict=code&select=id", {
    method: "POST", prefer: "resolution=merge-duplicates,return=representation",
    body: { code: p.id, name: p.name, category_id: cats[p.category], drop_id: drops[p.drop], price: p.price ?? null,
      description: p.description || "", tags: p.tags || [], measurements: p.measurements || [], brand: p.brand || null,
      status: p.available ? "available" : "unavailable", sort_order: i + 1 },
  });
  // tamanhos
  await rest(`product_sizes?product_id=eq.${row.id}`, { method: "DELETE" });
  await rest("product_sizes", { method: "POST", body: (p.sizes?.length ? p.sizes : [p.size || "Único"]).map((s) => ({ product_id: row.id, size: s, quantity: 1, is_available: true })) });
  // fotos
  await rest(`product_images?product_id=eq.${row.id}`, { method: "DELETE" });
  const imgs = [];
  for (const [n, src] of p.images.entries()) {
    const file = await readFile(path.join(root, src.split("?")[0]));
    const sp = `${p.id}/${p.id}-${n + 1}.jpg`;
    const r = await fetch(`${URL_}/storage/v1/object/products/${sp}`, { method: "POST", headers: H({ "Content-Type": "image/jpeg", "x-upsert": "true", "cache-control": "max-age=300" }), body: file });
    if (!r.ok) throw new Error(`upload ${sp}: ${r.status} ${await r.text()}`);
    imgs.push({ product_id: row.id, storage_path: sp, alt: p.name, sort_order: n });
  }
  await rest("product_images", { method: "POST", body: imgs });
  console.log(`✓ ${p.id} — ${p.name} (${imgs.length} foto${imgs.length > 1 ? "s" : ""})`);
}
console.log(`\nImportadas ${only ? only.length : products.length} peça(s).`);
