// Acrescenta ?v=<hash do arquivo> aos caminhos de imagem em public/data/products.json.
// Rode depois de trocar qualquer foto:  npm run fotos
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const file = new URL("../public/data/products.json", import.meta.url);
const json = JSON.parse(readFileSync(file, "utf8"));
for (const p of json.products) {
  p.images = p.images.map((src) => {
    const path = src.split("?")[0];
    const hash = createHash("md5").update(readFileSync(new URL("../public" + path, import.meta.url))).digest("hex").slice(0, 8);
    return `${path}?v=${hash}`;
  });
}
writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
console.log("Fotos carimbadas:", json.products.reduce((n, p) => n + p.images.length, 0));
