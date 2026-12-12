// ============================================================
//  CONFIGURAÇÃO DA LOJA — edite aqui
// ============================================================
export const STORE_NAME = "ARCHIVE LSN";

// Número do WhatsApp da loja: código do país + DDD + número, só dígitos.
// Ex.: "5511999998888". Se o número ficar inválido, o WhatsApp abre
// sem destinatário (útil para testar a mensagem).
export const WHATSAPP_NUMBER = "5583999735746";

// Perfil oficial da loja.
export const INSTAGRAM_URL = "https://www.instagram.com/archive.lsn";
export const INSTAGRAM_HANDLE = "@archive.lsn";

// Endereço oficial do site (usado em canonical, sitemap e dados estruturados).
export const SITE_URL = "https://archivelsn.com.br";

// De onde o site lê as peças: Supabase (projeto archive-lsn). A chave abaixo é a
// chave PÚBLICA (anon): ela só enxerga o que as regras de acesso (RLS) liberam.
// Se o Supabase não responder, o site usa o JSON de reserva abaixo.
export const SUPABASE_URL = "https://eyrtwxctgpxeljxzdatn.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_aInJnBCuyGe9FtVbpvNzpw_PlPMChoL";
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
