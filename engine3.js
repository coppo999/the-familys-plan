// Terzo gruppo di giochi. Stessa forma di engine.js.
(function (root) {
const G = root.Giochi, { R, pick, shuffle, time, nm, log, base, finish, strip } = G.util;
const idx = n => Array.from({ length: n }, (_, i) => i), sum = a => a.reduce((x, y) => x + y, 0), by = f => (a, b) => f(b) - f(a);
const isBot = (s, p) => !!(s.opt.bots && s.opt.bots.includes(p)), okAll = s => s.order.filter(p => !s.ok[p]);
const lex = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (b[i] ?? -99) - (a[i] ?? -99); if (d) return d; } return 0; };

/* ---------- quesiti: vince chi risponde per primo ---------- */
const race = (id, name, gen, right) => ({
  name, min: 2, max: 8,
  init(ids, o) { const s = base(id, ids, o); s.sc = {}; ids.forEach(p => s.sc[p] = 0); s.round = 0; s.rounds = 5; this.deal(s); return s; },
  deal(s) { s.round++; s.z = gen(s.round); s.sol = s.z.sol; delete s.z.sol; s.out = {}; s.miss = {}; s.w = null; s.phase = 'ask'; },
  pending: s => s.phase === 'show' ? okAll(s) : s.done ? [] : s.order.filter(p => !s.out[p]),
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta gli altri';
    if (s.phase === 'show') { s.ok[p] = 1; if (!okAll(s).length) { if (s.round >= s.rounds) return finish(s, s.order.slice().sort(by(x => s.sc[x]))); this.deal(s); } return; }
    const end = () => { s.phase = 'show'; s.ok = {}; };
    if (a.t === 'skip') { s.out[p] = 1; if (!this.pending(s).length) end(); return; }
    if (right(s, a.v)) { s.sc[p]++; s.w = p; log(s, nm(s, p) + ' risponde giusto'); return end(); }
    s.miss[p] = (s.miss[p] || 0) + 1; log(s, nm(s, p) + ' sbaglia'); if (s.miss[p] > 2) { s.out[p] = 1; if (!this.pending(s).length) end(); return 'Sbagliato: tentativi finiti'; } return 'Sbagliato: ti restano ' + (3 - s.miss[p]) + (s.miss[p] === 2 ? ' tentativo' : ' tentativi');
  },
  auto(s, p, bot) { if (s.phase === 'show') return this.act(s, p, {}); if (!bot || !this.pending(s).some(q => !isBot(s, q))) return this.act(s, p, { t: 'skip' }); if (Math.random() < .02) return this.act(s, p, { t: 'ans', v: s.sol }); return 'wait'; },
  view(s) { const v = strip(s); if (s.phase !== 'show' && !s.done) delete v.sol; return v; }
});
const rects = (g, w, h) => { const o = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let Y = y; Y < h; Y++) for (let X = x; X < w; X++) { let t = 0; for (let b = y; b <= Y; b++) for (let a = x; a <= X; a++) t += g[b * w + a]; o.push([x, y, X, Y, t]); } return o; };
G.rettangoli = race('rettangoli', 'Conta i rettangoli', r => { const w = r < 3 ? 3 : 4, h = r < 2 ? 3 : 4; for (; ;) { const g = idx(w * h).map(() => 1 + R(r < 4 ? 6 : 9)), L = rects(g, w, h), T = pick(L)[4], n = L.filter(x => x[4] === T).length; if (n >= 3 && n <= 9 && T > 4) return { w, h, g, T, sol: n }; } }, (s, v) => +v === s.sol);
G.rettangoli.rects = rects;
G.cubi = race('cubi', 'Conta i cubi', r => { const n = r < 3 ? 4 : 5, m = r < 2 ? 3 : r < 4 ? 4 : 5, h = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const t = Math.min(x ? h[y * n + x - 1] : m, y ? h[(y - 1) * n + x] : m); h.push(x + y ? Math.max(0, t - (Math.random() < .45 ? 1 + R(2) : 0)) : m); } return { n, h, sol: sum(h) }; }, (s, v) => +v === s.sol);
const CO = ['rosso', 'giallo', 'blu'], FO = ['cerchi', 'quadrati', 'triangoli', 'stelle'];
G.codice = race('codice', 'Codice segreto', r => {
  const c = idx(26).map(i => ({ n: i + 1, c: R(3), f: R(4) })), S = shuffle(idx(26)).slice(0, 4).sort((a, b) => a - b), cnt = (q, f) => q.filter(i => f(c[i])).length;
  const F = [['La somma dei numeri è ', q => sum(q) + 4, ''], ['Numeri pari: ', q => cnt(q, x => x.n % 2 === 0), ''], ['Tra il più alto e il più basso ci sono ', q => q[3] - q[0], ' punti'], ['Il numero più alto è ', q => q[3] + 1, ''], ['I due numeri centrali sommati fanno ', q => q[1] + q[2] + 2, ''], ['Numeri sopra il 13: ', q => cnt(q, x => x.n > 13), ''], ['Multipli di 3: ', q => cnt(q, x => x.n % 3 === 0), ''], ...CO.map((n, k) => ['Carte di colore ' + n + ': ', q => cnt(q, x => x.c === k), '']), ...FO.map((n, k) => ['Carte con ' + n + ': ', q => cnt(q, x => x.f === k), ''])];
  let L = []; for (let a = 0; a < 26; a++) for (let b = a + 1; b < 26; b++) for (let d = b + 1; d < 26; d++) for (let e = d + 1; e < 26; e++) L.push([a, b, d, e]);
  const cl = []; for (const [t, f, u] of shuffle(F)) { const v = f(S), M = L.filter(q => f(q) === v); if (M.length < L.length) { L = M; cl.push(t + v + u); } if (L.length === 1) break; }
  return { c, cl, sol: L.length === 1 ? S : [S, ...L] };
}, (s, v) => { if (!Array.isArray(v)) return false; if (Array.isArray(s.sol[0])) return Array.isArray(v[0]) || s.sol.some(q => String(q) === String(v.slice().sort((a, b) => a - b))); return String(v.slice().sort((a, b) => a - b)) === String(s.sol); });

/* ---------- SEMAFORO ---------- */
const parse = e => { const m = /^(\d+)([+\-*/])(\d+)(?:([+\-*/])(\d+))?=(\d+)$/.exec(e); if (!m || [m[1], m[3], m[5], m[6]].some(x => x && x.length > 1 && x[0] === '0')) return null; const f = (a, o, b) => o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : b ? a / b : NaN, hi = o => o === '*' || o === '/'; const a = +m[1], b = +m[3]; const v = !m[4] ? f(a, m[2], b) : hi(m[4]) && !hi(m[2]) ? f(a, m[2], f(b, m[4], +m[5])) : f(f(a, m[2], b), m[4], +m[5]); return Math.abs(v - +m[6]) < 1e-9; };
const light = (g, t) => { const o = new Array(9).fill(0), L = [...t]; [...g].forEach((c, i) => { if (c === t[i]) { o[i] = 2; L[i] = ''; } }); [...g].forEach((c, i) => { if (!o[i]) { const k = L.indexOf(c); if (k >= 0) { o[i] = 1; L[k] = ''; } } }); return o; };
const eqGen = () => { for (; ;) { const n = () => 1 + R(pick([9, 30, 99])), o = () => pick(['+', '-', '*', '/', '+', '*']), l = Math.random() < .6 ? [n(), o(), n(), o(), n()] : [n(), o(), n()]; const L = l.join(''); const k = 8 - L.length; if (k < 1 || k > 3) continue; for (let i = 0; i < 1; i++) { const m = L.match(/\d+|[+\-*/]/g), f = (a, q, b) => q === '+' ? a + b : q === '-' ? a - b : q === '*' ? a * b : a / b, hi = q => q === '*' || q === '/'; const v = m.length === 3 ? f(+m[0], m[1], +m[2]) : hi(m[3]) && !hi(m[1]) ? f(+m[0], m[1], f(+m[2], m[3], +m[4])) : f(f(+m[0], m[1], +m[2]), m[3], +m[4]); if (Number.isInteger(v) && v >= 0 && String(v).length === k) return L + '=' + v; } } };
G.semaforo = {
  name: 'Semaforo delle equazioni', min: 2, max: 8, parse, light, MAXT: 8,
  init(ids, o) { const s = base('semaforo', ids, o); s.T = eqGen(); s.pl = {}; ids.forEach(p => s.pl[p] = { tr: [], end: 0 }); s.phase = 'try'; return s; },
  pending: s => s.done ? [] : s.order.filter(p => !s.pl[p].end),
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Hai finito'; const q = s.pl[p];
    if (a.t === 'stop') q.end = 2; else { const e = String(a.e || ''); if (e.length !== 9) return 'Servono 9 caselle'; const ok = parse(e); if (ok === null) return 'Scrivila come 12+34=46'; if (!ok) return 'I conti non tornano'; q.tr.push([e, light(e, s.T)]); if (e === s.T) { q.end = 1; q.n = q.tr.length; log(s, nm(s, p) + ' la trova in ' + q.n); } else if (q.tr.length >= this.MAXT) q.end = 2; }
    if (!this.pending(s).length) { const K = p => { const q = s.pl[p]; return q.end === 1 ? q.n : 50 - Math.max(0, ...q.tr.map(t => sum(t[1]))) / 10; }; finish(s, s.order.slice().sort((a, b) => K(a) - K(b))); }
  },
  auto(s, p, bot) { const q = s.pl[p]; if (!bot) return this.act(s, p, { t: 'stop' }); if (Math.random() < .015 || !this.pending(s).some(x => !isBot(s, x))) { const n = 4 + R(6); if (n > 8) q.end = 2; else { q.end = 1; q.n = n; } q.end === 1 && log(s, nm(s, p) + ' la trova in ' + n); if (!this.pending(s).length) { q.end = 0; return this.act(s, p, { t: 'stop' }); } return; } return 'wait'; },
  view(s, me) { const v = strip(s); if (!s.done) { delete v.T; for (const p of s.order) if (p !== me) v.pl[p] = { k: s.pl[p].tr.length, end: s.pl[p].end, tr: [] }; } return v; }
};

/* ---------- POKER A MEMORIA ---------- */
const PN = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Colore', 'Full', 'Poker', 'Scala colore'];
const poker = h => { const m = {}; h.forEach(c => m[c.n] = (m[c.n] || 0) + 1); const g = Object.entries(m).map(([k, c]) => [+k, c]).sort((a, b) => b[1] - a[1] || b[0] - a[0]); let n = g.map(x => x[0]); const c = g.map(x => x[1]).join(''), fl = h.every(x => x.s === h[0].s), low = String(n) === '14,5,4,3,2', st = c === '11111' && (n[0] - n[4] === 4 || low); if (low) n = [5, 4, 3, 2, 1]; return [st && fl ? 8 : c === '41' ? 7 : c === '32' ? 6 : fl ? 5 : st ? 4 : c === '311' ? 3 : c === '221' ? 2 : c === '2111' ? 1 : 0, ...n]; };
G.memoria = {
  name: 'Poker a memoria', min: 2, max: 6, PN, poker,
  init(ids, o) { const s = base('memoria', ids, o); s.sc = {}; ids.forEach(p => s.sc[p] = 0); s.round = 0; s.rounds = 5; this.deal(s); return s; },
  deal(s) { s.round++; const d = shuffle(idx(52).map(i => ({ n: 2 + i % 13, s: i / 13 | 0 }))); s.c = d.slice(0, 16); s.com = d.slice(16, 19); s.tk = {}; s.rd = {}; s.res = null; s.phase = 'mem'; },
  pending(s) { if (s.phase === 'mem') return s.order.filter(p => !s.rd[p]); if (s.phase === 'pick') { const n = s.order.length, k = Object.keys(s.tk).length; return [s.order[(k + s.round - 1) % n]]; } return s.phase === 'show' ? okAll(s) : []; },
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta il tuo momento';
    if (s.phase === 'mem') { s.rd[p] = 1; if (!this.pending(s).length) s.phase = 'pick'; return; }
    if (s.phase === 'show') { s.ok[p] = 1; if (!okAll(s).length) { if (s.round >= s.rounds) return finish(s, s.order.slice().sort(by(x => s.sc[x]))); this.deal(s); } return; }
    const c = a.c, used = Object.values(s.tk).flat(); if (!Array.isArray(c) || c.length !== 2 || c[0] === c[1] || c.some(i => !s.c[i] || used.includes(i))) return 'Scegli due carte coperte'; s.tk[p] = c; if (Object.keys(s.tk).length < s.order.length) return;
    s.res = {}; for (const q of s.order) s.res[q] = poker([...s.com, ...s.tk[q].map(i => s.c[i])]); const best = s.order.slice().sort((a, b) => lex(s.res[a], s.res[b]))[0]; s.win = s.order.filter(q => !lex(s.res[q], s.res[best])); s.win.forEach(q => s.sc[q]++); log(s, 'Mano ' + s.round + ': vince ' + s.win.map(q => nm(s, q)).join(', ')); s.phase = 'show'; s.ok = {};
  },
  auto(s, p, bot) { if (s.phase !== 'pick') return this.act(s, p, {}); const used = Object.values(s.tk).flat(), f = shuffle(idx(16).filter(i => !used.includes(i))), kn = bot ? f.slice(0, 5) : f.slice(0, 2); let b = null; for (const i of kn) for (const j of kn) if (i < j) { const v = poker([...s.com, s.c[i], s.c[j]]); if (!b || lex(b.v, v) > 0) b = { v, c: [i, j] }; } return this.act(s, p, { c: b.c }); },
  view(s) { const v = strip(s); if (s.phase === 'pick') v.c = s.c.map(() => 0); if (s.phase === 'mem') v.com = [0, 0, 0]; return v; }
};

/* ---------- ROULETTE RUSSA ---------- */
const COST = { pass: 1, open: 2, turn: 3, peek: 4, swap: 6 };
G.roulette = {
  name: 'Roulette russa', min: 3, max: 6, COST,
  init(ids, o) { const s = base('roulette', ids, o), n = ids.length; s.pl = {}; ids.forEach(p => s.pl[p] = { pt: 16, kn: [] }); s.b = shuffle(idx(n).map(i => i < (n > 4 ? 2 : 1) ? 1 : 0)); s.nb = sum(s.b); s.t = 0; s.n = 1; s.phase = 'go'; return s; },
  pending: s => s.done ? [] : [s.order[s.t]],
  act(s, p, a) {
    if (this.pending(s)[0] !== p) return 'Non è il tuo turno'; const q = s.pl[p], k = COST[a.t], n = s.order.length; if (!k) return 'Scegli un’azione'; if (q.pt < k) return 'Non hai abbastanza punti'; const i = a.i | 0, j = a.j | 0; if (!(i >= 0 && i < n && j >= 0 && j < n)) return 'Scegli un giocatore';
    if (a.t === 'swap' && i === j) return 'Scegli due giocatori diversi'; q.pt -= k; const N = x => nm(s, s.order[x]);
    if (a.t === 'pass') log(s, nm(s, p) + ' aspetta'); if (a.t === 'open') { log(s, nm(s, p) + ' apre davanti a tutti la camera di ' + N(i) + ': ' + (s.b[i] ? 'PIENA' : 'vuota')); for (const x of s.order) s.pl[x].kn.unshift([s.n, i, s.b[i]]); }
    if (a.t === 'peek') { log(s, nm(s, p) + ' sbircia la camera di ' + N(i)); q.kn.unshift([s.n, i, s.b[i]]); } if (a.t === 'turn') { s.b.unshift(s.b.pop()); log(s, nm(s, p) + ' fa girare il tamburo di uno'); } if (a.t === 'swap') { [s.b[i], s.b[j]] = [s.b[j], s.b[i]]; log(s, nm(s, p) + ' scambia le camere di ' + N(i) + ' e ' + N(j)); }
    s.n++; const L = s.order.filter(x => s.pl[x].pt > 0); if (s.order.length - L.length >= Math.ceil(n / 2)) { s.hit = s.order.filter((_, i) => s.b[i]); log(s, 'Il tamburo scatta: fuori ' + s.hit.map(x => nm(s, x)).join(' e ')); const h = x => s.hit.includes(x) ? 1 : 0; return finish(s, s.order.slice().sort((a, b) => h(a) - h(b) || s.pl[b].pt - s.pl[a].pt)); }
    do s.t = (s.t + 1) % n; while (!s.pl[s.order[s.t]].pt);
  },
  auto(s, p, bot) { const q = s.pl[p], me = s.t, n = s.order.length; if (!bot) return this.act(s, p, { t: 'pass' }); const k = q.kn[0], fresh = k && k[1] === me && s.n - k[0] <= n; if (fresh && k[2] && q.pt >= 6) return this.act(s, p, { t: 'swap', i: me, j: (me + 1 + R(n - 1)) % n }); if (fresh && k[2] && q.pt >= 3) return this.act(s, p, { t: 'turn' }); if (!fresh && q.pt >= 5 && Math.random() < .5) return this.act(s, p, { t: 'peek', i: me }); return this.act(s, p, { t: q.pt > 4 && Math.random() < .2 ? 'turn' : 'pass' }); },
  view(s, me) { const v = strip(s); if (!s.done) { delete v.b; for (const p of s.order) if (p !== me) v.pl[p].kn = []; } return v; }
};

/* ---------- GRANDE O PICCOLO ---------- */
G.grande = {
  name: 'Grande o piccolo', min: 2, max: 2,
  init(ids, o) { const s = base('grande', ids, o); s.pl = {}; ids.forEach(p => s.pl[p] = { chips: 10, h: idx(11), dk: shuffle(idx(9).map(i => i + 1)) }); s.round = 0; s.rounds = 18; this.deal(s); return s; },
  deal(s) { s.d = s.order[s.round % 2]; s.x = s.order[1 - s.round % 2]; s.round++; s.k = s.pl[s.d].dk.pop(); s.c = null; s.bt = null; s.phase = 'play'; },
  pending: s => s.phase === 'play' ? [s.c === null ? s.d : null, s.bt ? null : s.x].filter(Boolean) : s.phase === 'show' ? okAll(s) : [],
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta l’altro'; const D = s.pl[s.d], X = s.pl[s.x];
    if (s.phase === 'show') { s.ok[p] = 1; if (okAll(s).length) return; const [a, b] = s.order; if (s.round >= s.rounds || !s.pl[a].chips || !s.pl[b].chips) return finish(s, s.order.slice().sort(by(x => s.pl[x].chips))); return this.deal(s); }
    if (p === s.d) { if (!D.h.includes(a.c)) return 'Scegli una carta'; s.c = a.c; } else { const x = a.x | 0; if (x < 0 || x > X.chips || !['big', 'small'].includes(a.b)) return 'Puntata non valida'; s.bt = [a.b, x]; }
    if (s.c === null || !s.bt) return; D.h = D.h.filter(c => c !== s.c); const w = Math.sign(s.c - s.k), g = w > 0 ? s.c - s.k : 0, y = !w ? 0 : (w > 0) === (s.bt[0] === 'big') ? s.bt[1] : -s.bt[1]; D.chips += g; X.chips += y; s.res = { g, y, c: s.c }; log(s, 'Banco ' + s.k + ', ' + nm(s, s.d) + ' ' + s.c + ': ' + nm(s, s.d) + ' +' + g + ', ' + nm(s, s.x) + ' ' + (y < 0 ? '−' : '+') + Math.abs(y)); s.phase = 'show'; s.ok = {};
  },
  auto(s, p) { if (s.phase === 'show') return this.act(s, p, {}); if (p === s.d) { const h = s.pl[p].h, up = h.filter(c => c > s.k), dn = h.filter(c => c <= s.k); return this.act(s, p, { c: Math.random() < .65 && up.length ? pick(up) : dn.length ? Math.min(...dn) : h[0] }); } const h = s.pl[s.d].h, q = h.filter(c => c > s.k).length / h.length, m = Math.abs(q - .5) * 2; return this.act(s, p, { b: q > .5 ? 'big' : 'small', x: Math.min(s.pl[p].chips, Math.floor(s.pl[p].chips * m * .5) + R(2)) }); },
  view(s, me) { const v = strip(s); for (const p of s.order) delete v.pl[p].dk; if (s.phase === 'play') { v.set = s.c !== null; v.c = me === s.d ? s.c : null; v.bt = me === s.x ? s.bt : s.bt ? 1 : null; delete v.res; } return v; }
};

/* ---------- SCACCHI DEGLI ANIMALI ---------- */
const AN = { topo: [[0, -1], [0, 1], [-1, 0], [1, 0]], zebra: [[-1, -2], [1, -2], [0, 1]], babbuino: [[-1, -1], [1, -1], [-1, 1], [1, 1]], elefante: [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]], giraffa: [[0, -2], [-2, -1], [2, -1], [0, 1]] };
G.animali = {
  name: 'Scacchi degli animali', min: 2, max: 2, AN,
  init(ids, o) { const s = base('animali', ids, o); s.b = idx(25).map(i => i < 5 ? (i === 2 ? 'R1' : 'p1') : i > 19 ? (i === 22 ? 'R0' : 'p0') : ''); s.q = shuffle(Object.keys(AN)); s.t = 0; s.n = 0; s.phase = 'go'; return s; },
  pending: s => s.done ? [] : [s.order[s.t]],
  moves(s, t, card = s.q[0], b = s.b) { const o = []; b.forEach((v, i) => { if (v[1] !== String(t)) return; for (const [dx, dy] of AN[card]) { const x = i % 5 + (t ? -dx : dx), y = (i / 5 | 0) + (t ? -dy : dy); if (x < 0 || y < 0 || x > 4 || y > 4) continue; const j = y * 5 + x; if (b[j][1] !== String(t)) o.push([i, j]); } }); return o; },
  act(s, p, a) {
    if (this.pending(s)[0] !== p) return 'Non è il tuo turno'; const t = s.t, m = this.moves(s, t); if (m.length) { if (!m.some(x => x[0] === a.f && x[1] === a.i)) return 'Questa carta non lo permette'; const cap = s.b[a.i]; s.b[a.i] = s.b[a.f]; s.b[a.f] = ''; s.last = a.i; if (cap) log(s, nm(s, p) + ' cattura ' + (cap[0] === 'R' ? 'il re' : 'una pedina')); if (cap[0] === 'R' || (s.b[a.i][0] === 'R' && a.i === (t ? 22 : 2))) return finish(s, [p, s.order[1 - t]]); }
    s.q.push(s.q.shift()); s.t = 1 - t; if (++s.n > 120) { const c = k => s.b.filter(v => v[1] === String(k)).length; finish(s, c(0) >= c(1) ? s.order.slice() : [s.order[1], s.order[0]]); }
  },
  auto(s, p) { const t = s.t, m = this.moves(s, t); if (!m.length) return this.act(s, p, {}); const sc = ([f, i]) => { const b = s.b.slice(), cap = b[i]; b[i] = b[f]; b[f] = ''; let v = Math.random() + (cap ? cap[0] === 'R' ? 999 : 5 : 0) + (b[i][0] === 'R' && i === (t ? 22 : 2) ? 999 : 0); for (const [g, j] of this.moves(s, 1 - t, s.q[1], b)) { if (b[j][0] === 'R') v -= 200; else if (b[j]) v -= 2; if (b[g][0] === 'R' && j === (t ? 2 : 22)) v -= 200; } return v + (t ? 1 : -1) * ((i / 5 | 0) - (f / 5 | 0)) * .4; }; const x = m.sort(by(sc))[0]; return this.act(s, p, { f: x[0], i: x[1] }); }, view: s => strip(s)
};

/* ---------- CINQUE IN FILA: alla cieca e con le puntate ---------- */
const DR = [[1, 0], [0, 1], [1, 1], [1, -1]], five = (b, N, i) => { const o = b[i]; return DR.some(([a, c]) => { let k = 1; for (const d of [1, -1]) { let x = i % N + a * d, y = (i / N | 0) + c * d; while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === o) { k++; x += a * d; y += c * d; } } return k > 4; }); };
const worth = (b, N, i, o) => { let v = 0; const X = i % N, Y = i / N | 0; for (const [a, c] of DR) for (let k = -4; k < 1; k++) { let n = 0, ok = 1; for (let j = 0; j < 5; j++) { const x = X + a * (k + j), y = Y + c * (k + j); if (x < 0 || y < 0 || x >= N || y >= N) { ok = 0; break; } const q = b[y * N + x]; if (q === o) n++; else if (q >= 0) { ok = 0; break; } } if (ok) v += 7 ** n; } return v; };
const hot = (b, N, o, noise) => idx(N * N).filter(i => b[i] < 0).map(i => [worth(b, N, i, o) * 1.1 + worth(b, N, i, 1 - o) + Math.random() * noise, i]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
G.cieco = {
  name: 'Cinque in fila alla cieca', min: 2, max: 2, N: 11,
  init(ids, o) { const s = base('cieco', ids, o); s.N = 11; s.b = new Array(121).fill(-1); s.t = 0; s.n = 0; s.phase = 'go'; return s; },
  pending: s => s.done ? [] : [s.order[s.t]],
  act(s, p, a) { if (this.pending(s)[0] !== p) return 'Non è il tuo turno'; const i = a.i; if (s.b[i] !== -1) return 'Casella già occupata'; s.b[i] = s.t; s.last = i; if (five(s.b, 11, i)) { log(s, nm(s, p) + ' fa cinque in fila'); return finish(s, [p, s.order[1 - s.t]]); } if (++s.n >= 121) return finish(s, s.order.slice()); s.t = 1 - s.t; },
  auto(s, p, bot) { const b = bot && s.n > 6 ? s.b.map((x, i) => x >= 0 && i !== s.last && Math.random() < .12 ? 1 - x : x) : s.b; return this.act(s, p, { i: s.n ? hot(b, 11, s.t, 30)[0] : 60 }); },
  view(s) { const v = strip(s); if (!s.done) v.b = s.b.map(x => x < 0 ? -1 : 2); return v; }
};
G.punti = {
  name: 'Cinque in fila a puntate', min: 2, max: 2,
  init(ids, o) { const s = base('punti', ids, o); s.N = 9; s.b = new Array(81).fill(-1); s.pl = {}; ids.forEach(p => s.pl[p] = { pt: 50 }); s.t = 0; s.round = 1; s.phase = 'mark'; return s; },
  pending: s => s.done ? [] : s.phase === 'mark' ? [s.order[s.t]] : s.order.filter(p => !s.bd[p]),
  act(s, p, a) {
    if (!this.pending(s).includes(p)) return 'Aspetta l’altro'; const free = s.b.filter(x => x < 0).length, k = Math.min(3, free), c = a.c;
    if (s.phase === 'mark') { if (!Array.isArray(c) || c.length !== k || new Set(c).size !== k || c.some(i => s.b[i] !== -1)) return 'Segna ' + k + ' caselle libere'; s.m = c; s.bd = {}; s.phase = 'bid'; return; }
    if (!Array.isArray(c) || c.length !== s.m.length || c.some(x => !Number.isInteger(x) || x < 0)) return 'Puntata non valida'; if (sum(c) > s.pl[p].pt) return 'Hai solo ' + s.pl[p].pt + ' punti'; s.bd[p] = c; if (this.pending(s).length) return;
    const [A, B] = s.order, w = s.m.map((_, j) => s.bd[A][j] > s.bd[B][j] ? 0 : s.bd[A][j] < s.bd[B][j] ? 1 : s.t); s.m.forEach((i, j) => s.b[i] = w[j]); for (const q of s.order) s.pl[q].pt -= sum(s.bd[q]); s.old = { m: s.m, a: s.bd[A], b: s.bd[B], w }; log(s, 'Giro ' + s.round + ': ' + w.map((o, j) => nm(s, s.order[o]) + ' ' + s.bd[A][j] + '–' + s.bd[B][j]).join(', '));
    const W = [0, 1].filter(o => s.m.some((i, j) => w[j] === o && five(s.b, 9, i))); s.bd = {}; if (W.length === 1) return finish(s, [s.order[W[0]], s.order[1 - W[0]]]); if (W.length > 1 || free <= 3) return finish(s, s.order.slice().sort(by(x => s.pl[x].pt))); s.m = null; s.round++; s.t = 1 - s.t; s.phase = 'mark';
  },
  auto(s, p) { const o = s.order.indexOf(p); if (s.phase === 'mark') return this.act(s, p, { c: hot(s.b, 9, o, s.round < 2 ? 5 : 20).slice(0, Math.min(3, s.b.filter(x => x < 0).length)) }); let left = s.pl[p].pt; const v = s.m.map(i => worth(s.b, 9, i, o) + worth(s.b, 9, i, 1 - o)); return this.act(s, p, { c: v.map(x => { const y = Math.min(left, x > 600 ? Math.ceil(left * .7) : x > 150 ? 3 + R(5) : R(4)); left -= y; return y; }) }); },
  view(s, me) { const v = strip(s); if (s.bd) v.bd = s.bd[me] ? { [me]: 1 } : {}; return v; }
};
})(typeof window === 'undefined' ? globalThis : window);
