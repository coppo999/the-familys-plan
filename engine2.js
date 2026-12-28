// Secondo gruppo di giochi. Stessa forma di engine.js; auto() può rispondere 'wait' (il giocatore automatico sta pensando).
(function (root) {
const G = root.Giochi, { R, pick, shuffle, time, nm, log, base, finish, strip, from } = G.util;
const by = f => (a, b) => f(b) - f(a), sum = a => a.reduce((x, y) => x + y, 0), idx = n => Array.from({ length: n }, (_, i) => i);
const combos = (a, k) => k ? a.flatMap((x, i) => combos(a.slice(i + 1), k - 1).map(c => [x, ...c])) : [[]];
const cyc = (o, i) => [...o.slice(i % o.length), ...o.slice(0, i % o.length)];
const isBot = (s, p) => !!(s.opt.bots && s.opt.bots.includes(p));
const lex = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (b[i] ?? -99) - (a[i] ?? -99); if (Math.abs(d) > 1e-9) return d; } return 0; };
const okAll = s => s.order.filter(p => !s.ok[p]);
const show = (s, sec) => { s.phase = 'show'; s.ok = {}; time(s, sec || 60); };

/* ---------- puntate comuni: tetto = gettoni di chi ne ha meno ---------- */
const alive = s => s.order.filter(p => s.pl[p].chips > 0), inn = s => s.order.filter(p => s.pl[p].in && !s.pl[p].fold);
const pay = (s, p, x) => { const q = s.pl[p]; x = Math.min(x, q.chips); q.chips -= x; q.inv += x; s.pot += x; };
const mx = s => Math.max(0, ...s.order.map(p => s.pl[p].in ? s.pl[p].inv : 0));
const newHand = (s, ante) => {
  s.hand++; s.pot = 0; s.res = null; const a = alive(s); s.cap = Math.min(...a.map(p => s.pl[p].chips));
  s.lead = (s.lead + 1) % s.order.length; while (!a.includes(s.order[s.lead])) s.lead = (s.lead + 1) % s.order.length;
  for (const p of s.order) { const q = s.pl[p]; Object.assign(q, { in: a.includes(p), fold: false, inv: 0, last: '', c: [] }); if (q.in) pay(s, p, Math.min(ante, s.cap)); }
};
const startBet = (s, ph, must) => { s.phase = ph; s.must = must; for (const p of s.order) s.pl[p].last = s.pl[p].fold ? 'Lascia' : ''; s.act = mx(s) >= s.cap ? [] : cyc(s.order, s.lead).filter(p => inn(s).includes(p)); time(s, 45); return !s.act.length; };
// torna true quando il giro di puntate è finito, oppure una stringa d'errore
const bet = (s, p, a) => {
  const q = s.pl[p], need = mx(s) - q.inv;
  if (a.t === 'fold') { q.fold = true; q.last = 'Lascia'; s.act.shift(); }
  else if (a.t === 'call') { if (!need && s.must) return 'Qui non si può passare: punta o lascia'; pay(s, p, need); q.last = need ? 'Vede' : 'Passa'; s.act.shift(); }
  else if (a.t === 'raise') { const x = a.x | 0; if (x < 1 || mx(s) + x > s.cap) return 'Oltre il tetto della mano (' + s.cap + ')'; pay(s, p, need + x); q.last = 'Rilancia di ' + x; s.must = false; s.act = from(s, p).filter(o => inn(s).includes(o)); }
  else return 'Mossa non valida';
  log(s, nm(s, p) + ': ' + q.last.toLowerCase()); time(s, 45); if (inn(s).length === 1) s.act = []; return !s.act.length;
};
const autoBet = (g, s, p, bot, q) => {
  const need = mx(s) - s.pl[p].inv; if (!bot) return g.act(s, p, { t: need || s.must ? 'fold' : 'call' });
  if (need > 2 && Math.random() > q + .15) return g.act(s, p, { t: 'fold' });
  if (s.must && !need) return g.act(s, p, Math.random() < .12 ? { t: 'fold' } : { t: 'raise', x: 1 });
  if (need < 3 && mx(s) + 2 <= s.cap && Math.random() < q * .4) return g.act(s, p, { t: 'raise', x: 1 + R(2) });
  return g.act(s, p, { t: 'call' });
};
const split = (s, w) => { const win = {}; w.forEach((p, i) => { const x = Math.floor(s.pot / w.length) + (i < s.pot % w.length ? 1 : 0); s.pl[p].chips += x; win[p] = x; }); s.res = { win, solo: inn(s).length === 1 }; log(s, 'Mano ' + s.hand + ': ' + Object.entries(win).map(([p, x]) => nm(s, p) + ' +' + x).join(', ')); show(s); };
const chipsEnd = s => { for (const p of s.order) if (!s.pl[p].chips && !s.pl[p].dead) s.pl[p].dead = s.hand; if (alive(s).length < 2 || s.hand >= s.hands) { finish(s, s.order.slice().sort((a, b) => s.pl[b].chips - s.pl[a].chips || (s.pl[b].dead || 0) - (s.pl[a].dead || 0))); return true; } };
const openShow = s => (s.phase === 'show' || s.done) && s.res && !s.res.solo;

/* ---------- TOGLINE UNO ---------- */
G.togli = {
  name: 'Togline uno', min: 3, max: 8,
  init(ids, o) { const s = base('togli', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { h: idx(8).map(i => i + 1), hold: 0, pts: 0, tok: 0 }); s.round = 1; s.rounds = 12; s.sel = {}; s.ch = {}; s.last = null; s.phase = 'two'; time(s, 60); return s; },
  pending: s => s.phase === 'two' ? s.order.filter(p => !s.sel[p]) : s.phase === 'one' ? s.order.filter(p => !(p in s.ch)) : [],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Hai già scelto'; const q = s.pl[p];
    if (s.phase === 'two') { const c = a.c; if (!Array.isArray(c) || c.length !== 2 || c[0] === c[1] || c.some(x => !q.h.includes(x) || x === q.hold)) return 'Scegli due carte diverse'; s.sel[p] = [c[0], c[1]]; if (!this.pending(s).length) { s.phase = 'one'; time(s, 45); } return; }
    if (a.i !== 0 && a.i !== 1) return 'Scegli una delle due'; s.ch[p] = a.i; if (this.pending(s).length) return;
    const u = s.order.map(p => s.sel[p][s.ch[p]]), ok = u.filter(x => u.indexOf(x) === u.lastIndexOf(x)), m = ok.length ? Math.min(...ok) : 0, w = m ? s.order[u.indexOf(m)] : null;
    s.last = { w, m, v: s.order.map((p, i) => [p, s.sel[p], u[i]]) }; if (w) { s.pl[w].pts += m; s.pl[w].tok++; s.pl[w].at = s.round; }
    s.order.forEach((p, i) => { const q = s.pl[p]; q.h = q.h.filter(x => x !== u[i]); q.hold = s.sel[p][1 - s.ch[p]]; }); log(s, w ? nm(s, w) + ' vince il giro ' + s.round + ' con ' + m : 'Giro ' + s.round + ': nessun numero unico');
    s.sel = {}; s.ch = {}; const T = p => s.pl[p].pts + s.pl[p].tok; if (++s.round > s.rounds) { s.round = s.rounds; return finish(s, s.order.slice().sort((a, b) => T(b) - T(a) || s.pl[b].tok - s.pl[a].tok || (s.pl[b].at || 0) - (s.pl[a].at || 0))); }
    if (s.round === 7) s.order.forEach(p => { s.pl[p].h = idx(8).map(i => i + 1); s.pl[p].hold = 0; }); s.phase = 'two'; time(s, 60);
  },
  auto(s, p) { const q = s.pl[p]; return this.act(s, p, s.phase === 'two' ? { c: shuffle(q.h.filter(x => x !== q.hold)).slice(0, 2) } : { i: R(2) }); },
  view(s, me) { const v = strip(s); if (s.phase === 'two') v.sel = s.sel[me] ? { [me]: s.sel[me] } : {}; v.ready = s.order.filter(p => !this.pending(s).includes(p)); delete v.ch; return v; }
};

/* ---------- TRE DADI ---------- */
const PR = { zero: ['Zero', x => x === 0], min: ['Poco, sotto 7', x => x > 0 && x < 7], more: ['Da 7 a 10', x => x >= 7 && x <= 10], max: ['Oltre 10', x => x > 10] };
const tri = v => { const a = v.slice().sort((x, y) => y - x); if (a[0] === a[2]) return [3, a[0]]; if (a[0] === a[1] + 1 && a[1] === a[2] + 1) return [2, a[0]]; if (a[0] === a[1] || a[1] === a[2]) return [1, a[1], a[0] === a[1] ? a[2] : a[0]]; return [0, ...a]; };
G.dadi = {
  name: 'Tre dadi', min: 2, max: 8, PR, tri,
  init(ids, o) { const s = base('dadi', ids, o); s.tot = {}; ids.forEach(p => s.tot[p] = 0); s.round = 0; s.rounds = 4; this.deal(s); return s; },
  deal(s) { s.round++; s.d = {}; s.used = {}; s.pred = {}; s.rp = {}; s.order.forEach(p => { s.d[p] = idx(11).map(() => 1 + R(6)); s.used[p] = []; s.rp[p] = 0; }); s.k = 0; s.sub = {}; s.old = []; s.lead = (s.round - 1) % s.order.length; s.phase = 'pred'; time(s, 90); },
  pending(s) { return s.phase === 'pred' ? s.order.filter(p => !s.pred[p]) : s.phase === 'sub' ? [cyc(s.order, s.lead).find(p => !s.sub[p])] : s.phase === 'show' ? okAll(s) : []; },
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta il tuo momento';
    if (s.phase === 'pred') { if (!Object.hasOwn(PR, a.d)) return 'Scegli una previsione'; s.pred[p] = a.d; if (!this.pending(s).length) { s.phase = 'sub'; time(s, 60); } return; }
    if (s.phase === 'show') { s.ok[p] = 1; if (!okAll(s).length) { if (s.round >= s.rounds) return finish(s, s.order.slice().sort(by(x => s.tot[x]))); this.deal(s); } return; }
    const c = a.c; if (!Array.isArray(c) || new Set(c).size !== 3 || c.length !== 3 || c.some(i => !(i in s.d[p]) || !Number.isInteger(i) || s.used[p].includes(i))) return 'Scegli tre dadi disponibili';
    s.sub[p] = c; s.used[p].push(...c); time(s, 60); if (s.order.some(q => !s.sub[q])) return;
    const r = s.order.map(q => [q, tri(s.sub[q].map(i => s.d[q][i]))]).sort((a, b) => lex(a[1], b[1])), P = [6, 3, 1]; let i = 0; const line = [];
    while (i < r.length) { let j = i; while (j < r.length && !lex(r[i][1], r[j][1])) j++; const x = sum(idx(j - i).map(k => P[i + k] || 0)) / (j - i); for (let k = i; k < j; k++) { s.rp[r[k][0]] += x; line.push([r[k][0], s.sub[r[k][0]].map(z => s.d[r[k][0]][z]), x]); } i = j; }
    s.old.push(line); s.lead = s.order.indexOf(r[0][0]); s.sub = {}; if (++s.k < 3) return;
    s.end = s.order.map(q => { const x = s.rp[q], ok = PR[s.pred[q]][1](x), t = ok ? (s.pred[q] === 'zero' ? 40 : x * 2) : x; s.tot[q] += t; return [q, x, s.pred[q], ok, t]; }); show(s);
  },
  auto(s, p) { if (s.phase === 'show') return this.act(s, p, {}); if (s.phase === 'pred') return this.act(s, p, { d: pick(['zero', 'min', 'more', 'max']) }); const c = combos(idx(11).filter(i => !s.used[p].includes(i)), 3).sort((a, b) => lex(tri(a.map(i => s.d[p][i])), tri(b.map(i => s.d[p][i])))); return this.act(s, p, { c: s.pred[p] === 'zero' ? c[c.length - 1] : s.pred[p] === 'max' ? c[0] : c[R(Math.ceil(c.length / 3))] }); },
  view(s, me) { const v = strip(s); for (const p of s.order) if (p !== me) { v.d[p] = v.d[p].map((x, i) => i > 8 ? 0 : x); if (s.phase !== 'show' && v.pred[p]) v.pred[p] = 1; } return v; }
};

/* ---------- MANCALA IN EQUILIBRIO ---------- */
const DISH = [...'nrbgrbgarbgrbg'.replace('a', 'w')]; // n = diavolo, w = angelo
G.mancala = {
  name: 'Equilibrio', min: 2, max: 8, DISH, tot: c => Math.min(...c) - (Math.max(...c) - Math.min(...c)),
  init(ids, o) { const s = base('mancala', ids, o); s.b = DISH.map(() => []); s.c = {}; ids.forEach(p => s.c[p] = [0, 0, 0]); s.per = ids.length < 4 ? 5 : 4; s.goal = 20; s.n = 0; s.phase = 'set'; time(s, 40); return s; },
  pending(s) { if (s.done) return []; const n = s.order.length; if (s.phase === 'set') { const r = (s.n / n) | 0; return [s.order[r % 2 ? n - 1 - s.n % n : s.n % n]]; } return [s.order[s.t]]; },
  act(s, p, a) {
    if (this.pending(s)[0] !== p) return 'Non è il tuo turno'; const i = a.i | 0, me = s.order.indexOf(p); if (!s.b[i]) return 'Scegli un piatto';
    if (s.phase === 'set') { if ('nw'.includes(DISH[i])) return 'All’inizio solo piatti colorati'; if (s.b[i].filter(x => x === me).length > 1) return 'Massimo 2 tue pedine per piatto'; s.b[i].push(me); time(s, 40); if (++s.n >= s.order.length * s.per) { s.phase = 'play'; s.t = 0; s.mv = 0; time(s, 60); } return; }
    if (!s.b[i].includes(me)) return 'Scegli un piatto con una tua pedina'; const o = s.order.indexOf(a.last); if (!s.b[i].includes(o)) return 'Scegli di chi è l’ultima pedina';
    const h = s.b[i]; s.b[i] = []; h.splice(h.indexOf(o), 1); h.push(o); h.forEach((x, k) => s.b[(i + k + 1) % DISH.length].push(x));
    const e = (i + h.length) % DISH.length, n = s.b[e].length, c = s.c[s.order[o]], k = DISH[e] === 'w' ? c.indexOf(Math.min(...c)) : DISH[e] === 'n' ? c.indexOf(Math.max(...c)) : 'rbg'.indexOf(DISH[e]);
    c[k] += n; s.last = e; log(s, nm(s, p) + ' semina: ' + n + (n > 1 ? ' punti ' : ' punto ') + ['rosso', 'blu', 'verde'][k] + ' a ' + nm(s, s.order[o]));
    if (Object.values(s.c).some(c => c.some(x => x >= s.goal)) || ++s.mv > 240) return finish(s, s.order.slice().sort((a, b) => this.tot(s.c[b]) - this.tot(s.c[a]) || sum(s.c[b]) - sum(s.c[a])));
    s.t = (s.t + 1) % s.order.length; time(s, 60);
  },
  auto(s, p, bot) {
    const me = s.order.indexOf(p); if (s.phase === 'set') return this.act(s, p, { i: pick(idx(DISH.length).filter(i => !'nw'.includes(DISH[i]) && s.b[i].filter(x => x === me).length < 2)) });
    const m = idx(DISH.length).filter(i => s.b[i].includes(me)).map(i => { const e = (i + s.b[i].length) % DISH.length, c = s.c[p].slice(), n = s.b[e].length + 1, k = DISH[e] === 'w' ? c.indexOf(Math.min(...c)) : DISH[e] === 'n' ? c.indexOf(Math.max(...c)) : 'rbg'.indexOf(DISH[e]); c[k] += n; return [i, this.tot(c) * 2 + sum(c) + Math.random()]; }).sort((a, b) => b[1] - a[1]); return this.act(s, p, { i: m[0][0], last: p });
  }, view: s => strip(s)
};

/* ---------- DUBBIO E SCOMMESSA ---------- */
G.dubbio = {
  name: 'Dubbio e scommessa', min: 2, max: 8, CN(n, c) { return n === 1 ? ['rossa', 'gialla', 'verde', 'blu', 'viola'][c] : this.C[c]; }, C: ['rosse', 'gialle', 'verdi', 'blu', 'viola', 'arcobaleno'],
  init(ids, o) { const s = base('dubbio', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { sl: ids.length < 5 ? 4 : 3, chips: 12, c: [] }); s.round = 0; s.rounds = 12; s.t = 0; this.deal(s); return s; },
  live: s => s.order.filter(p => s.pl[p].sl > 0),
  deal(s) { s.round++; const d = shuffle(idx(60).map(i => i % 6)); s.tot = 0; for (const p of s.order) { s.pl[p].c = d.splice(0, s.pl[p].sl); s.tot += s.pl[p].sl; } s.bid = null; s.res = null; s.duel = null; while (!s.pl[s.order[s.t]].sl) s.t = (s.t + 1) % s.order.length; s.phase = 'decl'; time(s, 90); },
  pending(s) { return s.phase === 'decl' ? [s.order[s.t]] : s.phase === 'duel' ? [s.duel.w] : s.phase === 'show' ? okAll(s) : []; },
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Non è il tuo turno'; const q = s.pl[p];
    if (s.phase === 'show') { s.ok[p] = 1; if (okAll(s).length) return; const l = this.live(s); if (l.length < 2 || s.round >= s.rounds) return finish(s, s.order.slice().sort((a, b) => s.pl[b].sl - s.pl[a].sl || s.pl[b].chips - s.pl[a].chips || (s.pl[b].out || 0) - (s.pl[a].out || 0))); return this.deal(s); }
    if (s.phase === 'decl') {
      if (a.t === 'bid') {
        const n = a.n | 0, c = a.c | 0, x = a.x | 0; if (c < 0 || c > 4 || n < 1 || n > s.tot) return 'Dichiarazione non valida'; if (s.bid && n <= s.bid.n) return 'Devi dichiarare più di ' + s.bid.n; if (x > q.chips || x < Math.min(1, q.chips)) return 'Puntata non valida';
        s.bid = { p, c, n, x }; log(s, nm(s, p) + ': almeno ' + n + ' ' + this.CN(n, c) + ', punta ' + x); do s.t = (s.t + 1) % s.order.length; while (!s.pl[s.order[s.t]].sl); time(s, 90); return;
      }
      if (a.t === 'doubt' && s.bid) { const o = s.pl[s.bid.p], cap = Math.min(q.chips, o.chips); s.duel = { d: p, cap, a: Math.min(s.bid.x, cap), b: 0, w: p }; s.phase = 'duel'; log(s, nm(s, p) + ' dubita'); return this.act(s, p, a.x > 0 ? { t: 'raise', x: a.x } : { t: 'call' }); }
      return 'Dichiara o dubita';
    }
    const D = s.duel, mine = p === D.d ? 'b' : 'a', ot = mine === 'a' ? 'b' : 'a';
    if (a.t === 'fold') return this.close(s, p, false);
    if (a.t === 'raise') { const x = Math.min(D.cap, D[ot] + (a.x | 0)); if (x <= D[ot]) { D[mine] = D[ot]; return this.close(s, null, true); } D[mine] = x; D.w = p === D.d ? s.bid.p : D.d; log(s, nm(s, p) + ' rilancia a ' + x); time(s, 45); return; }
    if (a.t === 'call') { D[mine] = D[ot]; return this.close(s, null, true); } return 'Mossa non valida';
  },
  close(s, fold, open) {
    const D = s.duel, k = sum(s.order.map(p => s.pl[p].c.filter(c => c === s.bid.c || c === 5).length)), L = fold || (k >= s.bid.n ? D.d : s.bid.p), W = L === D.d ? s.bid.p : D.d, x = L === D.d ? D.b : D.a;
    s.pl[L].chips -= x; s.pl[W].chips += x; s.pl[L].sl--; if (!s.pl[L].sl) s.pl[L].out = s.round; s.res = { L, W, x, k: open ? k : null }; log(s, nm(s, L) + ' perde ' + x + (x === 1 ? ' gettone' : ' gettoni') + ' e una casella'); s.t = s.order.indexOf(L); show(s);
  },
  auto(s, p, bot) {
    if (s.phase === 'show') return this.act(s, p, {}); if (s.phase === 'duel') return this.act(s, p, { t: 'call' });
    const q = s.pl[p], est = c => q.c.filter(x => x === c || x === 5).length + (s.tot - q.sl) / 3; if (s.bid && (s.bid.n >= s.tot || s.bid.n > est(s.bid.c) - .3 + Math.random())) return this.act(s, p, { t: 'doubt', x: 0 });
    const c = idx(5).sort(by(est))[0]; return this.act(s, p, { t: 'bid', c, n: s.bid ? s.bid.n + 1 : Math.max(1, Math.floor(est(c)) - 1), x: Math.min(1, q.chips) });
  },
  view(s, me) { const v = strip(s); if (!(s.res && s.res.k !== null)) for (const p of s.order) if (p !== me) v.pl[p].c = v.pl[p].c.map(() => -1); return v; }
};

/* ---------- PIRAMIDE ed ESAGONO: si risponde quando si vuole ---------- */
const val3 = (c, C) => { const [a, b, d] = c.map(i => C[i]), f = (x, o, y) => o === '+' ? x + y : o === '-' ? x - y : o === '*' ? x * y : x / y, hi = o => o === '*' || o === '/'; return hi(d.o) && !hi(b.o) ? f(a.n, b.o, f(b.n, d.o, d.n)) : f(f(a.n, b.o, b.n), d.o, d.n); };
const HEX = []; [3, 4, 5, 4, 3].forEach((n, r) => { for (let i = 0; i < n; i++) HEX.push([Math.max(-2, -r) + i, r - 2]); });
const LINES = []; HEX.forEach(([q, r]) => [[1, 0], [0, 1], [1, -1]].forEach(([a, b]) => { const l = [0, 1, 2].map(k => HEX.findIndex(h => h[0] === q + a * k && h[1] === r + b * k)); if (!l.includes(-1)) LINES.push(l); }));
const quiz = (id, name, hex) => ({
  name, min: 2, max: 8, hex, HEX,
  init(ids, o) { const s = base(id, ids, o); s.sc = {}; ids.forEach(p => s.sc[p] = 0); s.round = 0; s.rounds = 5; this.deal(s); return s; },
  deal(s) {
    s.round++; s.found = []; s.skip = {}; s.no = {};
    if (hex) { s.C = shuffle(idx(19).map(i => i + 1)); const t = LINES.map(l => sum(l.map(i => s.C[i]))), n = x => t.filter(y => y === x).length; s.T = pick(t.filter(x => n(x) >= 2).concat(t.slice(0, 1))); s.sol = LINES.filter((l, i) => t[i] === s.T); s.phase = 'mem'; time(s, 35); return; }
    for (; ;) { s.C = idx(10).map(() => ({ o: pick(['+', '+', '-', '-', '*', '/']), n: 1 + R(9) })); const m = {}; for (const a of idx(10)) for (const b of idx(10)) for (const c of idx(10)) if (a !== b && b !== c && a !== c) { const v = val3([a, b, c], s.C); if (Math.abs(v - Math.round(v)) < 1e-9 && v > 0 && v < 60) (m[Math.round(v)] = m[Math.round(v)] || []).push([a, b, c]); } const k = Object.keys(m).filter(x => m[x].length > 2 && m[x].length < 8); if (k.length) { s.T = +pick(k); s.sol = m[s.T]; break; } }
    s.phase = 'find'; time(s, 120);
  },
  pending: s => s.phase === 'show' ? okAll(s) : s.done ? [] : s.order.filter(p => !s.skip[p]),
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta gli altri';
    if (s.phase === 'show') { s.ok[p] = 1; if (!okAll(s).length) { if (s.round >= s.rounds) return finish(s, s.order.slice().sort(by(x => s.sc[x]))); this.deal(s); } return; }
    if (a.t === 'skip') { s.skip[p] = 1; if (this.pending(s).length) return; if (s.phase === 'mem') { s.phase = 'find'; s.skip = {}; time(s, 100); } else show(s); return; }
    if (s.phase !== 'find' || !Array.isArray(a.c) || a.c.length !== 3) return 'Scegli tre caselle';
    const k = c => hex ? c.slice().sort((x, y) => x - y).join() : c.join(), hit = s.sol.find(l => k(l) === k(a.c));
    if (!hit || s.found.some(f => k(f.c) === k(a.c))) { s.sc[p]--; log(s, nm(s, p) + (hit ? ': risposta già data, −1' : ': sbagliato, −1')); s.no[p] = (s.no[p] || 0) + 1; return hit ? 'Già trovata: −1' : 'Non fa ' + s.T + ': −1'; }
    s.sc[p]++; s.found.push({ p, c: hit }); log(s, nm(s, p) + ': giusto, +1'); if (s.found.length === s.sol.length) show(s);
  },
  auto(s, p, bot) {
    if (s.phase === 'show') return this.act(s, p, {}); if (!bot || s.phase === 'mem' || !this.pending(s).some(q => !isBot(s, q))) return this.act(s, p, { t: 'skip' });
    if (Math.random() < .035) { const l = s.sol.filter(x => !s.found.some(f => f.c === x || String(f.c) === String(x))); if (l.length) return this.act(s, p, { c: pick(l) }); } return 'wait';
  },
  view(s) { const v = strip(s); v.left = s.sol.length - s.found.length; if (s.phase !== 'show') delete v.sol; if (hex && s.phase === 'find') { const see = s.found.flatMap(f => f.c); v.C = s.C.map((x, i) => see.includes(i) ? x : 0); } return v; }
});
G.piramide = quiz('piramide', 'Piramide di equazioni', false); G.piramide.val3 = val3; G.esagono = quiz('esagono', 'Esagono', true);

/* ---------- TREDICI PESANTE ---------- */
G.pesi = {
  name: 'Tredici pesante', min: 3, max: 8,
  init(ids, o) { const s = base('pesi', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { pen: 0 }); s.st = [[], [], []]; s.round = 1; s.rounds = ids.length < 5 ? 14 : 7; s.f = 0; this.kit(s); s.phase = 'sub'; s.sel = {}; time(s, 90); return s; },
  kit(s) { for (const p of s.order) Object.assign(s.pl[p], { c: idx(7), ch: [2, 2, 2, 1] }); },
  pending: s => s.done ? [] : s.phase === 'sub' ? s.order.filter(p => !s.sel[p]) : [s.q[0].p],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta il tuo momento'; const q = s.pl[p];
    if (s.phase === 'sub') {
      if (!q.c.includes(a.w) || !(q.ch[a.c] > 0)) return 'Scegli un peso e un colore'; s.sel[p] = { w: a.w, c: a.c }; if (this.pending(s).length) return;
      const o = cyc(s.order, s.f); for (const x of o) { const e = s.sel[x], k = s.pl[x]; k.c = k.c.filter(w => w !== e.w); k.ch[e.c]--; }
      s.q = o.map((x, i) => ({ p: x, ...s.sel[x], i })).sort((a, b) => (b.c === 3) - (a.c === 3) || b.w - a.w || a.i - b.i); s.late = []; s.phase = 'put'; time(s, 40); return;
    }
    const r = s.q[0]; if (a.t === 'pass') { if (r.z) return 'Hai già rimandato'; r.z = 1; s.q.shift(); s.late.unshift(r); }
    else {
      const t = r.c === 3 ? a.st : r.c; if (![0, 1, 2].includes(t)) return 'Scegli una bilancia'; s.q.shift(); const S = s.st[t];
      if (sum(S.map(x => x.w)) + r.w >= 13) { q.pen += S.length; q.at = s.round * 100 + 50 - s.q.length; s.f = s.order.indexOf(p); log(s, nm(s, p) + ' fa saltare la bilancia: ' + S.length + ' penalità'); s.st[t] = []; } s.st[t].push({ p, w: r.w }); s.lastPut = t;
    }
    if (!s.q.length) { s.q = s.late; s.late = []; } time(s, 40); if (s.q.length) return;
    if (++s.round > s.rounds) { s.round = s.rounds; return finish(s, s.order.slice().sort((a, b) => s.pl[a].pen - s.pl[b].pen || (s.pl[a].at || 0) - (s.pl[b].at || 0))); }
    if (s.round === 8) this.kit(s); s.phase = 'sub'; s.sel = {}; time(s, 90);
  },
  auto(s, p) {
    const q = s.pl[p]; if (s.phase === 'sub') return this.act(s, p, { w: pick(q.c), c: pick(idx(4).filter(i => q.ch[i])) });
    const r = s.q[0], bad = t => sum(s.st[t].map(x => x.w)) + r.w >= 13 ? s.st[t].length : 0, t = r.c === 3 ? idx(3).sort((a, b) => bad(a) - bad(b))[0] : r.c; return this.act(s, p, bad(t) && !r.z ? { t: 'pass' } : { t: 'put', st: t });
  },
  view(s, me) { const v = strip(s); if (s.phase === 'sub') v.sel = s.sel[me] ? { [me]: s.sel[me] } : {}; return v; }
};

/* ---------- CARTA O STO ---------- */
const lim = (s, p) => sum(s.pl[p].c);
G.sballo = {
  name: 'Carta o sto', min: 2, max: 8,
  init(ids, o) { const s = base('sballo', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { chips: 30 }); s.hand = 0; s.hands = 8; s.lead = -1; this.deal(s); return s; },
  deal(s) { newHand(s, 1 + ((s.hand / 4) | 0)); s.L = 5 + R(8); s.deck = shuffle([7, 6, 6, 5, 5, 5, 4, 4, 4, 4, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1]); for (const p of inn(s)) { s.pl[p].c = s.deck.splice(0, 3); s.pl[p].up = []; s.pl[p].stay = false; } s.phase = 'rev'; time(s, 45); },
  pending(s) { return s.phase === 'rev' ? inn(s).filter(p => !s.pl[p].up.length) : s.phase === 'b1' || s.phase === 'b2' ? s.act.slice(0, 1) : s.phase === 'hit' ? [s.turn] : s.phase === 'show' ? okAll(s) : []; },
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta il tuo momento'; const q = s.pl[p];
    if (s.phase === 'show') { s.ok[p] = 1; if (!okAll(s).length && !chipsEnd(s)) this.deal(s); return; }
    if (s.phase === 'rev') { if (![0, 1, 2].includes(a.i)) return 'Scegli la carta da scoprire'; q.up = [a.i]; if (!this.pending(s).length && startBet(s, 'b1')) this.hits(s); return; }
    if (s.phase === 'hit') { if (a.t === 'hit' && s.deck.length) { q.c.push(s.deck.pop()); q.up.push(q.c.length - 1); q.last = 'Carta'; } else if (a.t === 'stay') { q.stay = true; q.last = 'Sta'; } else return 'Mossa non valida'; return this.nextHit(s, p); }
    const r = bet(s, p, a); if (typeof r === 'string') return r; if (!r) return; if (inn(s).length === 1) return split(s, inn(s)); s.phase === 'b1' ? this.hits(s) : this.end(s);
  },
  hits(s) { s.phase = 'hit'; this.nextHit(s, s.order[(s.lead - 1 + s.order.length) % s.order.length]); },
  nextHit(s, p) { const l = from(s, p).concat(p).filter(x => inn(s).includes(x) && !s.pl[x].stay); if (!l.length || !s.deck.length) { if (startBet(s, 'b2')) this.end(s); return; } s.turn = l[0]; time(s, 40); },
  end(s) { const a = inn(s), g = a.filter(p => lim(s, p) <= s.L).sort((x, y) => lim(s, y) - lim(s, x) || s.pl[y].c.length - s.pl[x].c.length); split(s, g.length ? g.filter(p => lim(s, p) === lim(s, g[0]) && s.pl[p].c.length === s.pl[g[0]].c.length) : a); },
  auto(s, p, bot) { if (s.phase === 'show') return this.act(s, p, {}); if (s.phase === 'rev') return this.act(s, p, { i: R(3) }); const d = s.L - lim(s, p); if (s.phase === 'hit') return this.act(s, p, { t: bot && d > 2 && s.deck.length ? 'hit' : 'stay' }); return autoBet(this, s, p, bot, d < 0 ? .1 : d < 2 ? .9 : .5); },
  view(s, me) { const v = strip(s); delete v.deck; for (const p of s.order) if (p !== me && !(openShow(s) && !s.pl[p].fold)) v.pl[p].c = v.pl[p].c.map((x, i) => (s.pl[p].up || []).includes(i) ? x : null); return v; }
};

/* ---------- CECCHINO ---------- */
const HN = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Full', 'Poker'];
const five = h => { const m = {}; h.forEach(x => m[x] = (m[x] || 0) + 1); const g = Object.entries(m).map(([k, c]) => [+k, c]).sort((a, b) => b[1] - a[1] || b[0] - a[0]), n = g.map(x => x[0]), c = g.map(x => x[1]).join(''); return [c === '41' ? 6 : c === '32' ? 5 : c === '11111' && n[0] - n[4] === 4 ? 4 : c === '311' ? 3 : c === '221' ? 2 : c === '2111' ? 1 : 0, ...n]; };
const best6 = c => combos(c, 5).map(five).sort(lex)[0];
G.cecchino = {
  name: 'Cecchino', min: 2, max: 8, HN, best6,
  init(ids, o) { const s = base('cecchino', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { chips: 40 }); s.hand = 0; s.hands = 8; s.lead = -1; this.deal(s); return s; },
  deal(s) { newHand(s, 1 + ((s.hand / 4) | 0)); const d = shuffle(idx(40).map(i => 1 + (i >> 2))); s.b = []; s.nx = d.splice(0, 4); s.sn = {}; for (const p of inn(s)) s.pl[p].c = d.splice(0, 2).sort((a, b) => b - a); s.b.push(...s.nx.splice(0, 2)); if (startBet(s, 'b1', true)) this.go(s); },
  go(s) { if (inn(s).length === 1) return split(s, inn(s)); if (s.phase === 'b1') { s.b.push(...s.nx.splice(0, 2)); if (startBet(s, 'b2', true)) this.go(s); return; } s.phase = 'snipe'; time(s, 45); },
  pending(s) { return s.phase === 'b1' || s.phase === 'b2' ? s.act.slice(0, 1) : s.phase === 'snipe' ? cyc(s.order, s.lead).filter(p => inn(s).includes(p) && !s.sn[p]).slice(0, 1) : s.phase === 'show' ? okAll(s) : []; },
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta il tuo momento'; if (s.phase === 'show') { s.ok[p] = 1; if (!okAll(s).length && !chipsEnd(s)) this.deal(s); return; }
    if (s.phase !== 'snipe') { const r = bet(s, p, a); if (typeof r === 'string') return r; if (r) this.go(s); return; }
    if (a.t === 'pass') s.sn[p] = 'no'; else { if (!HN[a.h] || !(a.n >= 1 && a.n <= 10)) return 'Scegli mano e numero'; s.sn[p] = [a.h | 0, a.n | 0]; log(s, nm(s, p) + ' mira a: ' + HN[a.h] + ' di ' + a.n); } time(s, 45); if (this.pending(s).length) return;
    const l = inn(s), hit = {}, k = {}; for (const q of l) { const h = best6([...s.b, ...s.pl[q].c]); s.pl[q].h = h; hit[q] = Object.values(s.sn).some(x => x !== 'no' && x[0] === h[0] && x[1] === h[1]); s.pl[q].hit = hit[q]; k[q] = hit[q] ? [-1] : [...h, ...idx(6 - h.length).map(() => 0), ...s.pl[q].c]; } const w = l.slice().sort((a, b) => lex(k[a], k[b])); split(s, w.filter(q => !lex(k[q], k[w[0]])));
  },
  auto(s, p, bot) { if (s.phase === 'show') return this.act(s, p, {}); if (s.phase === 'snipe') { const h = bot && best6([...s.b, ...shuffle(idx(10).map(i => i + 1)).slice(0, 2)]); return this.act(s, p, h && Math.random() < .6 ? { h: h[0], n: h[1] } : { t: 'pass' }); } const c = [...s.b, ...s.pl[p].c], t = c.length > 5 ? best6(c)[0] : new Set(c).size < 4 ? 2 : 0; return autoBet(this, s, p, bot, t > 2 ? .95 : t ? .7 : .35); },
  view(s, me) { const v = strip(s); delete v.nx; for (const p of s.order) if (p !== me && !(openShow(s) && !s.pl[p].fold)) { v.pl[p].c = v.pl[p].c.map(() => null); delete v.pl[p].h; delete v.pl[p].hit; } return v; }
};

/* ---------- SALVADANAI ---------- */
G.maialini = {
  name: 'Salvadanai', min: 3, max: 6,
  init(ids, o) { const s = base('maialini', ids, o); s.pig = {}; s.pl = {}; s.np = 0; s.order.forEach(p => s.pl[p] = { sc: 0, lo: this.pigNew(s), up: 0 }); s.t = s.order[0]; s.pl[s.t].up = this.pigNew(s); s.col = 0; s.n = 0; s.goal = 3; s.phase = 'add'; time(s, 60); return s; },
  pigNew(s) { s.pig[++s.np] = [1, 1]; return s.np; },
  pending: s => s.done ? [] : s.phase === 'doubt' ? s.order.filter(p => p !== s.t && !s.d[p]) : [s.t],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta il tuo momento'; const q = s.pl[p];
    if (s.phase === 'add') { const b = a.b | 0, w = a.w | 0; if (b < 0 || w < 0 || b + w < 1 || b + w > 5) return 'Aggiungi da 1 a 5 monete'; if (a.to === p || !s.pl[a.to]) return 'Scegli a chi passarlo'; const g = q.lo; s.pig[g][0] += b; s.pig[g][1] += w; q.lo = q.up; q.up = 0; s.pl[a.to].up = g; s.lastAdd = { p, g, k: b + w, to: a.to }; log(s, nm(s, p) + ' aggiunge ' + (b + w) + ' al n° ' + g + ' e lo passa a ' + nm(s, a.to)); s.t = a.to; s.phase = 'ans'; time(s, 45); return; }
    if (s.phase === 'ans') { const n = a.n | 0; if (n < 0 || n > 99) return 'Numero non valido'; s.ans = n; s.d = {}; s.phase = 'doubt'; log(s, nm(s, p) + ': «' + n + (s.col ? ' bianche' : ' nere') + '»'); time(s, 25); return; }
    s.res = null; if (!a.y) { s.d[p] = 1; if (this.pending(s).length) return; s.col ^= 1; s.phase = 'add'; time(s, 60); return this.stop(s); }
    const A = s.pl[s.t], g = A.up, real = s.pig[g][s.col], ok = real !== s.ans, L = ok ? s.t : p; q.sc += ok ? 1 : -1; if (ok) A.sc--; s.res = { p, a: s.t, g, real, ans: s.ans, col: s.col, ok }; log(s, nm(s, p) + ' dubita: erano ' + real + ', ' + (ok ? 'aveva ragione' : 'aveva torto'));
    delete s.pig[g]; A.up = 0; s.pl[L].up = this.pigNew(s); s.t = L; s.col ^= 1; s.phase = 'add'; time(s, 60); this.stop(s);
  },
  stop(s) { if (++s.n >= 60 || s.order.some(p => s.pl[p].sc >= s.goal)) finish(s, s.order.slice().sort(by(p => s.pl[p].sc))); },
  auto(s, p, bot) { if (s.phase === 'add') { const b = R(3), w = b ? R(3) : 1 + R(3); return this.act(s, p, { b, w, to: pick(s.order.filter(x => x !== p)) }); } if (s.phase === 'ans') return this.act(s, p, { n: Math.max(0, s.pig[s.pl[p].up][s.col] + (bot && Math.random() < .5 ? 0 : 1 - R(3))) }); return this.act(s, p, { y: bot && Math.random() < .12 ? 1 : 0 }); },
  view(s) { const v = strip(s); if (!s.done) delete v.pig; return v; }
};

/* ---------- TRIS ALL'ASTA ---------- */
const BG = [0, 1, 2, 2, 0, 1, 1, 2, 0], BL = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const bestBoard = h => { let b = null; for (let m = 0; m < 512; m++) { const c = [0, 0, 0]; for (let i = 0; i < 9; i++) if (m >> i & 1) c[BG[i]]++; if (c.some((x, i) => x !== Math.min(3, h[i]))) continue; const l = BL.filter(l => l.every(i => m >> i & 1)).length; if (!b || l > b.l) b = { m, l, n: sum(c) }; } return b; };
G.bingo = {
  name: 'Tris all’asta', min: 3, max: 8, BG, S: ['cerchio', 'triangolo', 'stella'],
  init(ids, o) { const s = base('bingo', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { k: [1, 1, 1, 2, 2, 2, 3, 3, 5, 10], h: [0, 0, 0] }); s.round = 1; s.rounds = 7; s.sh = {}; s.bd = {}; s.old = []; s.phase = 'shape'; time(s, 90); return s; },
  pending: s => s.phase === 'shape' ? s.order.filter(p => !(p in s.sh)) : s.phase === 'bid' ? s.order.filter(p => !s.bd[p]) : [],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Hai già scelto'; const q = s.pl[p];
    if (s.phase === 'shape') { if (![0, 1, 2].includes(a.s)) return 'Scegli una forma'; s.sh[p] = a.s; if (!this.pending(s).length) { s.cnt = [0, 1, 2].map(k => s.order.filter(p => s.sh[p] === k).length); s.phase = 'bid'; time(s, 120); } return; }
    const c = a.c; if (!Array.isArray(c) || !c.length || new Set(c).size !== c.length || c.some(i => !q.k[i])) return 'Offri almeno una moneta'; if (q.k.length - c.length < s.rounds - s.round) return 'Tieni almeno una moneta per ogni giro che resta'; s.bd[p] = c; if (this.pending(s).length) return;
    const V = p => sum(s.bd[p].map(i => s.pl[p].k[i])), pr = [0, 1, 2].map(k => { const l = s.order.filter(p => s.sh[p] === k); if (!l.length) return 0; const m = Math.max(...l.map(V)), w = l.filter(p => V(p) === m), g = Math.floor(l.length / w.length); w.forEach(p => { s.pl[p].h[k] += g; s.pl[p].won = [s.round, k, g]; }); return m; });
    const top = Math.max(...pr); s.old.unshift({ r: s.round, cnt: s.cnt, pr: pr.map(x => x === top ? -1 : x) }); for (const p of s.order) s.pl[p].k = s.pl[p].k.filter((_, i) => !s.bd[p].includes(i)); s.sh = {}; s.bd = {};
    if (++s.round > s.rounds) { s.round = s.rounds; for (const p of s.order) s.pl[p].b = bestBoard(s.pl[p].h); const K = p => [s.pl[p].b.l, s.pl[p].b.n, sum(s.pl[p].k)]; return finish(s, s.order.slice().sort((a, b) => lex(K(a), K(b)))); } s.phase = 'shape'; time(s, 90);
  },
  auto(s, p) { const q = s.pl[p]; if (s.phase === 'shape') return this.act(s, p, { s: pick(idx(3).filter(k => q.h[k] < 3).concat(q.h.every(x => x > 2) ? [0] : [])) }); const sp = q.k.length - 1 - (s.rounds - s.round); return this.act(s, p, { c: shuffle(idx(q.k.length)).slice(0, 1 + (sp > 0 ? R(Math.min(2, sp) + 1) : 0)) }); },
  view(s, me) { const v = strip(s); v.mine = { sh: s.sh[me], bd: s.bd[me] }; delete v.sh; delete v.bd; if (!s.done) for (const p of s.order) if (p !== me) v.pl[p] = {}; return v; }
};

/* ---------- ASTA DEL TEMPO ---------- */
G.asta = {
  name: 'Asta del tempo', min: 2, max: 8,
  init(ids, o) { const s = base('asta', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { ms: 120000, tok: 0 }); s.round = 1; s.rounds = 9; s.bd = {}; s.phase = 'hold'; time(s, 130); return s; },
  pending: s => s.phase === 'hold' ? s.order.filter(p => !(p in s.bd)) : [],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Hai già offerto'; const m = +a.ms; if (!(m >= 0)) return 'Offerta non valida'; s.bd[p] = Math.min(Math.round(m), s.pl[p].ms); if (this.pending(s).length) return;
    const top = Math.max(...Object.values(s.bd)), w = s.order.filter(p => s.bd[p] === top), win = top > 0 && w.length === 1 ? w[0] : null; for (const p of s.order) s.pl[p].ms -= s.bd[p]; if (win) { s.pl[win].tok++; s.pl[win].at = s.round; } s.last = { win, mine: { ...s.bd } }; log(s, 'Asta ' + s.round + ': ' + (win ? 'vince ' + nm(s, win) : 'nessun vincitore')); s.bd = {};
    if (++s.round > s.rounds) { s.round = s.rounds; return finish(s, s.order.slice().sort((a, b) => s.pl[b].tok - s.pl[a].tok || s.pl[b].ms - s.pl[a].ms)); } time(s, 130);
  },
  auto(s, p, bot) { const l = s.pl[p].ms, n = s.rounds - s.round + 1; return this.act(s, p, { ms: bot && Math.random() < .75 ? Math.min(l, l / n * (.3 + Math.random() * 1.8)) : 0 }); },
  view(s, me) { const v = strip(s); v.ready = Object.keys(s.bd); v.bd = {}; if (!s.done) for (const p of s.order) if (p !== me) v.pl[p].ms = null; if (v.last) v.last.mine = v.last.mine[me] ?? null; return v; }
};

/* ---------- MURI ---------- */
const N7 = 7, DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const step = (i, d) => { const x = i % N7 + DIR[d][0], y = (i / N7 | 0) + DIR[d][1]; return x < 0 || y < 0 || x > 6 || y > 6 ? -1 : y * N7 + x; };
const wk = (i, d) => { const j = step(i, d); return j < 0 ? null : d === 1 || d === 2 ? i + '.' + d : j + '.' + (d + 2) % 4; };
const free = (s, i, d) => { const k = wk(i, d); return k !== null && !s.w[k]; };
const flow = (s, src, n, pcs) => { const D = { [src]: 0 }, q = [src]; while (q.length) { const i = q.shift(); if (D[i] >= n) continue; for (let d = 0; d < 4; d++) { const j = step(i, d); if (free(s, i, d) && !(j in D) && !(pcs && s.pc.some(o => o.i === j))) { D[j] = D[i] + 1; q.push(j); } } } return D; };
const regions = s => { const seen = {}, out = []; for (let i = 0; i < 49; i++) if (!(i in seen)) { const c = Object.keys(flow(s, i, 99)).map(Number); c.forEach(x => seen[x] = 1); out.push({ c, o: [...new Set(s.pc.filter(p => c.includes(p.i)).map(p => p.o))] }); } return out; };
G.muri = {
  name: 'Muri', min: 2, max: 4, step, wk, free: (s, i, d) => free(s, i, d), reach: (s, k) => Object.keys(flow(s, s.pc[k].i, 2, true)).map(Number), regions,
  init(ids, o) { const s = base('muri', ids, o), n = ids.length; s.w = {}; s.wo = {}; s.pc = []; s.per = n === 2 ? 4 : 2; if (n === 2) s.pc = [{ o: 0, i: 8 }, { o: 1, i: 12 }, { o: 1, i: 36 }, { o: 0, i: 40 }]; const L = idx(n), left = n === 2 ? 2 : 2; s.seq = idx(left).flatMap(r => r % 2 ? L.slice().reverse() : L); s.t = 0; s.phase = 'set'; s.mv = 0; time(s, 45); return s; },
  pending: s => s.done ? [] : [s.order[s.phase === 'set' ? s.seq[0] : s.t]],
  act(s, p, a) {
    if (this.pending(s)[0] !== p) return 'Non è il tuo turno'; const me = s.order.indexOf(p), i = a.i | 0;
    if (s.phase === 'set') { if (i < 0 || i > 48 || s.pc.some(q => q.i === i)) return 'Scegli una casella libera'; s.pc.push({ o: me, i }); s.seq.shift(); time(s, 45); if (!s.seq.length) { s.phase = 'move'; time(s, 90); } return; }
    if (a.t === 'pass') { if (this.can(s, me)) return 'Hai ancora mosse'; return this.next(s); }
    const k = s.pc[a.k]; if (!k || k.o !== me) return 'Scegli una tua pedina'; if (!this.reach(s, a.k).includes(i)) return 'Troppo lontano'; if (![0, 1, 2, 3].includes(a.d) || !free(s, i, a.d)) return 'Lì non puoi costruire'; k.i = i; const w = wk(i, a.d); s.w[w] = 1; s.wo[w] = me; s.last = a.k; this.next(s);
  },
  can: (s, me) => s.pc.some((q, k) => q.o === me && G.muri.reach(s, k).some(i => idx(4).some(d => free(s, i, d)))),
  next(s) {
    const r = regions(s); s.sc = s.order.map((_, o) => { const a = r.filter(x => x.o.length === 1 && x.o[0] === o).map(x => x.c.length); return [sum(a), Math.max(0, ...a)]; });
    if (r.every(x => x.o.length < 2) || ++s.mv > 200) return finish(s, idx(s.order.length).sort((a, b) => lex(s.sc[a], s.sc[b])).map(i => s.order[i])); do s.t = (s.t + 1) % s.order.length; while (!this.can(s, s.t)); time(s, 90);
  },
  auto(s, p) {
    const me = s.order.indexOf(p); if (s.phase === 'set') return this.act(s, p, { i: pick([9, 10, 11, 15, 16, 17, 18, 19, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 37, 38, 39].filter(i => !s.pc.some(q => q.i === i))) });
    let b = null, v = -1e9; s.pc.forEach((q, k) => { if (q.o !== me) return; const from = q.i; for (const i of this.reach(s, k)) for (let d = 0; d < 4; d++) if (free(s, i, d) && Math.random() < .6) { const w = wk(i, d); q.i = i; s.w[w] = 1; const D = s.pc.map(x => flow(s, x.i, 99)); let sc = Math.random(); for (let c = 0; c < 49; c++) { let m = 99, o = -1; s.pc.forEach((x, n) => { const y = D[n][c] ?? 99; if (y < m) { m = y; o = x.o; } else if (y === m && x.o !== o) o = -1; }); sc += o === me ? 1 : o >= 0 ? -1 / (s.order.length - 1) : 0; } delete s.w[w]; q.i = from; if (sc > v) { v = sc; b = { k, i, d }; } } });
    if (!b) { const k = s.pc.findIndex((q, k) => q.o === me && this.reach(s, k).some(i => idx(4).some(d => free(s, i, d)))); if (k < 0) return this.act(s, p, { t: 'pass' }); const i = this.reach(s, k).find(i => idx(4).some(d => free(s, i, d))); b = { k, i, d: idx(4).find(d => free(s, i, d)) }; } return this.act(s, p, b);
  }, view: s => strip(s)
};

/* ---------- MULINO ---------- */
const MP = [[0, 0], [3, 0], [6, 0], [1, 1], [3, 1], [5, 1], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3], [2, 4], [3, 4], [4, 4], [1, 5], [3, 5], [5, 5], [0, 6], [3, 6], [6, 6]];
const ML = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20], [21, 22, 23], [0, 9, 21], [3, 10, 18], [6, 11, 15], [1, 4, 7], [16, 19, 22], [8, 12, 17], [5, 13, 20], [2, 14, 23]];
const MA = MP.map((_, i) => ML.flatMap(l => { const k = l.indexOf(i); return k < 0 ? [] : [l[k - 1], l[k + 1]].filter(x => x !== undefined); }));
const mill = (b, i) => ML.some(l => l.includes(i) && l.every(j => b[j] === b[i]));
G.mulino = {
  name: 'Mulino', min: 2, max: 2, MP, ML, MA,
  init(ids, o) { const s = base('mulino', ids, o); s.b = MP.map(() => -1); s.hand = [9, 9]; s.t = 0; s.n = 0; s.phase = 'go'; time(s, 60); return s; },
  pending: s => s.done ? [] : [s.order[s.t]],
  moves(s, t) { const e = idx(24).filter(i => s.b[i] < 0); if (s.hand[t]) return e.map(i => [-1, i]); const m = idx(24).filter(i => s.b[i] === t); return m.flatMap(f => (m.length <= 3 ? e : MA[f].filter(i => s.b[i] < 0)).map(i => [f, i])); },
  caps: s => { const o = 1 - s.t, a = idx(24).filter(i => s.b[i] === o), f = a.filter(i => !mill(s.b, i)); return f.length ? f : a; },
  act(s, p, a) {
    if (this.pending(s)[0] !== p) return 'Non è il tuo turno'; const t = s.t;
    if (s.phase === 'cap') { if (!this.caps(s).includes(a.i)) return 'Scegli una pedina avversaria fuori da un tris'; s.b[a.i] = -1; s.last = a.i; log(s, nm(s, p) + ' toglie una pedina'); return this.next(s); }
    const f = a.f ?? -1; if (!this.moves(s, t).some(m => m[0] === f && m[1] === a.i)) return 'Mossa non valida'; if (f < 0) s.hand[t]--; else s.b[f] = -1; s.b[a.i] = t; s.last = a.i; if (mill(s.b, a.i)) { s.phase = 'cap'; time(s, 45); return; } this.next(s);
  },
  next(s) { const o = 1 - s.t, n = k => s.hand[k] + s.b.filter(x => x === k).length; s.phase = 'go'; if (n(o) < 3 || !this.moves(s, o).length) return finish(s, [s.order[s.t], s.order[o]]); if (++s.n > 160) return finish(s, n(0) >= n(1) ? s.order.slice() : [s.order[1], s.order[0]]); s.t = o; time(s, 60); },
  auto(s, p) { if (s.phase === 'cap') return this.act(s, p, { i: pick(this.caps(s)) }); const t = s.t, sc = ([f, i]) => { const b = s.b.slice(); if (f >= 0) b[f] = -1; b[i] = t; let v = Math.random() + (mill(b, i) ? 9 : 0); b[i] = 1 - t; if (mill(b, i)) v += 5; return v + MA[i].length * .3; }; const m = this.moves(s, t).sort(by(sc))[0]; return this.act(s, p, { f: m[0], i: m[1] }); }, view: s => strip(s)
};

/* ---------- TIGRI E CAPRE ---------- */
const B5 = idx(25).map(i => { const x = i % 5, y = i / 5 | 0, o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && (!(a && b) || (x + y) % 2 === 0)) { const j = (x1, y1) => x1 < 0 || y1 < 0 || x1 > 4 || y1 > 4 ? -1 : y1 * 5 + x1, n = j(x + a, y + b); if (n >= 0) o.push([n, j(x + 2 * a, y + 2 * b)]); } return o; });
G.tigri = {
  name: 'Tigri e capre', min: 2, max: 2, B5,
  init(ids, o) { const s = base('tigri', ids, o); s.b = idx(25).map(i => [0, 4, 20, 24].includes(i) ? 1 : -1); s.left = 20; s.eat = 0; s.t = 0; s.n = 0; s.phase = 'go'; time(s, 60); return s; }, // ordine: [capre, tigri]
  pending: s => s.done ? [] : [s.order[s.t]],
  moves(s, t) { if (!t && s.left) return idx(25).filter(i => s.b[i] < 0).map(i => [-1, i, -1]); return idx(25).filter(i => s.b[i] === t).flatMap(f => B5[f].flatMap(([n, j]) => s.b[n] < 0 ? [[f, n, -1]] : t && s.b[n] === 0 && j >= 0 && s.b[j] < 0 ? [[f, j, n]] : [])); },
  act(s, p, a) {
    if (this.pending(s)[0] !== p) return 'Non è il tuo turno'; const m = this.moves(s, s.t).find(m => m[0] === (a.f ?? -1) && m[1] === a.i); if (!m) return 'Mossa non valida'; if (m[0] < 0) s.left--; else s.b[m[0]] = -1; s.b[m[1]] = s.t; s.last = m[1]; if (m[2] >= 0) { s.b[m[2]] = -1; s.eat++; log(s, nm(s, p) + ' mangia una capra (' + s.eat + ' su 5)'); }
    if (s.eat >= 5) return finish(s, [s.order[1], s.order[0]]); s.t = 1 - s.t; if (!this.moves(s, s.t).length) return finish(s, [s.order[1 - s.t], s.order[s.t]]); if (++s.n > 160) return finish(s, s.eat < 3 ? s.order.slice() : [s.order[1], s.order[0]]); time(s, 60);
  },
  auto(s, p) { const t = s.t, sc = m => { let v = Math.random() + (m[2] >= 0 ? 20 : 0); if (!t) { const b = s.b.slice(); if (m[0] >= 0) b[m[0]] = -1; b[m[1]] = 0; v -= 6 * this.moves({ b, left: 0 }, 1).filter(x => x[2] >= 0).length; v += [0, 4, 20, 24].includes(m[1]) ? 0 : (m[1] % 5 % 4 === 0 || m[1] < 5 || m[1] > 19 ? 1 : 0); } return v; }; const m = this.moves(s, t).map(m => [sc(m), m]).sort((a, b) => b[0] - a[0])[0][1]; return this.act(s, p, { f: m[0], i: m[1] }); }, view: s => strip(s)
};

/* ---------- GIRO DEL CAVALLO ---------- */
const KN = 6, jump = (a, b) => { const x = Math.abs(a % KN - b % KN), y = Math.abs((a / KN | 0) - (b / KN | 0)); return x * y === 2; };
G.cavallo = {
  name: 'Giro del cavallo', min: 2, max: 8, KN, jump,
  init(ids, o) { const s = base('cavallo', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { n: 0, at: 0, end: 0 }); s.go = Date.now(); s.start = pick([0, 5, 30, 35]); s.phase = 'run'; time(s, 300); return s; },
  pending: s => s.done ? [] : s.order.filter(p => !s.pl[p].end),
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Hai finito'; const q = s.pl[p], h = a.h || [];
    if (h.length) { if (!Array.isArray(h) || h[0] !== s.start || new Set(h).size !== h.length || h.some((x, i) => !Number.isInteger(x) || x < 0 || x > 35 || (i && !jump(h[i - 1], x)))) return 'Percorso non valido'; if (h.length > q.n) { q.n = h.length; q.at = Date.now() - s.go; } if (q.n === 36) { q.end = 1; log(s, nm(s, p) + ' completa il giro'); } }
    if (a.t === 'stop') q.end = 1; if (!this.pending(s).length) finish(s, s.order.slice().sort((a, b) => s.pl[b].n - s.pl[a].n || s.pl[a].at - s.pl[b].at));
  },
  auto(s, p, bot) { const q = s.pl[p]; if (!bot) return this.act(s, p, { t: 'stop' }); if (!this.pending(s).some(x => !isBot(s, x)) || Math.random() < .01) { q.n = Math.max(q.n, 20 + R(13)); q.at = Date.now() - s.go; return this.act(s, p, { t: 'stop' }); } return 'wait'; }, view: s => strip(s)
};
})(typeof window === 'undefined' ? globalThis : window);
