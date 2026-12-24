"""Làm ảnh chia sẻ 1200x630 cho game trên trang Indonesia chưa có ảnh trong static/og.

  python og.py          làm ảnh còn thiếu, cả game trang tự lấy thêm lúc dựng
  python og.py --list   chỉ liệt kê game còn thiếu

Ảnh lấy từ ảnh bìa đang dùng của game: trong kho trước, không có thì tải từ trang thật.
Cần Python 3 và Pillow. Game không có ảnh bìa thì bỏ qua và báo tên.
"""
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

SITE = 'https://simulator-id.pages.dev'
ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'static' / 'og'
W, H, FADE = 1200, 630, 40


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (simulator og builder)'})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.read()


def covers():
    """slug -> đường dẫn ảnh bìa, từ dữ liệu trong kho rồi tới trang chủ đang chạy."""
    found = {}
    data = json.loads((ROOT / 'data/own.json').read_text('utf-8')) + json.loads((ROOT / 'data/content.json').read_text('utf-8'))['games']
    for g in data:
        found.setdefault(g['slug'], g.get('image') or '')
    html = fetch(SITE + '/').decode('utf-8')
    for li in re.findall(r'<li data-cat=.*?</li>', html, re.S):
        slug, img = re.search(r'href="/game/([\w-]+)/"', li), re.search(r'<img src="([^"]+)"', li)
        if slug and not found.get(slug[1]):
            found[slug[1]] = img[1] if img else ''
    return found


def load(src):
    local = ROOT / 'static' / src.lstrip('/')
    raw = local.read_bytes() if src.startswith('/') and local.is_file() else fetch(SITE + src if src.startswith('/') else src)
    img = Image.open(io.BytesIO(raw)).convert('RGBA')
    img = Image.alpha_composite(Image.new('RGBA', img.size, (20, 18, 28, 255)), img).convert('RGB')
    s = min(img.size)
    x, y = (img.width - s) // 2, (img.height - s) // 2
    return img.crop((x, y, x + s, y + s))


def render(img):
    """Ảnh bìa ở giữa, hai bên là chính ảnh đó làm mờ."""
    back = img.resize((W, W), Image.LANCZOS).crop((0, (W - H) // 2, W, (W + H) // 2)).filter(ImageFilter.GaussianBlur(26))
    back = ImageEnhance.Brightness(back).enhance(.72)
    mask = Image.new('L', (H, H), 255)
    for k in range(FADE):
        mask.paste(round(255 * k / FADE), (k, 0, k + 1, H))
        mask.paste(round(255 * k / FADE), (H - 1 - k, 0, H - k, H))
    back.paste(img.resize((H, H), Image.LANCZOS), ((W - H) // 2, 0), mask)
    return back


def main():
    todo = {s: i for s, i in covers().items() if not (OUT / f'{s}.jpg').exists()}
    if '--list' in sys.argv:
        print(f'còn thiếu {len(todo)}:', ', '.join(todo) or 'không có')
        return 0
    made, failed = [], []
    for slug, src in todo.items():
        try:
            if not src:
                raise ValueError('không có ảnh bìa')
            render(load(src)).save(OUT / f'{slug}.jpg', quality=84, optimize=True, progressive=True)
            made.append(slug)
        except Exception as e:  # lỗi một game không chặn các game khác
            failed.append(f'{slug} ({e})')
    print(f'đã làm {len(made)}:', ', '.join(made) or 'không có')
    if failed:
        print(f'chưa làm được {len(failed)}:', '; '.join(failed))
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
