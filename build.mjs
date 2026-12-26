// Dựng site tĩnh. "node build.mjs" dựng bản Indonesia vào dist/ từ data/content.json (tự đồng bộ)
// và data/own.json, data/own-articles.json (game và bài tự thêm, bộ đồng bộ không ghi đè). "node build.mjs tw|th|jp" dựng nước khác vào dist-<mã>/ từ data/<mã>.json.
import { readFile, writeFile, appendFile, mkdir, rm, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import indonesia, { sites } from './config.mjs';
import locales from './locales.mjs';

const site = process.argv[2] ?? 'id';
const cfg = site === 'id' ? indonesia : sites[site];
if (!cfg) throw new Error(`Không có site "${site}". Chọn: id, ${Object.keys(sites).join(', ')}`);
const L = locales[site];
const t = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k === 'name' ? v?.name ?? cfg.name : v?.[k] ?? m));

const root = new URL('./', import.meta.url);
const read = async (f) => JSON.parse(await readFile(new URL(f, root), 'utf8'));
const { updatedAt, games: synced, articles: posts } = await read(site === 'id' ? 'data/content.json' : `data/${site}.json`);
const own = site === 'id' ? await read('data/own.json') : [];
const ownPosts = site === 'id' ? await read('data/own-articles.json') : [];
const games = [...own, ...synced.filter((g) => !own.some((o) => o.slug === g.slug))];
const gameUrl = (g) => `/game/${g.slug}/`;
// Bài không có ảnh thì dùng ảnh của game đầu tiên được dẫn link trong bài.
const articles = [...ownPosts, ...posts.filter((a) => !ownPosts.some((o) => o.slug === a.slug))]
  .map((a) => ({ ...a, image: a.image || games.find((g) => g.image && a.links?.some((l) => l.url === g.play || l.url === gameUrl(g)))?.image }))
  .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
// "## " và "### " ở đầu đoạn là tiêu đề phụ.
const para = (p) => { const [, h, x] = p.match(/^(##|###) (.+)$/) ?? []; return h ? `<h${h.length}>${e(x)}</h${h.length}>` : `<p>${e(p)}</p>`; };
const out = new URL(site === 'id' ? 'dist/' : `dist-${site}/`, root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// Mỗi trang chỉ chép ảnh chia sẻ (static/og) của chính nó.
const wanted = (f) => { const slug = f.match(/[\\/]og[\\/]([\w-]+)\.jpg$/)?.[1]; return !slug || slug === `home-${site}` || games.some((g) => slug === g.slug || slug === `${g.slug}-${site}`); };
await cp(new URL('static/', root), out, { recursive: true, filter: (f) => wanted(f) && (site === 'id' || !/[\\/]static[\\/]img$/.test(f)) });
if (L.css) await appendFile(new URL('style.css', out), `:root{--font:"Plus Jakarta Sans","${L.font}",system-ui,sans-serif}${L.css}\n`);

const e = (s = '') => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const day = (d) => (Number.isNaN(Date.parse(d)) ? '' : new Date(d).toLocaleDateString(L.date, { day: 'numeric', month: 'long', year: 'numeric', timeZone: L.zone }));
const hue = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const crumb = (...x) => `<nav class="crumb" aria-label="Breadcrumb"><a href="/">${L.home}</a>${x.map(([t, h]) => ` › ${h ? `<a href="${e(h)}">${e(t)}</a>` : `<span aria-current="page">${e(t)}</span>`}`).join('')}</nav>`;
const cats = [...new Set([...synced, ...own].map((g) => g.category))];
// Ảnh thẻ chia sẻ (1200x630): static/og/<slug>.jpg cho game (<slug>-<mã>.jpg nếu logo khác theo nước), home-<mã>.jpg cho trang không có ảnh riêng.
// Mạng xã hội hay bỏ qua ảnh webp vuông và lấy nhầm ảnh khác trong trang.
const share = (path, image) => {
  const slug = path.startsWith('/game/') && path.split('/')[2];
  const jpg = [slug && `/og/${slug}-${site}.jpg`, slug && `/og/${slug}.jpg`, !image && `/og/home-${site}.jpg`].find((p) => p && existsSync(new URL(`static${p}`, root)));
  if (jpg) return `<meta property="og:image" content="${cfg.siteUrl}${jpg}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
  return image ? `<meta property="og:image" content="${e(new URL(image, cfg.siteUrl).href)}">` : '';
};
const fresh = (g) => Date.now() - Date.parse(g.addedAt) < 14 * 864e5;

const cover = (slug, label, image, eager) =>
  `<span class="cover" style="--h:${hue(slug)}"><b aria-hidden="true">${e(label)}</b>${image ? `<img src="${e(image)}" alt="" ${eager ? '' : 'loading="lazy" '}decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
const tile = (g, o = {}) =>
  `<li data-cat="${e(g.category)}" data-name="${e(g.name.toLowerCase())}"><a class="tile" href="/game/${g.slug}/">${cover(g.slug, g.name, g.image, o.eager)}${o.badge && fresh(g) ? `<i class="new">${L.fresh}</i>` : ''}<strong>${e(g.name)}</strong><small>${e(g.category)}</small></a></li>`;
const post = (a) =>
  `<li><a class="post" href="${L.article}${a.slug}/">${cover(a.slug, a.title, a.image)}<time datetime="${e(a.date)}">${day(a.date)}</time><strong>${e(a.title)}</strong></a></li>`;

const analytics = cfg.analyticsId ? `
<script async src="https://www.googletagmanager.com/gtag/js?id=${cfg.analyticsId}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${cfg.analyticsId}');</script>` : '';
function page({ path, title, desc, nav, body, image }) {
  const link = (h, t) => `<a href="${h}"${nav === h ? ' aria-current="page"' : ''}>${t}</a>`;
  return `<!doctype html>
<html lang="${L.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${analytics}
<title>${e(title)}</title><meta name="description" content="${e(desc)}">
<link rel="canonical" href="${e(cfg.siteUrl + path)}"><meta name="theme-color" content="#15131c">
<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${e(cfg.name)}"><meta property="og:url" content="${cfg.siteUrl}${path}">${share(path, image)}
<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400..800${L.font ? `&family=${L.font.replaceAll(' ', '+')}:wght@400..800` : ''}&display=swap"><link rel="stylesheet" href="/style.css"></head>
<body><a class="skip" href="#isi">${L.skip}</a>
<header><div class="wrap bar"><a class="brand" href="/"><img src="/icon.svg" width="36" height="36" alt=""><span>${cfg.name}<small>${cfg.tagline}</small></span></a>
<form action="/" role="search"><input type="search" name="q" placeholder="${L.search}…" aria-label="${L.search}"></form>
<nav class="main" aria-label="${L.nav}">${link('/', L.home)}${link('/#game', L.games)}${link(L.article, L.articles)}${link(L.about, L.aboutNav)}</nav></div></header>
<main id="isi">${body}</main>
<footer><div class="wrap"><div class="cols"><div><h2>${cfg.name}</h2><p>${t(L.footer)}</p></div>
<div><h2>${L.games}</h2><ul>${cats.map((c) => `<li><a href="/?k=${encodeURIComponent(c)}">${e(c)}</a></li>`).join('')}</ul></div>
<div><h2>${L.info}</h2><ul><li><a href="${L.article}">${L.allArticles}</a></li><li><a href="${L.about}">${L.aboutNav}</a></li><li><a href="/sitemap.xml">${L.sitemap}</a></li></ul></div></div>
<p class="copy">${t(L.copy, { date: day(updatedAt) })}</p></div></footer>
<script src="/app.js" defer></script></body></html>`;
}
const urls = [];
async function write(p) {
  const dir = new URL('.' + p.path, out);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('index.html', dir), page(p));
  urls.push(p.path);
}

await write({
  path: '/', nav: '/', title: `${cfg.name} | ${cfg.tagline}`,
  desc: t(L.homeDesc, { n: games.length }),
  body: `<section class="hero"><div class="wrap"><div class="txt"><h1>${L.hero}</h1><p>${L.heroText}</p>${games[0] ? `<a class="btn" href="/game/${games[0].slug}/${games[0].embed ? '#main' : ''}">${e(t(L.heroPlay, games[0]))}</a>` : ''}</div><ul>${games.slice(0, 4).map((g) => tile(g, { eager: true })).join('')}</ul></div></section>
<section class="wrap" id="game"><div class="head"><h2>${L.allGames}</h2><span id="count" data-t="${L.count}" aria-live="polite">${t(L.count, { n: games.length })}</span></div>
<div class="chips" role="group" aria-label="${L.category}"><button aria-pressed="true" data-f="">${L.all}</button>${cats.map((c) => `<button aria-pressed="false" data-f="${e(c)}">${e(c)}</button>`).join('')}</div>
<ul class="grid" id="grid">${games.map((g) => tile(g, { badge: true })).join('')}</ul><p id="none" hidden>${L.none}</p></section>
<section class="wrap"><div class="head"><h2>${L.latest}</h2><a href="${L.article}">${L.allArticles}</a></div><ul class="posts">${articles.slice(0, 3).map(post).join('')}</ul></section>`,
});
await write({
  path: L.article, nav: L.article, title: `${L.listTitle} | ${cfg.name}`, desc: L.listDesc,
  body: `<section class="wrap"><div class="head"><h1>${L.latest}</h1><span>${t(L.articleCount, { n: articles.length })}</span></div><ul class="posts">${articles.map(post).join('')}</ul></section>`,
});
await write({
  path: L.about, nav: L.about, title: `${L.aboutNav} | ${cfg.name}`, desc: t(L.aboutDesc),
  body: `<section class="wrap prose"><h1>${t(L.aboutTitle)}</h1>${L.aboutText.map((p) => `<p>${t(p)}</p>`).join('')}</section>`,
});
// Chơi ngay trong trang: chỉ đặt "embed" cho game của mình hoặc game có quyền nhúng rõ ràng.
// Nút riêng sang link gốc của game, cho ai muốn chơi ở trang của game.
const visit = (g) => `<a class="btn plain alt" href="${e(g.play)}" target="_blank" rel="noopener">${t(L.visit, { host: e(new URL(g.play).host) })}</a>`;
// Game mà bài nói tới: theo link đầu tiên tới trang game trong bài, không có thì theo tên game trong tiêu đề ("Bakso Simulator 2" không phải "Bakso Simulator").
const plainText = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const gameOf = (a) => a.links?.map((l) => games.find((g) => l.url === gameUrl(g))).find(Boolean) ?? games.find((g) => new RegExp(`(^| )${plainText(g.name)}(?! \\d)( |$)`, 'u').test(plainText(a.title)));
// "camera": true trong dữ liệu là game chơi bằng webcam: chỉ khung của game đó được xin quyền camera.
const frame = (g) => `<div class="stage frame"><div class="poster"${g.image ? ` style="--p:url('${e(g.image)}')"` : ''}>${cover(g.slug, g.name, g.image, true)}<a class="btn" id="main" href="${e(g.play)}" target="_blank" rel="noopener">${L.play}</a></div><iframe id="play" hidden data-src="${e(g.embed)}" title="${e(g.name)}" allow="autoplay; fullscreen; gamepad; screen-wake-lock${g.camera ? '; camera' : ''}" allowfullscreen></iframe><div class="under"><strong>${e(g.name)}</strong><button class="btn" id="full" hidden data-x="${L.exit}">${L.full}</button></div></div>`;
for (const g of games) {
  const about = (a) => a.links?.some((l) => l.url === gameUrl(g)); // bài viết về chính game này lên trước
  const same = [...games.filter((x) => x !== g && x.category === g.category), ...games.filter((x) => x.category !== g.category)].slice(0, 8);
  await write({
    path: `/game/${g.slug}/`, nav: '/#game', title: `${g.name} | ${cfg.name}`, desc: g.excerpt || t(L.gameDesc, { name: g.name, cat: g.category.toLowerCase() }), image: g.image,
    body: `<div class="wrap layout"><div>${crumb([g.category, `/?k=${encodeURIComponent(g.category)}`], [g.name])}
${g.embed ? frame(g) : `<div class="stage"><div>${cover(g.slug, g.name, g.image, true)}${g.play ? `<a class="btn" href="${e(g.play)}" target="_blank" rel="noopener">${L.play}</a><p>${t(L.opens, { host: e(new URL(g.play).host) })}</p>` : ''}</div><strong>${e(g.name)}</strong></div>`}
<div class="info"><h1>${e(g.name)}</h1>${g.excerpt ? `<p>${e(g.excerpt)}</p>` : ''}${g.embed ? `<p>${visit(g)}</p>` : ''}${g.about ? g.about.split('\n\n').map((p) => `<p>${e(p)}</p>`).join('') : ''}${g.how ? `<h2>${L.how}</h2><ol>${g.how.map((s) => `<li>${e(s)}</li>`).join('')}</ol>` : ''}${g.developer ? `<h2>${L.maker}</h2><p>${t(L.madeBy, { dev: e(g.developer) })}</p>` : ''}</div>
<h2>${L.readAlso}</h2><ul class="posts">${[...articles.filter(about), ...articles.filter((a) => !about(a))].slice(0, 2).map(post).join('')}</ul></div>
<aside><h2>${L.similar}</h2><ul class="side">${same.map((x) => tile(x)).join('')}</ul></aside></div>`,
  });
}
// Trang tóm tắt bài viết.
for (const a of articles) {
  const g = gameOf(a);
  await write({
    path: `${L.article}${a.slug}/`, nav: L.article, title: `${a.title} | ${cfg.name}`, desc: a.excerpt, image: a.image,
    body: `<article class="wrap article">${crumb([L.articles, L.article], [a.title])}<h1>${e(a.title)}</h1><time datetime="${e(a.date)}">${day(a.date)}</time>${a.image ? cover(a.slug, a.title, a.image, true) : ''}${a.excerpt ? `<p class="lead">${e(a.excerpt)}</p>` : ''}${(a.body ?? []).map(para).join('')}${a.links?.length ? `<h2>${L.links}</h2><ul class="links">${a.links.map((l) => `<li><a href="${e(l.url)}"${l.url.startsWith('/') ? '' : ' target="_blank" rel="noopener"'}>${e(l.text)}</a></li>`).join('')}</ul>` : ''}<div class="acts">${g?.play ? `<a class="btn" href="${gameUrl(g)}${g.embed ? '#main' : ''}">${e(t(L.heroPlay, g))}</a>${visit(g)}` : ''}<a class="btn plain${g?.play ? ' alt' : ''}" href="/#game">${L.seeGames}</a></div></article>
<section class="wrap"><div class="head"><h2>${L.otherArticles}</h2><a href="${L.article}">${L.allArticles}</a></div><ul class="posts">${articles.filter((x) => x !== a).slice(0, 3).map(post).join('')}</ul></section>`,
  });
}
await writeFile(new URL('404.html', out), page({ path: '/404', title: `${L.lost} | ${cfg.name}`, desc: '', body: `<section class="wrap prose"><h1>${L.lost}</h1><p>${L.lostText} <a href="/">${L.seeGames}</a></p></section>` }));
await writeFile(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${cfg.siteUrl}${u}</loc></url>`).join('')}</urlset>\n`);
await writeFile(new URL('robots.txt', out), `User-agent: *\nAllow: /\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`);
console.log(`Đã dựng ${urls.length} trang vào ${site === 'id' ? 'dist' : `dist-${site}`}/`);
