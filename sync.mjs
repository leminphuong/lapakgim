// Kiểm tra trang nguồn, ghi game và bài mới vào data/content.json.
// Lưu: tiêu đề, ngày, thể loại, mô tả ngắn, link chơi. Ảnh được chép về static/img.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import cfg from './config.mjs';

const FILE = new URL('./data/content.json', import.meta.url);
const IMG = new URL('./static/img/', import.meta.url);
const SOFT = process.argv.includes('--soft'); // khi build: nguồn lỗi thì dùng dữ liệu cũ
const FULL = process.argv.includes('--full'); // lấy lại chi tiết của mọi game và bài
const HEARTBEAT = 20 * 864e5; // GitHub tắt lịch chạy nếu repo im lặng 60 ngày
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s = '') => s.replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
});
const text = (h = '') => decode(h.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag = '', n) =>
  decode(tag.match(new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'))?.slice(1).find((x) => x != null) ?? '');
const tags = (h, n) => h.match(new RegExp(`<${n}\\b[^>]*>`, 'gi')) ?? [];
const meta = (h, k) => {
  const t = tags(h, 'meta').find((m) => attr(m, 'property') === k || attr(m, 'name') === k);
  return t ? attr(t, 'content') : '';
};
const abs = (u) => {
  if (!u) return '';
  try { const x = new URL(u, cfg.source); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; }
};
const fromSource = (u) => new URL(u).host === new URL(cfg.source).host;
let site = ''; // tên trang nguồn, để không lọt vào nội dung
const clean = (s) => (site ? s.split(/(?<=[.!?])\s+/).filter((x) => !x.toLowerCase().includes(site.toLowerCase())).join(' ') : s);
const clip = (s, n = 200) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…');

async function load(path, read) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(new URL(path, cfg.source), {
        headers: { 'user-agent': `${cfg.name}Bot/1.0 (+${cfg.siteUrl}/tentang/)` },
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await sleep(300);
      return await read(r);
    } catch (e) {
      if (i === 2) throw new Error(`${path}: ${e.message}`);
      await sleep(1500 * (i + 1));
    }
  }
}

const get = (path) => load(path, (r) => r.text());

// Chép ảnh về static/img, trả về đường dẫn trên site. Ảnh đã có thì không tải lại.
async function localImage(u) {
  if (!u) return '';
  const path = fromSource(u) && new URL(u).pathname.match(/^\/images\/((?:[\w-]+\/)*[\w-]+\.(?:webp|jpe?g|png|avif))$/i)?.[1];
  if (!path) throw new Error(`Ảnh không hợp lệ: ${u}`);
  const file = new URL(path, IMG);
  if (!existsSync(file)) {
    const data = await load(u, async (r) => {
      const b = Buffer.from(await r.arrayBuffer());
      if (!/^image\//.test(r.headers.get('content-type') ?? '') || !b.length || b.length > 5e6) throw new Error('không phải ảnh dùng được');
      return b;
    });
    await mkdir(new URL('./', file), { recursive: true });
    await writeFile(file, data);
  }
  return `/img/${path}`;
}

async function gameDetail(slug) {
  const h = await get(`/game/${slug}/`);
  const main = h.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? h;
  const links = tags(main, 'a');
  const outside = links.map((a) => abs(attr(a, 'href'))).filter((u) => u && !fromSource(u));
  const embed = main.match(/\sdata-embed="([^"]*)"/i)?.[1];
  const btn = links.find((a) => /\bbtn-main\b/.test(attr(a, 'class')));
  let play = abs(decode(embed || '')) || (btn ? abs(attr(btn, 'href')) : '');
  // link nhúng của itch.io không phải trang chơi thật
  if (!play || fromSource(play) || /itch\.io\/embed/.test(play)) play = outside.find((u) => !/itch\.io\/embed/.test(u)) || '';
  const developer = text(main).match(/dibuat oleh (.{2,60}?) dan ditampilkan/)?.[1] ?? '';
  const intro = main.match(/<\/h1>\s*<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1];
  return { play, developer, excerpt: clip(clean(meta(h, 'description') || text(intro))) };
}

async function articleDetail(slug) {
  const h = await get(`/artikel/${slug}/`);
  const full = meta(h, 'og:title') || text(h.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const title = site && full.endsWith(`| ${site}`) ? full.slice(0, -site.length - 2).trim() : full;
  if (!title) throw new Error(`${slug}: không thấy tiêu đề`);
  return {
    title,
    date: meta(h, 'article:published_time') || attr(tags(h, 'time')[0], 'datetime'),
    image: abs(meta(h, 'og:image')),
    excerpt: clip(clean(meta(h, 'description'))),
  };
}

// Nguồn đổi cấu trúc hoặc lỗi một phần: giữ dữ liệu cũ, đừng xoá hàng loạt.
const guard = (what, found, old) => {
  if (!found || found < old / 2) throw new Error(`${what}: chỉ thấy ${found}, trước đó có ${old}. Giữ dữ liệu cũ.`);
};

async function sync() {
  const old = JSON.parse(await readFile(FILE, 'utf8'));
  const now = new Date().toISOString();
  const news = [];
  const failed = [];

  const home = await get('/');
  site = meta(home, 'og:site_name');
  const tiles = [];
  for (const [, open, body] of home.matchAll(/(<li\b[^>]*\bdata-cat=[^>]*>)([\s\S]*?)<\/li>/gi)) {
    const slug = attr(tags(body, 'a')[0], 'href').match(/\/game\/([\w-]+)\/?$/)?.[1];
    const name = text(body.match(/class="game-name"[^>]*>([\s\S]*?)<\/span>/i)?.[1]);
    if (slug && name && !cfg.hidden.includes(slug) && !tiles.some((t) => t.slug === slug))
      tiles.push({ slug, name, category: attr(open, 'data-cat'), image: abs(attr(tags(body, 'img')[0], 'src')) });
  }
  guard('Game', tiles.length, old.games.length);

  const map = new Map();
  for (const [, u] of (await get('/sitemap.xml')).matchAll(/<url>([\s\S]*?)<\/url>/gi)) {
    const slug = u.match(/<loc>[^<]*\/artikel\/([\w-]+)\/?\s*<\/loc>/i)?.[1];
    if (slug) map.set(slug, u.match(/<lastmod>([^<]*)/i)?.[1] ?? '');
  }
  // Bài vừa đăng có thể lên trang danh sách trước sitemap
  for (const a of tags(await get('/artikel/'), 'a')) {
    const slug = attr(a, 'href').match(/\/artikel\/([a-z][\w-]*)\/?$/)?.[1];
    if (slug && slug !== 'page' && !map.has(slug)) map.set(slug, '');
  }
  guard('Bài viết', map.size, old.articles.length);

  // Ảnh lỗi: giữ ảnh cũ đã chép, lần sau thử lại.
  const picture = async (u, prev) => {
    try { return await localImage(u); }
    catch (e) { failed.push(e.message); return prev?.image?.startsWith('/img/') ? prev.image : ''; }
  };

  const games = [];
  for (const t of tiles) {
    const prev = old.games.find((g) => g.slug === t.slug);
    let item = { ...prev, ...t, addedAt: prev?.addedAt ?? now, image: await picture(t.image, prev) };
    if (FULL || !prev?.excerpt) {
      try { item = { ...item, ...(await gameDetail(t.slug)) }; }
      catch (e) { failed.push(e.message); }
    }
    if (!prev) news.push(`game: ${t.name}`);
    games.push(item);
  }

  const articles = [];
  for (const [slug, lastmod] of map) {
    const prev = old.articles.find((a) => a.slug === slug);
    if (!FULL && prev?.excerpt && (!lastmod || prev.lastmod === lastmod)) { articles.push(prev); continue; }
    try {
      const a = await articleDetail(slug);
      articles.push({ slug, ...a, image: await picture(a.image, prev), lastmod });
      if (!prev) news.push(`bài: ${slug}`);
    } catch (e) {
      failed.push(e.message);
      if (prev) articles.push(prev); // bài mới bị lỗi sẽ được thử lại lần sau
    }
  }
  articles.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.slug.localeCompare(b.slug));

  failed.forEach((f) => console.warn('Bỏ qua:', f));
  const changed = JSON.stringify([games, articles]) !== JSON.stringify([old.games, old.articles]);
  if (!changed && Date.now() - Date.parse(old.updatedAt) < HEARTBEAT) return console.log('Không có gì mới.');
  await writeFile(FILE, JSON.stringify({ updatedAt: now, games, articles }, null, 1) + '\n');
  console.log(`Đã cập nhật: ${games.length} game, ${articles.length} bài.`, news.length ? `Mới: ${news.join('; ')}` : '');
}

try { await sync(); } catch (e) {
  console.error('Đồng bộ lỗi:', e.message);
  if (!SOFT) process.exit(1);
}
