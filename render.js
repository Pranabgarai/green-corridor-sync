const G = (() => {
  let ctx;
  const rect = (x, y, w, h, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); r ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); };
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const text = (s, x, y, c, size, weight = 700) => { ctx.fillStyle = c; ctx.font = `${weight} ${size}px "Segoe UI",system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); };
  const path = (pts, w, c, dash = []) => { ctx.setLineDash(dash); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.stroke(); ctx.setLineDash([]); };
  return { use: c => ctx = c, rect, dot, text, path };
})();

let background;
function buildBackground() {
  const { XS, YS, HOSP } = Engine, { rect, dot, text, path } = G;
  const cv = document.createElement('canvas'); cv.width = 2000; cv.height = 1520;
  const c = cv.getContext('2d'); c.scale(2, 2); G.use(c);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tree = (x, y) => { dot(x + 3, y + 4, 8, '#0004'); dot(x, y, 8, '#2f6b3a'); dot(x - 2, y - 2, 5, '#478a4b'); };
  const building = (x, y, w, h) => {
    rect(x + 6, y + 7, w, h, '#0005', 3);
    rect(x, y, w, h, ['#b7ada0', '#8f9aa8', '#a98573', '#c9c5bb', '#7e8b86'][rnd() * 5 | 0], 3);
    rect(x + 4, y + 4, w - 8, h - 8, '#ffffff22', 2);
    for (let i = 0; i < 3; i++) rect(x + 6 + rnd() * (w - 22), y + 6 + rnd() * (h - 20), 10, 8, '#5d646e', 1);
  };
  rect(0, 0, 1000, 760, '#6f8a62');
  for (let i = 0; i < 900; i++) dot(rnd() * 1000, rnd() * 760, 1 + rnd() * 2, '#0000000f');
  // city blocks, including the outer ring
  const gx = [-70, ...XS, 1070], gy = [-55, ...YS, 815];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const x = gx[i] + 27, y = gy[j] + 27, w = gx[i + 1] - gx[i] - 54, h = gy[j + 1] - gy[j] - 54;
    if ((i * 3 + j) % 7 === 3) {
      rect(x, y, w, h, '#5f8a4e', 8); path([[x, y], [x + w, y + h]], 7, '#cdbf9c');
      for (let k = 0; k < 14; k++) tree(x + 10 + rnd() * (w - 20), y + 10 + rnd() * (h - 20));
    } else {
      const half = (w - 6) / 2, tall = (h - 6) / 2;
      rect(x, y, w, h, '#a3a69f', 4);
      for (const a of [0, 1]) for (const b of [0, 1]) building(x + a * (half + 6) + 4, y + b * (tall + 6) + 3, half - 9, tall - 8);
    }
  }
  const roads = [...YS.map(y => [[XS[0], y], [XS[4], y]]), ...XS.map(x => [[x, YS[0]], [x, YS[4]]])];
  for (const [w, col] of [[54, '#c6c4bd'], [40, '#8b8d8f'], [36, '#3b3f45']]) roads.forEach(r => path(r, w, col));
  roads.forEach(r => path(r, 1.4, '#f2c230', [10, 9]));
  XS.forEach((x, i) => YS.forEach((y, j) => {
    rect(x - 18, y - 18, 36, 36, '#3b3f45');
    const arms = [[i > 0, -1, 0], [i < 4, 1, 0], [j > 0, 0, -1], [j < 4, 0, 1]];
    for (const [on, dx, dy] of arms) if (on) {
      for (let k = -15; k <= 12; k += 6) dx ? rect(x + dx * 25 - 5, y + k, 10, 3, '#e9e9e4') : rect(x + k, y + dy * 25 - 5, 3, 10, '#e9e9e4');
      dx ? rect(x + dx * 33 - 1, y + (dx < 0 ? -17 : 1), 2.5, 16, '#e9e9e4') : rect(x + (dy < 0 ? 1 : -17), y + dy * 33 - 1, 16, 2.5, '#e9e9e4');
    }
  }));
  HOSP.forEach(([name, i, j]) => {
    const x = XS[i], y = j ? 716 : 42;
    rect(x - 100, y - 30, 214, 68, '#0005', 6); rect(x - 108, y - 36, 216, 70, '#eef1f4', 6);
    rect(x - 108, y - 36, 216, 8, '#c8102e', 3);
    dot(x - 80, y + 3, 21, '#4a525d'); ctx_ring(c, x - 80, y + 3); text('H', x - 80, y + 4, '#fff', 17);
    rect(x + 70, y - 8, 24, 8, '#c8102e'); rect(x + 78, y - 16, 8, 24, '#c8102e');
    const words = name.split(' ');
    text(words.slice(0, 2).join(' '), x + 5, y - 5, '#14233b', 12);
    text(words.slice(2).join(' '), x + 5, y + 11, '#14233b', 11, 600);
  });
  return cv;
}
function ctx_ring(c, x, y) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 16, 0, 7); c.stroke(); }

function vehicle(ctx, x, y, ang, kind, color) {
  const { rect, dot } = G;
  const [L, W] = { car: [20, 11], taxi: [20, 11], auto: [15, 10], bus: [30, 12], amb: [32, 16] }[kind];
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  rect(-L / 2 + 2, -W / 2 + 3, L, W, '#0006', 4);
  for (const wx of [-L / 3, L / 4]) for (const wy of [-W / 2 - 1, W / 2 - 2]) rect(wx, wy, 5, 3, '#111', 1);
  rect(-L / 2, -W / 2, L, W, color, kind === 'bus' || kind === 'amb' ? 3 : 5);
  if (kind === 'car' || kind === 'taxi') { rect(-4, -W / 2 + 1.5, 9, W - 3, '#1d2733', 2); rect(-3, -W / 2 + 2.5, 5, W - 5, color, 1); }
  if (kind === 'auto') rect(-6, -4, 9, 8, '#f4c21f', 2);
  if (kind === 'bus') for (let k = -11; k < 9; k += 5) rect(k, -W / 2 + 2, 3.5, W - 4, '#cfe3f5', 1);
  if (kind === 'amb') {
    rect(7, -W / 2 + 2, 5, W - 4, '#1d2733', 1);
    rect(-16, -W / 2 + 1, 21, 2, '#d5142f'); rect(-16, W / 2 - 3, 21, 2, '#d5142f');
    rect(-11, -1.5, 10, 3, '#d5142f'); rect(-7.5, -5, 3, 10, '#d5142f');
  }
  rect(L / 2 - 2, -W / 2 + 1, 2, 3, '#fff6b0'); rect(L / 2 - 2, W / 2 - 4, 2, 3, '#fff6b0');
  rect(-L / 2, -W / 2 + 1, 2, 3, '#ff4040'); rect(-L / 2, W / 2 - 4, 2, 3, '#ff4040');
  if (kind === 'amb') {
    const red = Math.floor(performance.now() / 180) % 2;
    ctx.shadowColor = red ? '#ff1f3d' : '#2f7bff'; ctx.shadowBlur = 22;
    rect(2, -6, 4, 6, red ? '#ff1f3d' : '#801020'); rect(2, 0, 4, 6, red ? '#10306b' : '#2f7bff');
  }
  ctx.restore();
}

function render(ctx) {
  const { S, XS, YS, pos, len, current, light } = Engine, { rect, dot, text, path } = G;
  background ||= buildBackground(); G.use(ctx);
  ctx.drawImage(background, 0, 0, 1000, 760);
  const heading = (a, b) => Math.atan2(pos(b)[1] - pos(a)[1], pos(b)[0] - pos(a)[0]);
  const routes = S.ambs.map(a => ({ a, p: current(a), c: a.priority === 'CRITICAL' ? '#ff2d4f' : '#ffab00' }));
  for (const { a, p, c } of routes) if (a.path.length) {
    const pts = [p, ...a.path.map(pos)];
    path(pts, 14, c + '44'); path(pts, 5, c); path(pts, 1.5, '#fff', [3, 12]);
  }
  XS.forEach((x, i) => YS.forEach((y, j) => {
    const h = light([i, j]) === 'h';
    for (const [on, sx, sy, isH] of [[i > 0, -24, -24, 1], [i < 4, 24, 24, 1], [j > 0, 24, -24, 0], [j < 4, -24, 24, 0]]) if (on) {
      const green = !!isH === h;
      rect(x + sx - 4, y + sy - 8, 8, 16, '#14171c', 3);
      dot(x + sx, y + sy - 4, 2.5, green ? '#4a1a1f' : '#ff3347'); dot(x + sx, y + sy + 4, 2.5, green ? '#2cff8f' : '#123d27');
    }
    if (S.grants[[i, j]]) { ctx.strokeStyle = '#2cff8f'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 27 + Math.sin(performance.now() / 150) * 3, 0, 7); ctx.stroke(); }
  }));
  for (const c of S.cars) {
    if (!c.kind) {
      c.kind = ['car', 'car', 'car', 'taxi', 'auto', 'bus'][Math.random() * 6 | 0];
      c.color = c.kind === 'taxi' ? '#f4c21f' : c.kind === 'auto' ? '#238a4b' : c.kind === 'bus' ? '#2563b0' : ['#e7e9ec', '#9aa3ae', '#2b3038', '#a8323e', '#3568a8'][Math.random() * 5 | 0];
    }
    const p = pos(c.from), q = pos(c.to), L = len(c.from, c.to), ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    vehicle(ctx, p[0] + ux * c.d + uy * 9, p[1] + uy * c.d - ux * 9, heading(c.from, c.to), c.kind, c.color);
  }
  for (const k of S.blocks) {
    const [a, b] = k.split('-').map(s => s.split(',').map(Number)), p = pos(a), q = pos(b);
    ctx.save(); ctx.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); ctx.rotate(heading(a, b) + Math.PI / 2);
    rect(-20, -6, 40, 12, '#f5f5f5', 2);
    for (let x = -18; x < 16; x += 12) rect(x, -6, 6, 12, '#f26b1d');
    for (const x of [-15, 0, 15]) { dot(x, 15, 5, '#f26b1d'); dot(x, 15, 2, '#fff'); }
    ctx.restore();
  }
  for (const { a, p, c } of routes) {
    if (a.path[0]) a.ang = heading(a.from, a.path[0]);
    vehicle(ctx, p[0], p[1], a.ang || 0, 'amb', '#fff');
    const label = `${a.ambId}  ${Math.ceil(Engine.info(a, false).eta)}s`;
    ctx.font = '700 12px "Segoe UI",system-ui'; const w = ctx.measureText(label).width + 16;
    rect(p[0] - w / 2, p[1] - 36, w, 19, '#0b1220ee', 9); rect(p[0] - w / 2 + 6, p[1] - 19, w - 12, 2, c);
    text(label, p[0], p[1] - 26, '#fff', 12);
  }
}
