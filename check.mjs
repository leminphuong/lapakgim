// Kiểm tra trước khi đăng: "node check.mjs id|jp|tw|th" sau khi đã chạy build.mjs. Có lỗi thì thoát mã 1.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import indonesia, { sites } from './config.mjs';
import locales from './locales.mjs';

const site = process.argv[2] ?? 'id';
const cfg = site === 'id' ? indonesia : sites[site];
const files = site === 'id' ? ['data/content.json', 'data/own.json', 'data/own-articles.json'] : [`data/${site}.json`];
const bad = [];
const pack = (texts) => {
  const [main, own = [], ownPosts = []] = texts.map((t) => JSON.parse(t));
  return { games: [...own, ...main.games], articles: [...ownPosts, ...main.articles], cats: main.games.map((g) => g.category), mine: site === 'id' ? { games: own, articles: ownPosts } : main };
};
const now = pack(files.map((f) => readFileSync(f, 'utf8')));
const old = pack(files.map((f) => { try { return execFileSync('git', ['show', `origin/main:${f}`], { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return '[]'; } }));

const twice = (list, what) => list.filter((x, i) => x && list.indexOf(x) !== i).forEach((x) => bad.push(`trùng ${what}: ${x}`));
const norm = (u) => (u ? u.replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '').toLowerCase() : '');
twice(now.mine.games.map((g) => g.slug), 'slug game');
twice(now.mine.articles.map((a) => a.slug), 'slug bài');
twice(now.mine.articles.map((a) => a.title), 'tiêu đề bài');
twice(now.mine.games.filter((g) => !/play\.google|\?g=/.test(g.play)).map((g) => norm(g.play)), 'link chơi');
for (const k of ['games', 'articles']) for (const x of old.mine[k]) if (!now[k].some((y) => y.slug === x.slug)) bad.push(`mất ${k}: ${x.slug}`);
for (const g of now.mine.games) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.slug)) bad.push(`slug sai: ${g.slug}`);
  if (!g.name || !g.excerpt || !/^https:\/\//.test(g.play)) bad.push(`thiếu tên, mô tả hoặc link https: ${g.slug}`);
  if (!old.cats.includes(g.category)) bad.push(`chuyên mục lạ "${g.category}": ${g.slug}`);
}
for (const a of now.mine.articles) if (!a.title || !a.excerpt || !a.body?.length || Number.isNaN(Date.parse(a.date))) bad.push(`bài thiếu trường: ${a.slug}`);

const root = site === 'id' ? 'dist' : `dist-${site}`;
let pages = 0;
for (const f of readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.html'))) {
  pages++;
  const h = readFileSync(`${root}/${f}`, 'utf8');
  if (/\$\{|>undefined<|\bNaN\b|Invalid Date|\{(name|date|host|dev|cat)\}/.test(h)) bad.push(`mã thô: ${f}`);
  if (!h.includes(`<html lang="${locales[site].lang}"`) || !h.includes(`rel="canonical" href="${cfg.siteUrl}/`)) bad.push(`sai ngôn ngữ hoặc canonical: ${f}`);
  for (const [, u] of h.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const p = root + decodeURIComponent(u.split(/[?#]/)[0]);
    if (!existsSync(p) || (statSync(p).isDirectory() && !existsSync(`${p}/index.html`))) bad.push(`link hỏng: ${f} -> ${u}`);
  }
}
console.log(`${site}: ${pages} trang, ${now.games.length} game, ${now.articles.length} bài, ${bad.length ? `${bad.length} lỗi` : 'đạt'}`);
if (bad.length) { console.error([...new Set(bad)].slice(0, 40).join('\n')); process.exit(1); }
