// ============================================================
//  CONFIGURAÇÃO DA LOJA — edite aqui
// ============================================================
export const STORE_NAME = "ARCHIVE LSN";

// Número do WhatsApp da loja: código do país + DDD + número, só dígitos.
// Ex.: "5511999998888". Enquanto estiver "55XXXXXXXXXXX", o WhatsApp abre
// sem destinatário (útil para testar a mensagem).
export const WHATSAPP_NUMBER = "55XXXXXXXXXXX";

// Troque pelo perfil real da loja.
export const INSTAGRAM_URL = "https://www.instagram.com/archivelsn";
export const INSTAGRAM_HANDLE = "@archivelsn";

// De onde o site lê as peças. Hoje é um JSON; depois pode virar um banco
// (Supabase/Firebase) trocando apenas getProducts() em js/data.js.
export const PRODUCTS_URL = "/data/products.json";

export const CATEGORIES = [
  { slug: "kimonos", name: "Kimonos" },
  { slug: "conjuntos", name: "Conjuntos" },
  { slug: "vestidos", name: "Vestidos" },
  { slug: "calcas", name: "Calças" },
  { slug: "tops", name: "Tops" },
  { slug: "bolsas", name: "Bolsas" },
  { slug: "headpieces", name: "Headpieces" },
];
export const SIZES = ["P", "M", "G", "Único"];
