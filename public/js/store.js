// Sacola salva no localStorage. Cada peça é única: quantidade sempre 1.
const KEY = "archivelsn:bag:v1";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let state = { items: [], nome: "", data: "", ...load() };
const subs = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} subs.forEach((f) => f(state)); };

export const bag = {
  get items() { return state.items; },
  get count() { return state.items.length; },
  get nome() { return state.nome; },
  get data() { return state.data; },
  has: (id) => state.items.some((i) => i.id === id),
  add(id, size = null) {
    if (this.has(id)) return "duplicate";
    state.items.push({ id, size }); save(); return "added";
  },
  remove(id) { state.items = state.items.filter((i) => i.id !== id); save(); },
  clear() { state.items = []; save(); },
  setField(k, v) { state[k] = v; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} },
  subscribe(f) { subs.add(f); return () => subs.delete(f); },
};
