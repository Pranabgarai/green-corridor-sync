const Engine = (() => {
  const XS = [120, 310, 500, 690, 880], YS = [100, 240, 380, 520, 660];
  const HOSP = [['CITY GENERAL HOSPITAL', 0, 0], ['APOLLO CARE CENTER', 4, 0], ['METRO TRAUMA INSTITUTE', 0, 4], ['SUNRISE EMERGENCY CLINIC', 4, 4]];
  const STARTS = [[2, 4], [4, 2], [0, 2], [2, 0], [2, 2]];
  const S = { ambs: [], cars: [], blocks: new Set(), t: 0, mult: 1, cleared: 0, reroutes: 0, done: [], grants: {}, seen: new Set(), count: 0 };
  const hooks = { log() {}, tele() {}, reached() {} };
  const pos = n => [XS[n[0]], YS[n[1]]];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const key = (a, b) => [a.join(), b.join()].sort().join('-');
  const len = (a, b) => Math.hypot(XS[a[0]] - XS[b[0]], YS[a[1]] - YS[b[1]]);
  const axis = (a, b) => a[1] === b[1] ? 'h' : 'v';
  const near = ([i, j]) => [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(n => n.every(v => v >= 0 && v < 5) && !S.blocks.has(key([i, j], n)));
  function astar(start, goal) {
    const h = n => Math.abs(XS[n[0]] - XS[goal[0]]) + Math.abs(YS[n[1]] - YS[goal[1]]);
    const open = [{ n: start, g: 0, path: [] }], best = { [start]: 0 };
    while (open.length) {
      open.sort((a, b) => a.g + h(a.n) - b.g - h(b.n));
      const c = open.shift();
      if (same(c.n, goal)) return c.path;
      for (const n of near(c.n)) {
        const g = c.g + len(c.n, n);
        if (!(n in best) || g < best[n]) { best[n] = g; open.push({ n, g, path: [...c.path, n] }); }
      }
    }
    return null;
  }
  const remaining = a => {
    let p = a.from, total = -a.d;
    for (const n of a.path) { total += len(p, n); p = n; }
    return Math.max(0, total);
  };
  function dispatch(trip) {
    remove(trip.ambId);
    const goal = HOSP[trip.hospitalId].slice(1), k = S.count++;
    const far = n => Math.abs(n[0] - goal[0]) + Math.abs(n[1] - goal[1]);
    const rot = STARTS.map((_, i) => STARTS[(i + k) % 5]);
    const from = rot.sort((a, b) => far(b) - far(a))[0];
    const a = { ...trip, goal, from, path: [], d: 0, cleared: 0, elapsed: 0, dist: 0, trail: [], moving: false };
    a.path = astar(from, goal) || [];
    a.total = remaining(a); S.ambs.push(a);
    hooks.log(`Emergency dispatched: ${a.ambId} (${a.priority}) to ${a.hospitalName}`);
  }
  const remove = id => { S.ambs = S.ambs.filter(a => a.ambId !== id); };
  function reroute(a) {
    const next = a.path[0];
    if (next && S.blocks.has(key(a.from, next))) {
      // blocked road: turn around if already on it
      const old = a.from;
      if (a.d > 0) { a.d = len(old, next) - a.d; a.from = next; a.path = [old]; }
      else a.path = [];
    }
    // mid-road: finish the current segment, then plan from that junction
    const head = a.path[0];
    a.path = head ? [head, ...(astar(head, a.goal) || [])] : astar(a.from, a.goal) || [];
  }
  function toggleBlock(a, b) {
    const k = key(a, b), on = !S.blocks.delete(k);
    if (on) S.blocks.add(k);
    apply(`${on ? 'Roadblock added' : 'Roadblock cleared'} between (${a[0] + 1},${a[1] + 1}) and (${b[0] + 1},${b[1] + 1})`);
  }
  function apply(msg) {
    hooks.log(msg);
    for (const a of S.ambs) {
      const before = JSON.stringify(a.path); reroute(a);
      if (JSON.stringify(a.path) !== before) {
        S.reroutes++; a.rerouted = 2; a.total = a.dist + remaining(a);
        hooks.log(`Rerouting ${a.ambId}${a.path.length ? '' : ': no open road, waiting'}`);
      }
    }
  }
  const rank = a => a.priority === 'CRITICAL' ? 1 : 0;
  const gap = a => a.path.length ? len(a.from, a.path[0]) - a.d : Infinity;
  function arbitrate() {
    S.grants = {};
    const at = {};
    for (const a of S.ambs) if (gap(a) < 170) (at[a.path[0]] ||= []).push(a);
    for (const k in at) {
      const list = at[k].sort((a, b) => (gap(b) < 28) - (gap(a) < 28) || rank(b) - rank(a) || gap(a) - gap(b));
      const win = list[0];
      S.grants[k] = axis(win.from, win.path[0]);
      for (const lose of list.slice(1)) {
        const tag = win.ambId + lose.ambId + k;
        if (S.seen.has(tag)) continue;
        S.seen.add(tag);
        const [i, j] = win.path[0];
        hooks.log(`AI PRIORITY: ${win.ambId} (${win.priority}) granted green corridor ahead of ${lose.ambId} (${lose.priority}) at Intersection (${i + 1},${j + 1})`);
      }
    }
  }
  const light = n => S.grants[n] || (Math.floor((S.t + (n[0] * 2 + n[1]) * 1.3) / 4) % 2 ? 'v' : 'h');
  function spawn() {
    const from = [Math.random() * 5 | 0, Math.random() * 5 | 0], o = near(from);
    return o.length ? { from, to: o[Math.random() * o.length | 0], d: Math.random() * 100 } : null;
  }
  function setDensity(n) {
    S.cars.length = Math.min(S.cars.length, n);
    for (let i = 0; i < 300 && S.cars.length < n; i++) { const c = spawn(); if (c) S.cars.push(c); }
  }
  function moveCars(dt) {
    for (const c of S.cars) {
      const left = len(c.from, c.to) - c.d;
      if (left > 24 && left < 32 && light(c.to) !== axis(c.from, c.to)) continue;
      if (S.cars.some(o => o !== c && same(o.from, c.from) && same(o.to, c.to) && o.d > c.d && o.d - c.d < 22)) continue;
      c.d += 45 * dt;
      if (c.d < len(c.from, c.to)) continue;
      let o = near(c.to);
      const fwd = o.filter(n => !same(n, c.from)); if (fwd.length) o = fwd;
      if (o.length) { c.from = c.to; c.to = o[Math.random() * o.length | 0]; c.d = 0; }
    }
  }
  function info(a, reached) {
    const eta = Math.ceil(remaining(a) / 90);
    // model estimate: ordinary traffic at 65 px/s plus 0.5 s delay per signal
    const normal = a.dist / 65 + a.cleared * 0.5;
    const saved = normal ? Math.max(0, Math.round((1 - a.elapsed / normal) * 100)) : 0;
    const next = a.path[0];
    return { ambId: a.ambId, eta, speed: a.moving ? 54 : 0, signalsCleared: a.cleared, timeSaved: saved, reached,
      progress: reached ? 100 : Math.min(99, Math.round(a.dist / (a.total || 1) * 100)),
      status: reached ? 'Reached' : !next ? 'Blocked, waiting' : a.rerouted > 0 ? 'Rerouting...' : a.moving ? 'En route' : 'Holding for priority',
      nextSignalColor: !next || light(next) === axis(a.from, next) ? 'GREEN' : 'RED' };
  }
  let clock = 0;
  function step(real) {
    const dt = real * S.mult; S.t += dt; clock += real;
    arbitrate(); moveCars(dt);
    for (const a of [...S.ambs]) {
      a.elapsed += dt; a.rerouted -= real; a.moving = false;
      let next = a.path[0];
      if (next) {
        const g = gap(a), red = S.grants[next] && S.grants[next] !== axis(a.from, next);
        let move = 90 * dt;
        if (red && g >= 28) move = Math.min(move, Math.max(0, g - 30));
        a.d += move; a.dist += move; a.moving = move > 0.1;
        if (a.d >= len(a.from, next)) { a.from = a.path.shift(); a.d = 0; a.cleared++; S.cleared++; }
        const p = current(a); a.trail.push(p); if (a.trail.length > 70) a.trail.shift();
      }
      if (same(a.from, a.goal) && !a.path.length) {
        const r = info(a, true); remove(a.ambId); S.done.push(r.timeSaved);
        hooks.log(`${a.ambId} REACHED ${a.hospitalName}`); hooks.reached(r);
      }
    }
    if (clock > 0.25) { clock = 0; S.ambs.forEach(a => hooks.tele(info(a, false))); }
  }
  function current(a) {
    const [x, y] = pos(a.from);
    if (!a.path[0]) return [x, y];
    const [u, v] = pos(a.path[0]), f = a.d / len(a.from, a.path[0]);
    return [x + (u - x) * f, y + (v - y) * f];
  }
  function reset() {
    Object.assign(S, { ambs: [], blocks: new Set(), cleared: 0, reroutes: 0, done: [], grants: {}, count: 0 });
    S.seen.clear();
  }
  return { S, XS, YS, HOSP, hooks, pos, len, light, current, info, dispatch, remove, toggleBlock, apply, setDensity, step, reset };
})();
