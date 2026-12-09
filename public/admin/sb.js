// Cliente mínimo do Supabase (sem dependências): login, REST, RPC e Storage.
// Usa só a chave PÚBLICA; quem pode escrever é decidido pelas regras do banco (RLS) + login da admin.
import { SUPABASE_URL as URL_, SUPABASE_ANON_KEY as ANON } from "/js/config.js";

const KEY = "archivelsn:admin:session";
let session = (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } })();
const save = (s) => { session = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch {} };
const fromTok = (j) => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600) - 30, email: j.user?.email });

export class SbError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

async function token() {
  if (!session) throw new SbError("Sessão expirada.", 401);
  if (session.expires_at > Date.now() / 1000) return session.access_token;
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
  if (!r.ok) { save(null); throw new SbError("Sessão expirada. Entre novamente.", 401); }
  save({ ...fromTok(await r.json()), email: session.email }); return session.access_token;
}
const hdr = async (extra = {}) => ({ apikey: ANON, Authorization: `Bearer ${await token()}`, ...extra });
const fail = async (r) => { let m = ""; try { const j = await r.json(); m = j.message || j.msg || j.error_description || j.error || ""; } catch {} throw new SbError(m || `Erro ${r.status}`, r.status); };

export const auth = {
  get email() { return session?.email; },
  get logged() { return !!session; },
  async login(email, password) {
    const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    if (!r.ok) throw new SbError("E-mail ou senha incorretos.", r.status);
    save(fromTok(await r.json()));
  },
  logout() { save(null); },
  async changePassword(password) {
    const r = await fetch(`${URL_}/auth/v1/user`, { method: "PUT", headers: await hdr({ "Content-Type": "application/json" }), body: JSON.stringify({ password }) });
    if (!r.ok) await fail(r);
  },
};

export async function rest(path, { method = "GET", body, prefer } = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: await hdr({ "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) }), body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) await fail(r);
  return r.status === 204 ? null : r.json().catch(() => null);
}
export const rpc = (fn, args) => rest(`rpc/${fn}`, { method: "POST", body: args });

export const publicUrl = (path) => `${URL_}/storage/v1/object/public/products/${path}`;
export async function upload(path, blob) {
  const r = await fetch(`${URL_}/storage/v1/object/products/${path}`, { method: "POST", headers: await hdr({ "Content-Type": blob.type || "image/webp", "cache-control": "max-age=31536000" }), body: blob });
  if (!r.ok) await fail(r);
}
export async function removeFiles(paths) {
  if (!paths.length) return;
  const r = await fetch(`${URL_}/storage/v1/object/products`, { method: "DELETE", headers: await hdr({ "Content-Type": "application/json" }), body: JSON.stringify({ prefixes: paths }) });
  if (!r.ok) await fail(r);
}
export async function isAdmin() {
  try { const rows = await rest("admin_users?select=role"); return rows?.length > 0; } catch (e) { if (e.status === 401) throw e; return false; }
}
