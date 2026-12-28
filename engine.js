// Motore dei quattro giochi: solo regole, niente grafica. Gira sul telefono di chi crea la stanza.
// Ogni gioco: init(ids,opt) pending(s) act(s,p,a)->errore|undefined auto(s,p,bot) view(s,p)
(function (root) {
const R = n => Math.floor(Math.random() * n), pick = a => a[R(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = R(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const time = (s, sec) => { s.dl = s.opt.timer ? Date.now() + sec * 1000 : 0; };
const nm = (s, p) => s.opt.names[p] || '?';
const log = (s, t) => { s.log.unshift(t); s.log.length = Math.min(s.log.length, 12); };
const base = (g, ids, opt) => ({ g, opt, order: shuffle(ids), log: [], done: false, rank: [] });
const finish = (s, rank) => { s.done = true; s.phase = 'end'; s.rank = rank; s.dl = 0; };
const strip = s => { const { opt, dl, ...r } = s; return JSON.parse(JSON.stringify(r)); };

/* ---------- PRATO ---------- */
const SH = ['11','111','11/10','1111','11/11','111/010','111/100','110/011','111/111','111/110','111/101','1111/1000','1111/0100','010/111/010','111/100/100','110/011/001','011/110/010','11111','1111/1100','1111/0110','111/111/100','111/010/010','1110/0011','100/111/001','1111/1001','111/110/100','111/011/010','1111/1111','111/111/010','11/11/11/10'];
const cellsOf = (sh, rot, flip) => {
  let c = []; sh.split('/').forEach((r, y) => [...r].forEach((v, x) => v === '1' && c.push([x, y])));
  if (flip) c = c.map(([x, y]) => [-x, y]);
  for (let i = 0; i < (rot | 0) % 4; i++) c = c.map(([x, y]) => [-y, x]);
  const mx = Math.min(...c.map(a => a[0])), my = Math.min(...c.map(a => a[1]));
  return c.map(([x, y]) => [x - mx, y - my]);
};
const nb = (N, i) => { const x = i % N, y = (i / N) | 0, o = []; if (x) o.push(i - 1); if (x < N - 1) o.push(i + 1); if (y) o.push(i - N); if (y < N - 1) o.push(i + N); return o; };
const place = (s, pi, cells, x, y) => {
  const N = s.N, out = []; let touch = false;
  for (const [a, b] of cells) {
    const X = a + x, Y = b + y; if (X < 0 || Y < 0 || X >= N || Y >= N) return null;
    const i = Y * N + X; if (s.grid[i] !== -1 || s.bonus[i]) return null; out.push(i);
  }
  for (const i of out) for (const j of nb(N, i)) { const o = s.grid[j]; if (o === pi) touch = true; else if (o >= 0) return null; }
  return touch ? out : null;
};
const square = (s, pi) => {
  const N = s.N, d = new Array(N * N).fill(0); let b = 0, at = 0;
  for (let i = 0; i < N * N; i++) if (s.grid[i] === pi) {
    const x = i % N; d[i] = x && i >= N ? 1 + Math.min(d[i - 1], d[i - N], d[i - N - 1]) : 1; if (d[i] > b) { b = d[i]; at = i; }
  }
  return { side: b, at, area: s.grid.filter(o => o === pi).length };
};
const allMoves = (s, pi, sh) => {
  const seen = new Set(), out = [];
  for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) {
    const c = cellsOf(sh, r, f), k = c.map(String).sort().join(';'); if (seen.has(k)) continue; seen.add(k);
    for (let y = 0; y < s.N; y++) for (let x = 0; x < s.N; x++) { const o = place(s, pi, c, x, y); if (o) out.push({ rot: r, flip: f, x, y, o }); }
  }
  return out;
};
const pTurn = s => { s.phase = 'place'; s.hand = s.q.shift(); s.used = false; s.can = allMoves(s, s.t, s.hand).length > 0; time(s, 100); };
const pFinal = s => {
  while (s.t < s.order.length && (!s.coup[s.t] || s.out[s.t])) s.t++;
  if (s.t >= s.order.length) {
    s.score = s.order.map((_, i) => square(s, i));
    const ix = s.order.map((_, i) => i).sort((a, b) => s.score[b].side - s.score[a].side || s.score[b].area - s.score[a].area);
    return finish(s, ix.map(i => s.order[i]));
  }
  s.phase = 'final'; s.hand = '1'; s.can = allMoves(s, s.t, '1').length > 0; time(s, 60);
};
const pNext = s => {
  if (s.fx.length) { s.phase = s.fx.shift(); if (s.phase === 'steal' && !s.tid.some((t, i) => t > 0 && s.grid[i] !== s.t && s.grid[i] >= 0)) return pNext(s); time(s, 60); return; }
  if (s.phase === 'final') return pFinal(s);
  if (++s.t >= s.order.length) { s.t = 0; s.round++; }
  if (s.round > s.rounds) { s.round = s.rounds; s.t = 0; return pFinal(s); }
  pTurn(s);
};
const pBest = (s, pi, sh) => {
  let b = null, bv = -1;
  for (const m of allMoves(s, pi, sh)) {
    for (const i of m.o) s.grid[i] = pi;
    let v = square(s, pi).side * 40 + Math.random();
    for (const i of m.o) for (const j of nb(s.N, i)) { if (s.grid[j] === pi) v += 1; if (s.bonus[j]) v += 6; }
    for (const i of m.o) s.grid[i] = -1;
    if (v > bv) { bv = v; b = m; }
  }
  return b;
};
const prato = {
  name: 'Prato', min: 2, max: 8,
  init(ids, opt) {
    const s = base('prato', ids, opt), n = ids.length, N = s.N = n <= 2 ? 16 : n <= 4 ? 20 : n <= 6 ? 23 : 25;
    s.grid = new Array(N * N).fill(-1); s.tid = new Array(N * N).fill(0); s.tc = 0; s.bonus = {}; s.fx = []; s.coup = ids.map(() => 1); s.out = ids.map(() => 0);
    const st = s.order.map((_, i) => { const a = i / n * 2 * Math.PI + .5; return [Math.round((N - 1) / 2 + Math.cos(a) * N * .36), Math.round((N - 1) / 2 + Math.sin(a) * N * .36)]; });
    st.forEach(([x, y], i) => { s.grid[y * N + x] = i; });
    const put = (k, c) => { let g = 0; while (c && g++ < 3000) { const x = 1 + R(N - 2), y = 1 + R(N - 2), far = (a, d) => Math.abs(a[0] - x) + Math.abs(a[1] - y) > d; if (st.every(a => far(a, 2)) && Object.keys(s.bonus).every(i => far([i % N, (i / N) | 0], 2))) { s.bonus[y * N + x] = k; c--; } } };
    put('coupon', Math.ceil(n * 1.5)); put('steal', n); put('rock', Math.ceil(n / 2));
    s.rounds = 9; s.round = 1; s.t = 0; s.q = []; while (s.q.length < n * 9 + 30) s.q.push(...shuffle(SH));
    pTurn(s); return s;
  },
  pending: s => s.done ? [] : [s.order[s.t]],
  act(s, p, a) {
    const pi = s.order.indexOf(p); if (s.done || pi !== s.t) return 'Non è il tuo turno';
    if (a.t === 'coupon' && s.phase === 'place') {
      const k = a.k | 0; if (s.used) return 'Hai già scambiato in questo turno'; if (!s.coup[pi]) return 'Non hai buoni scambio'; if (k < 0 || k > 4) return 'Tessera non valida';
      s.coup[pi]--; s.used = true; s.hand = s.q.splice(k, 1)[0]; s.can = allMoves(s, pi, s.hand).length > 0; log(s, nm(s, p) + ' usa un buono scambio'); return;
    }
    if (a.t === 'place' && (s.phase === 'place' || s.phase === 'final')) {
      const o = place(s, pi, cellsOf(s.hand, a.rot, a.flip), a.x | 0, a.y | 0); if (!o) return 'Qui non si può: tocca il tuo prato e mai quello degli altri';
      s.tc++; for (const i of o) { s.grid[i] = pi; s.tid[i] = s.tc; } s.lastPut = o;
      for (const k of Object.keys(s.bonus)) { const i = +k; if (nb(s.N, i).every(j => s.grid[j] === pi)) { const b = s.bonus[i]; delete s.bonus[i]; s.grid[i] = pi; if (b === 'coupon') s.coup[pi]++; else s.fx.push(b); log(s, nm(s, p) + ' conquista ' + { coupon: 'un buono scambio', steal: 'un furto', rock: 'una roccia' }[b]); } }
      if (s.phase === 'final') s.coup[pi]--;
      return pNext(s);
    }
    if (a.t === 'skip' && (s.phase === 'place' || s.phase === 'final')) { if (s.phase === 'final') s.out[pi] = 1; log(s, nm(s, p) + ' passa'); return pNext(s); }
    if (a.t === 'rock' && s.phase === 'rock') { const i = a.i | 0; if (s.grid[i] !== -1 || s.bonus[i]) return 'Scegli una casella vuota'; s.grid[i] = -2; log(s, nm(s, p) + ' piazza una roccia'); return pNext(s); }
    if (a.t === 'steal' && s.phase === 'steal') {
      const id = s.tid[a.i | 0], o = s.grid[a.i | 0]; if (!(id > 0) || o === pi || o < 0) return 'Scegli una tessera di un avversario (non quella di partenza)';
      const c = []; s.tid.forEach((t, i) => { if (t === id) { c.push([i % s.N, (i / s.N) | 0]); s.grid[i] = -1; s.tid[i] = 0; } });
      const mx = Math.min(...c.map(q => q[0])), my = Math.min(...c.map(q => q[1])), w = Math.max(...c.map(q => q[0])) - mx + 1, h = Math.max(...c.map(q => q[1])) - my + 1;
      const rows = Array.from({ length: h }, () => new Array(w).fill('0')); c.forEach(([x, y]) => rows[y - my][x - mx] = '1');
      s.hand = rows.map(r => r.join('')).join('/'); s.used = true; s.phase = 'place'; s.can = allMoves(s, pi, s.hand).length > 0; time(s, 100);
      log(s, nm(s, p) + ' ruba una tessera a ' + nm(s, s.order[o])); return;
    }
    return 'Mossa non valida';
  },
  auto(s, p) {
    const pi = s.t;
    if (s.phase === 'rock') { const e = s.grid.map((g, i) => i).filter(i => s.grid[i] === -1 && !s.bonus[i]), h = e.filter(i => nb(s.N, i).some(j => s.grid[j] >= 0 && s.grid[j] !== pi)); return this.act(s, p, { t: 'rock', i: pick(h.length ? h : e) }); }
    if (s.phase === 'steal') return this.act(s, p, { t: 'steal', i: pick(s.tid.map((t, i) => i).filter(i => s.tid[i] > 0 && s.grid[i] >= 0 && s.grid[i] !== pi)) });
    let m = pBest(s, pi, s.hand);
    if (!m && s.phase === 'place' && !s.used && s.coup[pi]) { const k = s.q.slice(0, 5).findIndex(h => allMoves(s, pi, h).length); if (k >= 0) { this.act(s, p, { t: 'coupon', k }); m = pBest(s, pi, s.hand); } }
    return this.act(s, p, m ? { t: 'place', rot: m.rot, flip: m.flip, x: m.x, y: m.y } : { t: 'skip' });
  },
  view(s) { const v = strip(s); v.q = s.q.slice(0, 5); v.sq = s.order.map((_, i) => square(s, i)); return v; }
};

/* ---------- ALTO O BASSO ---------- */
// numeri 0-10 in 4 metalli (3 oro, 2 argento, 1 bronzo, 0 ferro)
const evalEq = (tk, pl) => {
  if (!Array.isArray(tk)) return null;
  const nums = [], ops = [], used = new Set(); let root = 0, r = false, want = true;
  for (const t of tk) {
    if (want) { if (t === 'r') { if (r) return null; r = true; root++; continue; } if (!Number.isInteger(t) || !pl.nums[t] || used.has(t)) return null; used.add(t); nums.push(r ? Math.sqrt(pl.nums[t].n) : pl.nums[t].n); r = false; want = false; }
    else { if (!'+-*/'.includes(t) || t.length !== 1) return null; ops.push(t); want = true; }
  }
  if (want || nums.length !== 4 || root !== (pl.rt ? 1 : 0)) return null;
  const o = ops.slice().sort().join(''), ok = pl.mul ? ['+/*', '-/*'] : ['+-/'];
  if (!ok.some(k => [...k].sort().join('') === o)) return null;
  const n = nums.slice(), q = ops.slice();
  for (let i = 0; i < q.length;) { if (q[i] === '*' || q[i] === '/') { if (q[i] === '/' && n[i + 1] === 0) return null; n.splice(i, 2, q[i] === '*' ? n[i] * n[i + 1] : n[i] / n[i + 1]); q.splice(i, 1); } else i++; }
  let v = n[0]; q.forEach((c, i) => v = c === '+' ? v + n[i + 1] : v - n[i + 1]); return v;
};
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
const P4 = perms([0, 1, 2, 3]);
const bestEq = (pl, T) => {
  let b = null, d = 1e9;
  for (const ops of pl.mul ? [...perms(['+', '/', '*']), ...perms(['-', '/', '*'])] : perms(['+', '-', '/'])) for (const o of P4) for (let r = 0; r < (pl.rt ? 4 : 1); r++) {
    const t = []; o.forEach((x, i) => { if (pl.rt && i === r) t.push('r'); t.push(x); if (i < 3) t.push(ops[i]); });
    const v = evalEq(t, pl); if (v !== null && Math.abs(v - T) < d - 1e-9) { d = Math.abs(v - T); b = t; }
  }
  return b && { t: b, d };
};
const ck = c => c.n * 4 + c.s;
const inn = s => s.order.filter(p => s.pl[p].in && !s.pl[p].fold);
const put = (pl, x) => { x = Math.min(x, pl.chips); pl.chips -= x; pl.inv += x; };
const maxInv = s => Math.max(...s.order.map(p => s.pl[p].in ? s.pl[p].inv : 0));
const from = (s, p) => { const i = s.order.indexOf(p); return [...s.order.slice(i + 1), ...s.order.slice(0, i)]; };
const draw = (s, pl, hidden) => {
  const c = s.deck.pop();
  if (c.op) { if (hidden || (c.op === '*' ? pl.mul : pl.rt)) { s.deck.unshift(c); return draw(s, pl, hidden); } if (c.op === '*') pl.mul = true; else pl.rt = true; return draw(s, pl, hidden); }
  pl.nums.push({ n: c.n, s: c.s, h: hidden ? 1 : 0 });
};
const hHand = s => {
  s.hand++; s.res = null;
  const d = []; for (let q = 0; q < 4; q++) { for (let n = 0; n <= 10; n++) d.push({ n, s: q }); d.push({ op: '*' }, { op: 'r' }); } s.deck = shuffle(d);
  s.ante = s.hand > 3 ? 2 : 1;
  for (const p of s.order) { const pl = s.pl[p]; Object.assign(pl, { in: pl.chips > 0, nums: [], mul: false, rt: false, fold: false, inv: 0, hi: null, lo: null, sub: false, decl: null, ok: false, last: '' }); if (pl.in) { put(pl, s.ante); draw(s, pl, 1); draw(s, pl); draw(s, pl); } }
  do s.dealer = (s.dealer + 1) % s.order.length; while (!s.pl[s.order[s.dealer]].in);
  hBet(s, 'bet1');
};
const hBet = (s, ph) => {
  s.phase = ph; for (const p of s.order) s.pl[p].last = s.pl[p].fold ? 'Lascia' : '';
  s.toAct = from(s, s.order[s.dealer]).concat(s.order[s.dealer]).filter(p => inn(s).includes(p) && s.pl[p].chips > 0);
  if (s.toAct.length < 2) s.toAct = []; hStep(s);
};
const hStep = s => {
  const a = inn(s);
  if (a.length === 1) { const pot = s.order.reduce((t, p) => t + s.pl[p].inv, 0); s.pl[a[0]].chips += pot; s.res = { win: { [a[0]]: pot }, solo: true }; log(s, nm(s, a[0]) + ' vince ' + pot + ' (tutti gli altri hanno lasciato)'); s.phase = 'show'; time(s, 25); return; }
  if (s.toAct.length) { time(s, 45); return; }
  if (s.phase === 'bet1') { for (const p of a) draw(s, s.pl[p]); s.phase = 'build'; time(s, 120); }
  else if (s.phase === 'bet2') { s.phase = 'decl'; time(s, 45); }
};
const hiBest = (s, l) => l.slice().sort((a, b) => { const x = Math.abs(s.pl[a].vh - 20), y = Math.abs(s.pl[b].vh - 20); return Math.abs(x - y) > 1e-9 ? x - y : Math.max(...s.pl[b].nums.map(ck)) - Math.max(...s.pl[a].nums.map(ck)); })[0];
const loBest = (s, l) => l.slice().sort((a, b) => { const x = Math.abs(s.pl[a].vl - 1), y = Math.abs(s.pl[b].vl - 1); return Math.abs(x - y) > 1e-9 ? x - y : Math.min(...s.pl[a].nums.map(ck)) - Math.min(...s.pl[b].nums.map(ck)); })[0];
const award = (s, el, amt, win) => {
  const add = (p, x) => { if (x) { win[p] = (win[p] || 0) + x; s.pl[p].chips += x; } };
  const top = l => [hiBest(s, l.filter(p => s.pl[p].decl !== 'lo')), loBest(s, l.filter(p => s.pl[p].decl !== 'hi'))];
  let [h, l] = top(el);
  if (h && h === l && s.pl[h].decl === 'both') return add(h, amt);
  const rest = el.filter(p => s.pl[p].decl !== 'both');
  if (!rest.length) { el.forEach((p, i) => add(p, Math.floor(amt / el.length) + (i < amt % el.length ? 1 : 0))); return; }
  [h, l] = top(rest);
  if (h && l) { add(h, Math.ceil(amt / 2)); add(l, Math.floor(amt / 2)); } else add(h || l, amt);
};
const hShow = s => {
  const a = inn(s), win = {}; for (const p of a) { const q = s.pl[p]; q.vh = q.hi ? evalEq(q.hi, q) : null; q.vl = q.lo ? evalEq(q.lo, q) : null; }
  const lv = [...new Set(a.map(p => s.pl[p].inv))].sort((x, y) => x - y); let prev = 0;
  lv.forEach((L, i) => {
    const top = i === lv.length - 1 ? 1e9 : L;
    const amt = s.order.reduce((t, p) => t + Math.max(0, Math.min(s.pl[p].inv, top) - prev), 0); prev = L; award(s, a.filter(p => s.pl[p].inv >= L), amt, win);
  });
  s.res = { win }; s.phase = 'show'; time(s, 60);
  log(s, 'Mano ' + s.hand + ': ' + Object.entries(win).map(([p, x]) => nm(s, p) + ' +' + x).join(', '));
};
const hNext = s => {
  const al = s.order.filter(p => s.pl[p].chips > 0); for (const p of s.order) if (!s.pl[p].chips && !s.pl[p].dead) s.pl[p].dead = s.hand;
  if (al.length < 2 || s.hand >= s.hands) return finish(s, s.order.slice().sort((a, b) => s.pl[b].chips - s.pl[a].chips || (s.pl[b].dead || 0) - (s.pl[a].dead || 0)));
  hHand(s);
};
const altobasso = {
  name: 'Alto o Basso', min: 2, max: 8, evalEq, bestEq,
  init(ids, opt) { const s = base('altobasso', ids, opt); s.pl = {}; for (const p of ids) s.pl[p] = { chips: 25 }; s.hands = 6; s.hand = 0; s.dealer = -1; hHand(s); return s; },
  pending(s) {
    if (s.phase === 'bet1' || s.phase === 'bet2') return s.toAct.slice(0, 1);
    if (s.phase === 'build') return inn(s).filter(p => !s.pl[p].sub); if (s.phase === 'decl') return inn(s).filter(p => !s.pl[p].decl);
    if (s.phase === 'show') return s.order.filter(p => !s.pl[p].ok && (s.pl[p].in)); return [];
  },
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta il tuo momento'; const pl = s.pl[p];
    if (s.phase === 'bet1' || s.phase === 'bet2') {
      const need = maxInv(s) - pl.inv;
      if (a.t === 'fold') { pl.fold = true; pl.last = 'Lascia'; s.toAct.shift(); }
      else if (a.t === 'call') { put(pl, need); pl.last = need ? (pl.chips ? 'Vede' : 'Tutto') : 'Passa'; s.toAct.shift(); }
      else if (a.t === 'raise') {
        const x = a.x | 0; if (x < 1 || need + x > pl.chips) return 'Non hai abbastanza gettoni';
        const ot = from(s, p).filter(q => inn(s).includes(q) && s.pl[q].chips > 0); if (!ot.length) return 'Nessuno può più rilanciare: vedi';
        put(pl, need + x); pl.last = 'Rilancia di ' + x; s.toAct = ot;
      } else return 'Mossa non valida';
      log(s, nm(s, p) + ': ' + pl.last.toLowerCase()); return hStep(s);
    }
    if (s.phase === 'build') {
      if (a.t === 'fold') { pl.fold = true; pl.last = 'Lascia'; }
      else if (a.t === 'eq') { const h = a.hi && evalEq(a.hi, pl) !== null ? a.hi : null, l = a.lo && evalEq(a.lo, pl) !== null ? a.lo : null; if (!h && !l) return 'Completa almeno un’equazione usando tutte le carte'; pl.hi = h; pl.lo = l; pl.sub = true; }
      else return 'Mossa non valida';
      if (inn(s).length === 1) return hStep(s); if (!this.pending(s).length) hBet(s, 'bet2'); return;
    }
    if (s.phase === 'decl') {
      if (a.t !== 'decl' || !['hi', 'lo', 'both'].includes(a.d)) return 'Mossa non valida';
      if ((a.d !== 'lo' && !pl.hi) || (a.d !== 'hi' && !pl.lo)) return 'Non hai preparato quell’equazione';
      pl.decl = a.d; if (!this.pending(s).length) hShow(s); return;
    }
    if (s.phase === 'show') { pl.ok = true; if (!this.pending(s).length) hNext(s); }
  },
  auto(s, p, bot) {
    const pl = s.pl[p];
    if (s.phase === 'show') return this.act(s, p, {});
    if (s.phase === 'decl') { const h = pl.hi ? Math.abs(evalEq(pl.hi, pl) - 20) : 99, l = pl.lo ? Math.abs(evalEq(pl.lo, pl) - 1) : 99; return this.act(s, p, { t: 'decl', d: h < .3 && l < .1 ? 'both' : h / 3 < l ? 'hi' : 'lo' }); }
    if (s.phase === 'build') { if (!bot) return this.act(s, p, { t: 'fold' }); const h = bestEq(pl, 20), l = bestEq(pl, 1); return this.act(s, p, h ? { t: 'eq', hi: h.t, lo: l.t } : { t: 'fold' }); }
    const need = maxInv(s) - pl.inv; if (!bot) return this.act(s, p, { t: need ? 'fold' : 'call' });
    let q = .5; if (s.phase === 'bet2') { const h = pl.hi ? Math.abs(evalEq(pl.hi, pl) - 20) / 3 : 9, l = pl.lo ? Math.abs(evalEq(pl.lo, pl) - 1) : 9, m = Math.min(h, l); q = m < .1 ? .95 : m < .4 ? .6 : .2; }
    if (need > 3 && Math.random() > q + .1) return this.act(s, p, { t: 'fold' });
    if (need < 4 && pl.chips > need + 3 && Math.random() < q * .35 && !this.act(s, p, { t: 'raise', x: 1 + R(3) })) return;
    return this.act(s, p, { t: 'call' });
  },
  view(s, me) {
    const v = strip(s); delete v.deck; v.pot = s.phase === 'show' || s.done ? 0 : s.order.reduce((t, p) => t + s.pl[p].inv, 0); v.max = maxInv(s);
    for (const p of s.order) if (p !== me) { const q = v.pl[p], open = (s.phase === 'show' || s.done) && !s.res.solo && !q.fold; if (!open) { q.nums = q.nums.map(c => c.h ? { h: 1 } : c); q.sub = !!q.sub; q.hi = q.lo = null; q.decl = q.decl ? 1 : null; delete q.vh; delete q.vl; } }
    return v;
  }
};

/* ---------- NUMERO SEGRETO ---------- */
const CL = { sum: (a, b) => a + b, diff: (a, b) => Math.abs(a - b), prod: (a, b) => a * b % 100, div: (a, b) => Math.floor(a / b) };
const segreto = {
  name: 'Numero segreto', min: 3, max: 8, CL,
  init(ids, opt) {
    const s = base('segreto', ids, opt), n = shuffle(Array.from({ length: 100 }, (_, i) => i + 1));
    s.num = {}; s.cards = {}; s.ch = {}; s.gs = {}; s.clues = []; s.visits = []; s.round = 1; s.rounds = Math.min(7, Math.max(5, ids.length));
    s.order.forEach((p, i) => { s.num[p] = n[i]; s.cards[p] = { sum: 2, diff: 2, prod: 2, div: 2 }; }); s.phase = 'visit'; time(s, 240); return s;
  },
  pending: s => s.phase === 'visit' ? s.order.filter(p => !s.ch[p]) : s.phase === 'guess' ? s.order.filter(p => !s.gs[p]) : [],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Hai già scelto: aspetta gli altri';
    if (s.phase === 'visit') {
      if (a.t === 'pass') s.ch[p] = { no: 1 };
      else { if (a.t !== 'visit' || a.to === p || !s.order.includes(a.to) || !Object.hasOwn(CL, a.c)) return 'Scegli chi visitare e con quale carta'; if (!s.cards[p][a.c]) return 'Carta finita'; s.ch[p] = { to: a.to, c: a.c }; }
      if (this.pending(s).length) return;
      s.visits = [];
      for (const q of s.order) { const c = s.ch[q]; if (c.no) continue; s.cards[q][c.c]--; s.clues.push({ r: s.round, a: q, b: c.to, c: c.c, v: CL[c.c](s.num[q], s.num[c.to]) }); s.visits.push([q, c.to]); }
      s.ch = {}; if (++s.round > s.rounds) { s.round = s.rounds; s.phase = 'guess'; time(s, 300); } else time(s, 240); return;
    }
    if (a.t !== 'guess' || !a.g) return 'Mossa non valida';
    const g = {}; for (const q of s.order) { const x = +a.g[q]; g[q] = Number.isInteger(x) && x > 0 && x < 101 ? x : 0; } s.gs[p] = g;
    if (this.pending(s).length) return;
    s.score = {}; for (const q of s.order) s.score[q] = s.order.reduce((t, o) => t + (o === q ? (s.gs[q][q] === s.num[q] ? 3 : 0) : (s.gs[q][o] === s.num[o] ? 2 : 0) + (s.gs[o][q] !== s.num[q] ? 1 : 0)), 0);
    finish(s, s.order.slice().sort((x, y) => s.score[y] - s.score[x] || (s.gs[y][y] === s.num[y]) - (s.gs[x][x] === s.num[x])));
  },
  auto(s, p, bot) {
    if (!bot) return this.act(s, p, s.phase === 'visit' ? { t: 'pass' } : { t: 'guess', g: {} });
    if (s.phase === 'visit') return this.act(s, p, { t: 'visit', to: pick(s.order.filter(q => q !== p)), c: pick(Object.keys(CL).filter(c => s.cards[p][c])) });
    const mine = s.clues.filter(c => c.a === p || c.b === p), can = (x, q) => { const o = []; for (let y = 1; y <= 100; y++) if (y !== x && mine.every(c => (c.a !== q && c.b !== q) || CL[c.c](c.a === p ? x : y, c.a === p ? y : x) === c.v)) o.push(y); return o; };
    const ok = []; for (let x = 1; x <= 100; x++) { const m = s.order.filter(q => q !== p).map(q => can(x, q)); if (m.every(l => l.length)) ok.push([x, m]); }
    const c = pick(ok), g = { [p]: c[0] }; s.order.filter(q => q !== p).forEach((q, i) => g[q] = pick(c[1][i])); return this.act(s, p, { t: 'guess', g });
  },
  view(s, me) {
    const v = strip(s); v.clues = s.done ? [] : s.clues.filter(c => c.a === me || c.b === me); v.cards = s.cards[me] || {}; v.mine = s.ch[me] || null; v.ready = s.order.filter(p => !this.pending(s).includes(p));
    if (!s.done) { delete v.num; delete v.gs; } delete v.ch; return v;
  }
};

/* ---------- CORSA DELLE REGOLE ---------- */
const COND = { d1: ['tiro 1', 2], d2: ['tiro 2', 1], d3: ['tiro 3', 1], pass: ['supero qualcuno', 2], last: ['inizio il turno da ultimo', 2], five: ['finisco su un multiplo di 5', 1], same: ['finisco su una casella occupata', 1], jail: ['vengo arrestato', 1], esc: ['tiro «evasione» da libero', 1], over: ['un altro mi supera', 3] };
const EFF = { a2: ['avanzo di 2', 1], card: ['prendo una carta evasione', 1], a4: ['avanzo di 4', 2], again: ['tiro ancora', 2], back: ['tutti gli altri arretrano di 1', 2], lead: ['chi è in testa arretra di 3', 2], a6: ['avanzo di 6', 3], swap: ['scambio posto con chi mi precede', 3], arrest: ['chi è in testa va in prigione', 3] };
const GROUP = { none: 'nessuna regola comune', die: 'dado speciale 1-2-2-3-3-3 per tutti', nojail: 'la prigione è chiusa', dbl: 'i passi del dado valgono doppio', last: 'chi è ultimo fa 2 passi in più' };
const LEN = 24, OFF = [4, 9, 14, 19];
const corsa = {
  name: 'Corsa delle regole', min: 2, max: 8, COND, EFF, GROUP, LEN, OFF,
  cost: r => COND[r.c][1] + EFF[r.e][1],
  init(ids, opt) { const s = base('corsa', ids, opt); s.phase = 'setup'; s.rules = {}; s.pos = {}; s.jail = {}; s.cards = {}; ids.forEach(p => { s.pos[p] = 0; s.jail[p] = 0; s.cards[p] = 0; }); s.group = 'none'; s.fin = []; s.t = 0; s.n = 0; s.last = null; time(s, 180); return s; },
  pending: s => s.done ? [] : s.phase === 'setup' ? s.order.filter(p => !s.rules[p]) : [s.order[s.t]],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Non è il tuo turno';
    if (s.phase === 'setup') {
      const r = a.r; if (!Array.isArray(r) || r.length !== 2 || r.some(x => !x || !Object.hasOwn(COND, x.c) || !Object.hasOwn(EFF, x.e))) return 'Scrivi due regole complete';
      if (r.some(x => this.cost(x) > 4)) return 'Una regola è troppo potente (massimo 4 punti)'; if (r[0].c === r[1].c) return 'Usa due condizioni diverse';
      s.rules[p] = r.map(x => ({ c: x.c, e: x.e })); if (this.pending(s).length) return;
      const w = p => s.rules[p].reduce((t, r) => t + this.cost(r), 0); s.order = shuffle(s.order).sort((x, y) => w(x) - w(y)); s.phase = 'roll'; s.t = 0; this.begin(s); return;
    }
    if (s.phase === 'office') {
      s.off = true;
      if (a.o === 'card') { s.cards[p]++; log(s, nm(s, p) + ' prende una carta evasione'); return this.next(s); }
      if (a.o === 'again') { s.phase = 'roll'; time(s, 45); log(s, nm(s, p) + ' tira ancora'); return; }
      if (a.o === 'group' && Object.hasOwn(GROUP, a.g)) { s.group = a.g; if (a.g === 'nojail') for (const q of s.order) s.jail[q] = 0; log(s, 'Regola comune: ' + GROUP[a.g]); return this.next(s); }
      return 'Scegli un’opzione';
    }
    if (a.t !== 'roll') return 'Mossa non valida';
    this.roll(s, p, a.card);
  },
  live: s => s.order.filter(p => !s.fin.includes(p)),
  begin(s) { s.again = false; s.off = false; const p = s.order[s.t], l = this.live(s).map(q => s.pos[q]); s.wasLast = s.pos[p] === Math.min(...l) && Math.max(...l) > s.pos[p]; time(s, 45); },
  next(s) {
    const l = this.live(s);
    if (s.fin.length >= Math.ceil(s.order.length / 2) || l.length < 2 || ++s.n > s.order.length * 45) return finish(s, [...s.fin, ...l.sort((a, b) => s.pos[b] - s.pos[a])]);
    do s.t = (s.t + 1) % s.order.length; while (s.fin.includes(s.order[s.t])); s.phase = 'roll'; this.begin(s);
  },
  roll(s, p, card) {
    const tx = [], N = q => nm(s, q);
    if (s.jail[p] && card && s.cards[p]) { s.cards[p]--; s.jail[p] = 0; tx.push('usa una carta evasione'); }
    const f = pick(s.group === 'die' ? [1, 2, 2, 3, 3, 3] : [1, 1, 2, 3, 'P', 'E']), ev = [], over = [], p0 = s.pos[p]; let again = false;
    const done = () => { s.last = { p, f, tx, n: s.n + '-' + Math.random() }; log(s, N(p) + ': ' + tx.join(', ')); };
    if (s.jail[p]) {
      if (f === 'E' || (s.group === 'die' && f === 3) || s.jail[p] >= 3) { s.jail[p] = 0; tx.push('esce di prigione'); } else { s.jail[p]++; tx.push('resta in prigione'); }
      done(); return this.next(s);
    }
    if (s.wasLast && !s.again && !s.off) ev.push('last');
    if (f === 'P') { if (s.group === 'nojail') tx.push('prigione chiusa, resta fermo'); else { s.jail[p] = 1; ev.push('jail'); tx.push('va in prigione'); } }
    else if (f === 'E') { ev.push('esc'); tx.push('tira evasione, resta fermo'); }
    else {
      const k = f * (s.group === 'dbl' ? 2 : 1) + (s.group === 'last' && s.wasLast ? 2 : 0); s.pos[p] = Math.min(LEN, p0 + k); ev.push('d' + f); tx.push('avanza di ' + k);
      for (const q of this.live(s)) if (q !== p && s.pos[q] > p0 && s.pos[q] < s.pos[p]) over.push(q);
      if (over.length) ev.push('pass'); if (s.pos[p] % 5 === 0) ev.push('five'); if (s.pos[p] < LEN && this.live(s).some(q => q !== p && s.pos[q] === s.pos[p])) ev.push('same');
    }
    const run = (q, e) => {
      const ot = this.live(s).filter(o => o !== q && s.pos[o] < LEN), hd = ot.filter(o => s.pos[o] > 0).sort((a, b) => s.pos[b] - s.pos[a])[0];
      if (e[0] === 'a') { if (e === 'again') { if (q === p && !s.again) again = true; else return; } else if (e === 'arrest') { if (!hd || s.group === 'nojail') return; if (s.jail[hd]) return; s.jail[hd] = 1; tx.push(N(hd) + ' va in prigione'); return; } else s.pos[q] = Math.min(LEN, s.pos[q] + +e[1]); }
      else if (e === 'card') s.cards[q]++;
      else if (e === 'back') ot.forEach(o => s.pos[o] = Math.max(0, s.pos[o] - 1));
      else if (e === 'lead') { if (!hd || s.pos[hd] < s.pos[q]) return; s.pos[hd] = Math.max(0, s.pos[hd] - 3); }
      else if (e === 'swap') { const a = ot.filter(o => s.pos[o] > s.pos[q]).sort((x, y) => s.pos[x] - s.pos[y])[0]; if (!a) return; [s.pos[a], s.pos[q]] = [s.pos[q], s.pos[a]]; }
      tx.push('regola di ' + N(q) + ': ' + EFF[e][0]);
    };
    for (const r of s.rules[p]) if (ev.includes(r.c)) run(p, r.e);
    for (const q of over) for (const r of s.rules[q]) if (r.c === 'over') run(q, r.e);
    for (const q of [p, ...this.live(s).filter(q => q !== p)]) if (s.pos[q] >= LEN && !s.fin.includes(q)) { s.fin.push(q); tx.push(N(q) + ' arriva al traguardo'); }
    done();
    if (s.fin.includes(p) || s.fin.length >= Math.ceil(s.order.length / 2)) return this.next(s);
    if (!s.jail[p] && !s.off && s.pos[p] !== p0 && OFF.includes(s.pos[p])) { s.phase = 'office'; if (again) s.again = true; time(s, 45); return; }
    if (again && !s.jail[p]) { s.again = true; s.phase = 'roll'; time(s, 45); return; }
    this.next(s);
  },
  auto(s, p) {
    if (s.phase === 'setup') { const all = []; for (const c in COND) for (const e in EFF) if (this.cost({ c, e }) <= 4 && this.cost({ c, e }) > 2) all.push({ c, e }); const a = pick(all); return this.act(s, p, { r: [a, pick(all.filter(x => x.c !== a.c))] }); }
    if (s.phase === 'office') return this.act(s, p, Math.random() < .3 ? { o: 'group', g: pick(['die', 'nojail', 'dbl', 'last']) } : { o: 'again' });
    return this.act(s, p, { t: 'roll', card: true });
  },
  view(s, me) { const v = strip(s); if (s.phase === 'setup') { v.ready = Object.keys(s.rules); v.rules = s.rules[me] ? { [me]: s.rules[me] } : {}; } return v; }
};
root.Giochi = { prato, altobasso, segreto, corsa, util: { cellsOf, place, nb, square, R, pick, shuffle, time, nm, log, base, finish, strip, from } };
})(typeof window === 'undefined' ? globalThis : window);
