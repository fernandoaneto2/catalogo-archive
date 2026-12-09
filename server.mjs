// Servidor local simples (SPA): npm run dev  ->  http://localhost:3000
import http from "node:http"; import { readFile } from "node:fs/promises"; import { extname, join, normalize } from "node:path"; import { fileURLToPath } from "node:url";
const root = join(fileURLToPath(new URL(".", import.meta.url)), "public");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
http.createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = normalize(join(root, path)); if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(file); res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" }).end(b); }
  catch { if (extname(path)) { res.writeHead(404).end("Not found"); return; } res.writeHead(200, { "content-type": types[".html"] }).end(await readFile(join(root, path.startsWith("/admin") ? "admin/index.html" : "index.html"))); }
}).listen(process.env.PORT || 3000, () => console.log("ARCHIVE LSN em http://localhost:" + (process.env.PORT || 3000)));
