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
// Game chơi trong trang: bấm chơi là đầy màn hình ngay. Khung phủ kín cửa sổ trước, rồi xin toàn màn hình thật;
// máy không cho (iPhone, trình duyệt trong app) thì vẫn phủ kín cửa sổ, có nút thoát.
const start = document.getElementById('main');
if (start) {
  const game = document.getElementById('play');
  const full = document.getElementById('full');
  const poster = start.parentElement;
  const label = full.textContent;
  const fill = (on) => {
    document.documentElement.classList.toggle('fill', on);
    full.textContent = on ? full.dataset.x : label;
  };
  const open = () => {
    if (!game.src) {
      game.src = game.dataset.src;
      game.hidden = full.hidden = false;
      poster.hidden = true;
    }
    fill(true);
    game.focus();
    poster.parentElement.requestFullscreen?.().catch(() => {});
  };
  poster.addEventListener('click', (ev) => { ev.preventDefault(); open(); });
  document.addEventListener('fullscreenchange', () => document.fullscreenElement || fill(false));
  full.addEventListener('click', () => (document.documentElement.classList.contains('fill') ? fill(false) : open()));
  if (location.hash === '#main') open();
}
