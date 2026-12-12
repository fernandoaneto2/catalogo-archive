// Gera /sitemap.xml na hora, lendo as peças visíveis do Supabase (muda sozinho quando a dona edita no painel).
const SITE = "https://archivelsn.com.br";
const SB = "https://eyrtwxctgpxeljxzdatn.supabase.co";
const KEY = "sb_publishable_aInJnBCuyGe9FtVbpvNzpw_PlPMChoL"; // chave pública (só leitura da view pública)
const CATS = ["kimonos", "conjuntos", "vestidos", "calcas", "tops", "bolsas", "headpieces"];

export default async function handler(req, res) {
  let rows = [];
  try {
    const r = await fetch(`${SB}/rest/v1/public_products?select=code,category_slug&order=sort_order.asc`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
    if (r.ok) rows = await r.json();
  } catch {}
  const active = new Set(rows.map((p) => p.category_slug));
  const urls = [["/", "1.0"], ["/colecao", "0.9"], ...CATS.filter((c) => !rows.length || active.has(c)).map((c) => [`/colecao/${c}`, "0.8"]), ["/como-funciona", "0.5"], ...rows.map((p) => [`/produto/${p.code}`, "0.7"])];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, p]) => `  <url><loc>${SITE}${u}</loc><priority>${p}</priority></url>`).join("\n")}\n</urlset>\n`;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
  res.status(200).send(xml);
}
