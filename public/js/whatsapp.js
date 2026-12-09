import { WHATSAPP_NUMBER } from "./config.js";
import { dateBR } from "./util.js";

// items: [{ product, size }] na ordem em que entraram na sacola.
export function buildMessage({ nome, dataISO, items }) {
  const drops = [...new Set(items.map((i) => i.product.drop))].join(" e ");
  const lines = items.map(({ product, size }) => {
    const tam = product.sizes.length > 1 && size ? ` (Tam. ${size})` : "";
    return `• ${product.id} — ${product.name}${tam} — sob consulta`;
  });
  return [
    `Olá, Archive LSN! Sou ${nome.trim()} e gostaria de alugar estas peças do ${drops}:`,
    "",
    ...lines,
    "",
    `Data do evento: ${dateBR(dataISO)}`,
    "",
    "Poderiam confirmar a disponibilidade?",
  ].join("\n");
}
export function whatsappUrl(message) {
  const configured = /^\d{10,15}$/.test(WHATSAPP_NUMBER);
  if (!configured) console.warn("[ARCHIVE LSN] Configure WHATSAPP_NUMBER em js/config.js.");
  return `https://wa.me/${configured ? WHATSAPP_NUMBER : ""}?text=${encodeURIComponent(message)}`;
}
export const openWhatsapp = (message) => window.open(whatsappUrl(message), "_blank", "noopener");
