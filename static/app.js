const grid = document.getElementById('grid');
if (grid) {
  const input = document.querySelector('input[type=search]');
  const count = document.getElementById('count');
  const chips = [...document.querySelectorAll('[data-f]')];
  const params = new URLSearchParams(location.search);
  let cat = params.get('k') || '';
  if (!chips.some((c) => c.dataset.f === cat)) cat = '';
  input.value = params.get('q') || '';
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    let n = 0;
    for (const li of grid.children) {
      const ok = (!cat || li.dataset.cat === cat) && li.dataset.name.includes(q);
      li.hidden = !ok;
      n += ok;
    }
    chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.f === cat));
    count.textContent = count.dataset.t.replace('{n}', n);
    document.getElementById('none').hidden = n > 0;
  };
  const jump = () => document.getElementById('game').scrollIntoView();
  chips.forEach((c) => c.addEventListener('click', () => { cat = c.dataset.f; draw(); }));
  input.addEventListener('input', draw);
  input.form.addEventListener('submit', (ev) => { ev.preventDefault(); draw(); jump(); });
  draw();
  if (cat || input.value) jump();
}
// Toàn màn hình cho game chơi trong trang. Máy không hỗ trợ (iPhone cũ) thì link mở game ở tab mới.
const full = document.getElementById('full');
if (full && document.fullscreenEnabled) full.addEventListener('click', (ev) => {
  ev.preventDefault();
  const game = document.getElementById('play');
  game.requestFullscreen().then(() => game.focus(), () => window.open(full.href, '_blank', 'noopener'));
});
