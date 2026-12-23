// Dựng site tĩnh vào dist/ từ data/content.json.
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import cfg from './config.mjs';

const root = new URL('./', import.meta.url);
const { updatedAt, games, articles } = JSON.parse(await readFile(new URL('data/content.json', root), 'utf8'));
const out = new URL('dist/', root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(new URL('static/', root), out, { recursive: true });

const e = (s = '') => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (d) => (Number.isNaN(Date.parse(d)) ? '' : new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }));
const hue = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const src = (p) => `${cfg.source}${p}`;
const crumb = (...x) => `<nav class="crumb" aria-label="Breadcrumb"><a href="/">Beranda</a>${x.map(([t, h]) => ` › ${h ? `<a href="${e(h)}">${e(t)}</a>` : `<span aria-current="page">${e(t)}</span>`}`).join('')}</nav>`;
const cats = [...new Set(games.map((g) => g.category))];
const fresh = (g) => Date.now() - Date.parse(g.addedAt) < 14 * 864e5;

const cover = (slug, label, image, eager) =>
  `<span class="cover" style="--h:${hue(slug)}"><b aria-hidden="true">${e(label)}</b>${image ? `<img src="${e(image)}" alt="" ${eager ? '' : 'loading="lazy" '}decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
const tile = (g, o = {}) =>
  `<li data-cat="${e(g.category)}" data-name="${e(g.name.toLowerCase())}"><a class="tile" href="/game/${g.slug}/">${cover(g.slug, g.name, g.image, o.eager)}${o.badge && fresh(g) ? '<i class="new">Baru</i>' : ''}<strong>${e(g.name)}</strong><small>${e(g.category)}</small></a></li>`;
const post = (a) =>
  `<li><a class="post" href="/artikel/${a.slug}/">${cover(a.slug, a.title, a.image)}<time datetime="${e(a.date)}">${day(a.date)}</time><strong>${e(a.title)}</strong></a></li>`;

const analytics = cfg.analyticsId ? `
<script async src="https://www.googletagmanager.com/gtag/js?id=${cfg.analyticsId}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${cfg.analyticsId}');</script>` : '';
function page({ path, title, desc, nav, body, canonical, image }) {
  const link = (h, t) => `<a href="${h}"${nav === h ? ' aria-current="page"' : ''}>${t}</a>`;
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${analytics}
<title>${e(title)}</title><meta name="description" content="${e(desc)}">
<link rel="canonical" href="${e(canonical || cfg.siteUrl + path)}"><meta name="theme-color" content="#15131c">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:type" content="website">${image ? `<meta property="og:image" content="${e(image)}">` : ''}
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400..800&display=swap"><link rel="stylesheet" href="/style.css"></head>
<body><a class="skip" href="#isi">Lompat ke konten</a>
<header><div class="wrap bar"><a class="brand" href="/"><img src="/icon.svg" width="36" height="36" alt=""><span>${cfg.name}<small>${cfg.tagline}</small></span></a>
<form action="/" role="search"><input type="search" name="q" placeholder="Cari game…" aria-label="Cari game"></form>
<nav class="main" aria-label="Utama">${link('/', 'Beranda')}${link('/#game', 'Game')}${link('/artikel/', 'Artikel')}${link('/tentang/', 'Tentang')}</nav></div></header>
<main id="isi">${body}</main>
<footer><div class="wrap"><div class="cols"><div><h2>${cfg.name}</h2><p>${cfg.name} merangkum game dan artikel dari <a href="${cfg.source}" rel="noopener">${cfg.sourceName}</a>. Hak atas artikel, gambar, dan game milik pemiliknya.</p></div>
<div><h2>Game</h2><ul>${cats.map((c) => `<li><a href="/?k=${encodeURIComponent(c)}">${e(c)}</a></li>`).join('')}</ul></div>
<div><h2>Info</h2><ul><li><a href="/artikel/">Semua artikel</a></li><li><a href="/tentang/">Tentang</a></li><li><a href="/sitemap.xml">Sitemap</a></li></ul></div></div>
<p class="copy">Diperbarui ${day(updatedAt)}. Semua merek dagang dan nama game adalah milik pemiliknya masing-masing.</p></div></footer>
<script src="/app.js" defer></script></body></html>`;
}
const urls = [];
async function write(p) {
  const dir = new URL('.' + p.path, out);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('index.html', dir), page(p));
  if (!p.canonical) urls.push(p.path);
}

await write({
  path: '/', nav: '/', title: `${cfg.name} | ${cfg.tagline}`,
  desc: `${games.length} game browser dan simulator Indonesia, plus berita game terbaru.`,
  body: `<section class="hero"><div class="wrap"><div class="txt"><h1>Mau main apa hari ini?</h1><p>Game browser dan simulator buatan Indonesia, langsung dari situs pembuatnya. Ada artikel terbarunya juga.</p>${games[0] ? `<a class="btn" href="/game/${games[0].slug}/">Main ${e(games[0].name)}</a>` : ''}</div><ul>${games.slice(0, 4).map((g) => tile(g, { eager: true })).join('')}</ul></div></section>
<section class="wrap" id="game"><div class="head"><h2>Semua game</h2><span id="count" aria-live="polite">${games.length} game</span></div>
<div class="chips" role="group" aria-label="Kategori"><button aria-pressed="true" data-f="">Semua</button>${cats.map((c) => `<button aria-pressed="false" data-f="${e(c)}">${e(c)}</button>`).join('')}</div>
<ul class="grid" id="grid">${games.map((g) => tile(g, { badge: true })).join('')}</ul><p id="none" hidden>Tidak ada game yang cocok. Coba kata lain atau pilih Semua.</p></section>
<section class="wrap"><div class="head"><h2>Artikel terbaru</h2><a href="/artikel/">Semua artikel</a></div><ul class="posts">${articles.slice(0, 3).map(post).join('')}</ul></section>`,
});
await write({
  path: '/artikel/', nav: '/artikel/', title: `Artikel game terbaru | ${cfg.name}`, desc: 'Review dan berita game terbaru untuk pemain Indonesia.',
  body: `<section class="wrap"><div class="head"><h1>Artikel terbaru</h1><span>${articles.length} artikel</span></div><ul class="posts">${articles.map(post).join('')}</ul></section>`,
});
await write({
  path: '/tentang/', nav: '/tentang/', title: `Tentang | ${cfg.name}`, desc: `Tentang ${cfg.name} dan sumber datanya.`,
  body: `<section class="wrap prose"><h1>Tentang ${cfg.name}</h1><p>${cfg.name} mengumpulkan game dan artikel baru dari <a href="${cfg.source}" rel="noopener">${cfg.sourceName}</a>. Pengecekan berjalan otomatis setiap jam.</p><p>Kami hanya menampilkan judul, cuplikan singkat, dan gambar pratinjau. Artikel lengkap dibaca di sumbernya, dan game dibuka di situs pembuatnya.</p><p>${cfg.name} tidak berafiliasi dengan ${cfg.sourceName} maupun para pembuat game.</p></section>`,
});
for (const g of games) {
  const same = [...games.filter((x) => x !== g && x.category === g.category), ...games.filter((x) => x.category !== g.category)].slice(0, 8);
  await write({
    path: `/game/${g.slug}/`, nav: '/#game', title: `${g.name} | ${cfg.name}`, desc: g.excerpt || `${g.name}, game ${g.category.toLowerCase()} Indonesia.`, image: g.image,
    body: `<div class="wrap layout"><div>${crumb([g.category, `/?k=${encodeURIComponent(g.category)}`], [g.name])}
<div class="stage"><div>${cover(g.slug, g.name, g.image, true)}${g.play ? `<a class="btn" href="${e(g.play)}" target="_blank" rel="noopener">Main sekarang</a><p>Dibuka di ${e(new URL(g.play).host)}</p>` : ''}</div><strong>${e(g.name)}</strong></div>
<div class="info"><h1>${e(g.name)}</h1>${g.excerpt ? `<p>${e(g.excerpt)}</p>` : ''}${g.developer ? `<h2>Pembuat game</h2><p>Dibuat oleh ${e(g.developer)}.</p>` : ''}<a class="btn alt plain" href="${e(src(`/game/${g.slug}/`))}" target="_blank" rel="noopener">Cara main di ${cfg.sourceName} ↗</a></div>
<h2>Baca juga</h2><ul class="posts">${articles.slice(0, 2).map(post).join('')}</ul></div>
<aside><h2>Game serupa</h2><ul class="side">${same.map((x) => tile(x)).join('')}</ul></aside></div>`,
  });
}
// Trang tóm tắt: canonical trỏ về bài gốc, đọc đầy đủ ở nguồn.
for (const a of articles) {
  const url = src(`/artikel/${a.slug}/`);
  await write({
    path: `/artikel/${a.slug}/`, nav: '/artikel/', canonical: url, title: `${a.title} | ${cfg.name}`, desc: a.excerpt, image: a.image,
    body: `<article class="wrap article">${crumb(['Artikel', '/artikel/'], [a.title])}<h1>${e(a.title)}</h1><time datetime="${e(a.date)}">${day(a.date)} · ${cfg.sourceName}</time>${cover(a.slug, a.title, a.image, true)}${a.excerpt ? `<p class="lead">${e(a.excerpt)}</p>` : ''}<a class="btn plain" href="${e(url)}" target="_blank" rel="noopener">Baca lengkap di ${cfg.sourceName} ↗</a></article>
<section class="wrap"><div class="head"><h2>Artikel lainnya</h2><a href="/artikel/">Semua artikel</a></div><ul class="posts">${articles.filter((x) => x !== a).slice(0, 3).map(post).join('')}</ul></section>`,
  });
}
await writeFile(new URL('404.html', out), page({ path: '/404', title: `Halaman tidak ditemukan | ${cfg.name}`, desc: '', body: '<section class="wrap prose"><h1>Halaman tidak ditemukan</h1><p>Game ini mungkin sudah dihapus. <a href="/">Lihat semua game</a></p></section>' }));
await writeFile(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${cfg.siteUrl}${u}</loc></url>`).join('')}</urlset>\n`);
await writeFile(new URL('robots.txt', out), `User-agent: *\nAllow: /\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`);
console.log(`Đã dựng ${urls.length + articles.length} trang vào dist/`);
