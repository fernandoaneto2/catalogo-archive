# ARCHIVE LSN — Catálogo de aluguel · Drop 01

Site estático (HTML + CSS + JavaScript puro, sem build), mobile-first. A sacola finaliza pelo **WhatsApp**, sem pagamento online.

```bash
npm run dev     # http://localhost:3000
```

## Estrutura
```
public/
  index.html            casca do site (cabeçalho, menu, sacola, busca, rodapé)
  logo.svg              logo (troque este arquivo pelo oficial quando tiver)
  data/products.json    TODAS as peças (preço, disponibilidade, textos, fotos)
  images/               fotos: {CÓDIGO}-{n}.jpg
  js/config.js          número do WhatsApp, Instagram, categorias
  js/data.js            getProducts(): único ponto de leitura dos dados
  js/store.js           sacola (localStorage)
  js/whatsapp.js        monta a mensagem e abre o wa.me
  js/views.js, ui.js, bagview.js, app.js   telas, componentes e rotas
  css/styles.css
vercel.json             rewrites (SPA) e cache
```

## Como...
- **Trocar fotos:** substitua o arquivo em `public/images/` mantendo o nome (ex.: `KIM001-1.jpg`) e rode `npm run fotos` (atualiza o código de versão da foto, para o navegador não mostrar a antiga). Use fotos 3:4 (ex.: 1200×1600). Para mais fotos, adicione `KIM001-2.jpg` e inclua o caminho em `images` da peça (a 2ª foto aparece ao passar o mouse).
- **Alterar preço/disponibilidade:** edite `public/data/products.json`: `"price": 300`, `"available": false` (mostra selo INDISPONÍVEL, esmaece a foto e desativa o botão).
- **Mudar o número do WhatsApp:** `public/js/config.js` → `WHATSAPP_NUMBER = "5511999998888"` (só dígitos, com 55 + DDD). Enquanto for `55XXXXXXXXXXX`, o WhatsApp abre sem destinatário. Troque também `INSTAGRAM_URL`.
- **Publicar na Vercel:** suba o repositório no GitHub, importe na Vercel (o `vercel.json` já aponta `public/` como saída; sem build). Depois troque `og:image` em `index.html` por URL absoluta.

## Pendências a confirmar com a loja
- Número do WhatsApp e @ do Instagram (placeholders).
- Códigos, nomes e descrições de **BOL001–005** e **HEA001–004** são provisórios (o PDF não os traz).
- O logo é o recorte do PDF (raster dentro do SVG); troque por vetor quando houver.

## Painel da dona (futuro)
`/admin` já existe como "Em breve". Para ligar a um banco (Supabase/Firebase), reescreva apenas `getProducts()` em `js/data.js` devolvendo o mesmo formato; o campo `available` já comanda selo, botão e filtro "somente disponíveis".

## Banco de dados (painel admin · fase 2)
Projeto Supabase **archive-lsn** (região São Paulo). A estrutura está em `supabase/migrations/` (tabelas, RLS, view pública `public_products`, bucket `products`). Para recriar em outro projeto, rode os arquivos em ordem no SQL Editor do Supabase. As chaves ficam em `.env.local` / variáveis da Vercel (modelo em `.env.example`).

### Importar as peças para o banco
`scripts/importar-supabase.mjs` copia `public/data/products.json` e as fotos de `public/images/` para o Supabase (pode rodar de novo; atualiza pelo código da peça):
```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/importar-supabase.mjs
```
(ou, com `SUPABASE_SERVICE_ROLE_KEY` no lugar do login).
