/* SEO — faz o Google encontrar e entender a loja.
   - /robots.txt e /sitemap.xml gerados na hora (o sitemap lista os anúncios ativos)
   - index.html e produto.html recebem título, descrição, link canônico,
     Open Graph (prévia no WhatsApp/Instagram) e dados estruturados (JSON-LD)
   O domínio vem de SITE_URL; sem ela, do próprio acesso (Host). */
const router = require('express').Router();
const fs     = require('fs');
const path   = require('path');
const { read } = require('../middleware/db');

const PUBLIC = path.join(__dirname, '..', 'public');
const NOME   = 'Josiane Vargas Delfino';
const DESCRICAO_LOJA = 'Protocolos e cursos baseados em evidências da psicopedagoga Josiane Vargas Delfino para profissionais que atendem crianças com TDAH, autismo e desafios no desenvolvimento.';

const cacheHtml = {};
function html(arquivo) {
  if (!cacheHtml[arquivo]) cacheHtml[arquivo] = fs.readFileSync(path.join(PUBLIC, arquivo), 'utf8');
  return cacheHtml[arquivo];
}

function origem(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0];
  return `${proto}://${req.get('host')}`;
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function textoPuro(htmlStr, max) {
  const t = String(htmlStr || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : t;
}

function absoluta(base, url) {
  if (!url) return '';
  return /^https?:\/\//.test(url) ? url : base + (url.startsWith('/') ? '' : '/') + encodeURI(url);
}

function precoFinal(a) {
  const preco = parseFloat(a.preco) || 0;
  const desc  = parseInt(a.desconto) || 0;
  return (desc > 0 ? preco * (1 - desc / 100) : preco).toFixed(2);
}

/* JSON dentro de <script>: impede que "</script>" no texto feche a tag */
function jsonLd(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
}

/* Troca <title> e meta description e injeta o resto antes de </head> */
function montar(base, { titulo, descricao, extra }) {
  let out = base.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(titulo)}</title>`);
  out = out.replace(/\s*<meta name="description"[^>]*>/, '');
  const tags = `<meta name="description" content="${esc(descricao)}">\n${extra}\n`;
  return out.replace('</head>', tags + '</head>');
}

function tagsSociais({ titulo, descricao, url, imagem, tipo }) {
  return [
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="${tipo}">`,
    `<meta property="og:site_name" content="${esc(NOME)}">`,
    `<meta property="og:locale" content="pt_BR">`,
    `<meta property="og:title" content="${esc(titulo)}">`,
    `<meta property="og:description" content="${esc(descricao)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    imagem ? `<meta property="og:image" content="${esc(imagem)}">` : '',
    `<meta name="twitter:card" content="${imagem ? 'summary_large_image' : 'summary'}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large">`
  ].filter(Boolean).join('\n');
}

/* ── robots.txt ─────────────────────────────────────────────── */
router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send([
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /admin',
    'Disallow: /checkout.html',
    'Disallow: /pagamento-',
    '',
    `Sitemap: ${origem(req)}/sitemap.xml`,
    ''
  ].join('\n'));
});

/* ── sitemap.xml ────────────────────────────────────────────── */
router.get('/sitemap.xml', async (req, res) => {
  const base = origem(req);
  const anuncios = (await read('anuncios.json')).filter(a => a.status === 'ativo');
  const urls = [`  <url><loc>${base}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`]
    .concat(anuncios.map(a => {
      const mod = a.atualizadoEm || a.criadoEm;
      return `  <url><loc>${base}/produto.html?anuncio=${esc(a.id)}</loc>` +
        (mod ? `<lastmod>${new Date(mod).toISOString().slice(0, 10)}</lastmod>` : '') +
        `<changefreq>monthly</changefreq><priority>0.8</priority></url>`;
    }));
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
  );
});

/* ── Página inicial ─────────────────────────────────────────── */
router.get(['/', '/index.html'], (req, res) => {
  const base   = origem(req);
  const titulo = `${NOME} — Protocolos e Cursos para Atendimento Infantil`;
  const imagem = `${base}/assets/img/hero-proade.jpg`;
  const extra  = tagsSociais({ titulo, descricao: DESCRICAO_LOJA, url: `${base}/`, imagem, tipo: 'website' }) + '\n' +
    jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Person',
          '@id': `${base}/#josiane`,
          name: NOME,
          jobTitle: 'Psicopedagoga',
          url: `${base}/`,
          image: imagem,
          email: 'contato@josianevargasdelfino.com.br',
          sameAs: ['https://instagram.com/josianevargasdelfino']
        },
        {
          '@type': 'WebSite',
          '@id': `${base}/#site`,
          name: NOME,
          url: `${base}/`,
          inLanguage: 'pt-BR',
          publisher: { '@id': `${base}/#josiane` }
        }
      ]
    });
  res.type('html').send(montar(html('index.html'), { titulo, descricao: DESCRICAO_LOJA, extra }));
});

/* ── Página de produto (?anuncio=ID) ────────────────────────── */
router.get('/produto.html', async (req, res, next) => {
  const id = req.query.anuncio;
  if (!id) return next();
  const base = origem(req);
  const a = (await read('anuncios.json')).find(x => String(x.id) === String(id));

  if (!a || a.status !== 'ativo') {
    return res.status(404).type('html').send(montar(html('produto.html'), {
      titulo: `Produto não encontrado — ${NOME}`,
      descricao: DESCRICAO_LOJA,
      extra: '<meta name="robots" content="noindex">'
    }));
  }

  const titulo    = `${a.titulo} — ${NOME}`;
  const descricao = textoPuro(a.descricao, 160) || DESCRICAO_LOJA;
  const url       = `${base}/produto.html?anuncio=${encodeURIComponent(a.id)}`;
  const fotos     = (a.fotos || []).map(f => absoluta(base, f)).filter(Boolean);
  const estoque   = parseInt(a.estoque);

  const extra = tagsSociais({ titulo, descricao, url, imagem: fotos[0], tipo: 'product' }) + '\n' +
    jsonLd({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: a.titulo,
      description: textoPuro(a.descricao, 5000) || DESCRICAO_LOJA,
      image: fotos,
      sku: String(a.id),
      category: a.categoria || undefined,
      brand: { '@type': 'Brand', name: a.marca || NOME },
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'BRL',
        price: precoFinal(a),
        availability: isNaN(estoque) || estoque > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        seller: { '@type': 'Person', name: NOME }
      }
    });

  res.type('html').send(montar(html('produto.html'), { titulo, descricao, extra }));
});

module.exports = router;
