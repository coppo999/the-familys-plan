{
const G = window.Giochi, U = G.util, $ = s => document.querySelector(s);
const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ls = { get(k) { try { return JSON.parse(localStorage.getItem('pf-' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('pf-' + k) : localStorage.setItem('pf-' + k, JSON.stringify(v)); } catch { } } };
const COL = ['#ff5d6c', '#3fd0b0', '#f2b944', '#5b8dff', '#d86bff', '#9be04f', '#8f7bff', '#d7dbe8'];
const uid = () => Math.random().toString(36).slice(2, 10);
const BOT = ['Robo Ada', 'Robo Pino', 'Robo Zoe', 'Robo Ugo', 'Robo Lia', 'Robo Teo', 'Robo Eva'];

/* ---------- stato locale ---------- */
let ses = null, net = null, H = null, V = null, recv = 0, waitAct = null, ui = {}, tab = '';
let name = ls.get('name') || '', code = /^#[A-Z]{4}$/i.test(location.hash) ? location.hash.slice(1).toUpperCase() : '';

/* ---------- chi ospita: tiene la partita e manda a ognuno solo ciò che può vedere ---------- */
const host = {
  start(solo) {
    const c = Array.from({ length: 4 }, () => 'ABCDEFGHLMNPRSTUVZ'[Math.floor(Math.random() * 18)]).join(''), id = uid();
    H = { code: c, seq: 1, pl: [{ id, name, bot: 0 }], pz: {}, g: null, ack: {}, err: {}, solo };
    if (solo) for (let i = 0; i < 4; i++) this.bot();
    enter({ code: c, id, host: true, solo });
  },
  bot() { const n = BOT.find(b => !H.pl.some(p => p.name === b)); if (n && H.pl.length < 8) H.pl.push({ id: uid(), name: n, bot: 1 }); },
  view(id) {
    const g = H.g, now = Date.now();
    return { seq: H.seq, code: H.code, solo: H.solo, pl: H.pl.map(p => ({ id: p.id, name: p.name, bot: p.bot, on: p.bot || p.id === ses.id || now - (p.seen || 0) < 15000 ? 1 : 0, pz: H.pz[p.id] || 0 })), hid: ses.id, ack: H.ack[id] || 0, err: H.err[id] || '', left: g && g.dl ? Math.max(0, g.dl - now) : 0, names: g ? g.opt.names : null, pend: g ? G[g.g].pending(g) : [], prize: H.prize || null, g: g ? G[g.g].view(g, id) : null };
  },
  push() { H.seq++; ls.set('host', H); for (const p of H.pl) if (!p.bot && p.id !== ses.id) this.to(p.id); show(this.view(ses.id)); },
  to(id) { if (net) net.send(id, { t: 'v', v: this.view(id) }); },
  hear(m) {
    if (!m || typeof m.id !== 'string') return;
    let p = H.pl.find(q => q.id === m.id);
    if (m.t === 'bye') { if (p && !H.g) { H.pl = H.pl.filter(q => q !== p); this.push(); } return; }
    if (m.t !== 'hi') return;
    if (!p) { if (H.pl.length >= 8) { if (net) net.send(m.id, { t: 'full' }); return; } p = { id: m.id, bot: 0, name: '' }; H.pl.push(p); }
    const back = !p.seen || Date.now() - p.seen > 15000, nn = String(m.name || 'Ospite').slice(0, 14), ren = p.name !== nn; p.name = nn; p.seen = Date.now();
    if (m.act && m.act.n > (H.ack[p.id] || 0)) return this.act(p.id, m.act);
    if (back || ren) this.push(); else if (m.seq !== H.seq) this.to(p.id);
  },
  act(id, a) {
    H.ack[id] = a.n; H.err[id] = '';
    if (H.g) { let e; try { e = G[H.g.g].act(H.g, id, a.a || {}); } catch (x) { console.error(x); e = 'Mossa non valida'; } H.err[id] = e || ''; this.after(); }
    this.push();
  },
  after() {
    const g = H.g; if (!g || !g.done || g.paid) return; g.paid = true; const n = g.rank.length, pz = {};
    g.rank.forEach((p, i) => { pz[p] = [3, 2, 1][i] && i < n - 1 ? [3, 2, 1][i] : n > 4 && i === n - 1 ? -1 : 0; H.pz[p] = (H.pz[p] || 0) + pz[p]; }); H.prize = pz;
  },
  play(k, ids) {
    const M = G[k], pl = ids ? H.pl.filter(p => ids.includes(p.id)) : H.pl, n = pl.length; if (n < M.min) return say('Servono almeno ' + M.min + ' giocatori: aggiungi un automatico');
    H.prize = null; H.g = M.init(pl.map(p => p.id), { timer: false, bots: pl.filter(p => p.bot).map(p => p.id), names: Object.fromEntries(pl.map(p => [p.id, p.name])) }); this.push();
  },
  tick() {
    if (!H) return; const g = H.g; let ch = false;
    if (g && !g.done) {
      const M = G[g.g], pe = M.pending(g), bots = pe.filter(p => (H.pl.find(q => q.id === p) || { bot: 1 }).bot);
      const late = g.dl && Date.now() > g.dl + 2500;
      if (bots.length && !late) { if (M.auto(g, bots[Math.floor(Math.random() * bots.length)], true) !== 'wait') ch = true; } else if (late) { for (const p of pe) if (M.pending(g).includes(p) && H.g.dl === g.dl) M.auto(g, p, bots.includes(p) && !M.hex && g.phase !== 'find'); ch = true; }
      if (ch) this.after();
    }
    const on = H.pl.map(p => !p.bot && p.id !== ses.id && Date.now() - (p.seen || 0) < 15000 ? 1 : 0).join(''); if (on !== H.on) { H.on = on; ch = true; }
    if (ch) this.push();
  }
};

/* ---------- collegamento ---------- */
async function enter(s) {
  ses = s; ls.set('ses', s); V = null; ui = {}; if (s.host) show(host.view(s.id)); else draw();
  if (s.solo) return;
  const me = s.host ? 'capo' : s.id;
  const n = await window.Net.open(s.code, me, d => {
    if (ses !== s) return; if (s.host) return host.hear(d);
    if (d.t === 'v' && d.v && (!V || d.v.seq > V.seq)) show(d.v); if (d.t === 'full') { say('La stanza è piena (8 giocatori)'); leave(); }
  });
  if (ses !== s) { if (n) n.close(); return; }
  net = n; if (!n) { s.nonet = 1; draw(); return; } hi();
}
const hi = () => { if (ses && !ses.host && net) net.send('capo', { t: 'hi', id: ses.id, name, seq: V ? V.seq : 0, act: waitAct }); };
const act = a => { const x = { n: Date.now(), a }; if (ses.host) return host.act(ses.id, x); waitAct = x; hi(); };
function leave() { if (net) { if (!ses.host) net.send('capo', { t: 'bye', id: ses.id }); const n = net; setTimeout(() => n.close(), 400); } net = null; ses = null; H = null; V = null; waitAct = null; ls.set('ses', null); ls.set('host', null); draw(); }
function show(v) {
  if (waitAct && v.ack >= waitAct.n) waitAct = null;
  if (v.err && v.ack !== ui.errAck) { ui.errAck = v.ack; say(v.err); }
  const k = v.g ? v.g.g + v.g.phase + (v.g.hand || '') + (v.g.round || '') + (v.g.t ?? '') + (v.g.k ?? '') + (v.g.turn || '') + (v.g.g === 'roulette' ? v.g.n : '') : 'lobby'; if (k !== tab) { tab = k; const keep = ui; ui = { errAck: keep.errAck, notes: v.g ? keep.notes : '', gs: v.g ? keep.gs : null, hi: v.g && v.g.phase === 'build' ? [] : keep.hi, lo: v.g && v.g.phase === 'build' ? [] : keep.lo }; }
  recv = Date.now(); const mine = V && V.pend.includes(ses.id); V = v; if (!mine && v.pend.includes(ses.id) && navigator.vibrate) try { navigator.vibrate(60); } catch { }
  if (PF.onAck) PF.onAck(); draw();
}
setInterval(() => host.tick(), 1100); setInterval(hi, 3000);
let lock; const wake = async () => { try { if (navigator.wakeLock && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch { } };
addEventListener('visibilitychange', () => { if (!document.hidden) { hi(); if (ses) wake(); } });
let st; const say = t => { const e = $('#say'); e.textContent = t; e.classList.add('show'); clearTimeout(st); st = setTimeout(() => e.classList.remove('show'), 3200); };

/* ---------- pezzi di grafica ---------- */
const all = () => V.g ? Object.keys(V.names) : V.pl.map(p => p.id);
const col = p => COL[Math.max(0, all().indexOf(p)) % 8], nam = p => (V.names && V.names[p]) || (V.pl.find(q => q.id === p) || {}).name || '?';
const dot = p => `<span class="dot" style="background:${col(p)}">${esc(nam(p).replace('Robo ', '').slice(0, 1).toUpperCase())}</span>`;
const me = p => p === ses.id, who = p => esc(nam(p)) + (me(p) ? ' (tu)' : '');
const shape = (sh, c, z = 11, r = 0, f = 0) => { const q = U.cellsOf(sh, r, f), w = Math.max(...q.map(a => a[0])) + 1, h = Math.max(...q.map(a => a[1])) + 1; return `<svg width="${w * z}" height="${h * z}" viewBox="0 0 ${w} ${h}">${q.map(([x, y]) => `<rect x="${x + .05}" y="${y + .05}" width=".9" height=".9" rx=".18" fill="${c}"/>`).join('')}</svg>`; };
const ART = {
  prato: `<svg viewBox="0 0 120 60"><rect width="120" height="60" rx="8" fill="#f0dfbd"/><g fill="#5fae5a"><path d="M10 10h30v10h10v20H20V30H10z"/></g><g fill="#d4553c"><path d="M62 20h20v-10h20v30H82v10H62z"/></g><g fill="#3f8a45"><path d="M22 18l2-7 2 7zM36 32l2-7 2 7z"/></g><circle cx="55" cy="14" r="5" fill="#f2b632"/></svg>`,
  altobasso: `<svg viewBox="0 0 120 60"><g transform="rotate(-8 30 34)"><rect x="12" y="8" width="32" height="46" rx="5" fill="#f2b632"/><text x="28" y="40" font-family="Cinzel, serif" font-size="24" text-anchor="middle" fill="#1c0f09">8</text></g><rect x="46" y="8" width="28" height="42" rx="5" fill="#f7ead0"/><text x="60" y="38" font-family="Cinzel, serif" font-size="24" text-anchor="middle" fill="#1c0f09">+</text><g transform="rotate(8 92 34)"><rect x="76" y="8" width="32" height="46" rx="5" fill="#dfe3ea"/><text x="92" y="40" font-family="Cinzel, serif" font-size="24" text-anchor="middle" fill="#1c0f09">2</text></g></svg>`,
  segreto: `<svg viewBox="0 0 120 60"><path d="M22 58V20q0-14 16-14h16v52z" fill="#7b2d27"/><circle cx="47" cy="34" r="2.6" fill="#f2b632"/><path d="M66 58V20q0-14 16-14h16v52z" fill="#f7ead0"/><text x="82" y="42" font-family="Cinzel, serif" font-size="22" text-anchor="middle" fill="#3b2116">?</text></svg>`,
  corsa: `<svg viewBox="0 0 120 60"><path d="M8 48h30V28h34V12h40" fill="none" stroke="#6fbf9f" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><circle cx="38" cy="38" r="8" fill="#d4553c"/><circle cx="72" cy="20" r="8" fill="#f2b632"/><path d="M106 2v18M106 2h12v9h-12" stroke="#f7ead0" stroke-width="3" fill="#f7ead0"/></svg>`
};
const INFO = {
  prato: ['Tessere d’erba: vince chi chiude il quadrato pieno più grande.', ['A turno ricevi una tessera: deve toccare di lato il tuo prato e non può toccare quello degli altri.', 'Circonda sui 4 lati un simbolo per vincerlo: S = buono scambio, F = furto di una tessera avversaria, R = roccia che blocca una casella.', 'Con un buono scambi la tessera con una delle 5 successive. Ognuno parte con 1 buono.', 'Dopo 9 turni ogni buono avanzato vale una casella singola.', 'Conta il lato del quadrato più grande tutto tuo; a parità, chi ha più caselle.']],
  altobasso: ['Componi l’equazione più vicina a 20 o a 1, e punta come a poker.', ['Hai le carte + − ÷ e 4 numeri da 0 a 10: quello bordato di verde lo vedi solo tu, gli altri li vedono tutti.', 'Devi usare tutte le carte. Prima × e ÷, poi + e −, senza parentesi. La radice √ vale solo per il numero dopo.', 'Se peschi ×, la usi al posto di + oppure di − (decidi tu).', 'Si punta con 3 numeri, poi arriva il quarto, prepari le equazioni e si punta di nuovo.', 'Dichiari Alto (20), Basso (1) o Entrambi: i due vincitori si dividono il piatto. Con Entrambi devi vincere tutti e due, altrimenti perdi.', 'A pari distanza conta la carta: per l’Alto la più alta, per il Basso la più bassa. Oro batte argento, bronzo e ferro.', '6 mani, 25 gettoni a testa.']],
  segreto: ['Ognuno ha un numero da 1 a 100 che nessuno conosce, nemmeno lui.', ['A ogni giro visiti un giocatore e usi una carta: il risultato lo vedete solo voi due.', 'Somma, Differenza (senza segno), Prodotto (solo le ultime due cifre), Divisione (il tuo diviso il suo, parte intera). Due carte per tipo.', 'Parlate, scambiatevi informazioni, mentite: fa parte del gioco.', 'Alla fine scrivi i numeri di tutti: 2 punti per ogni numero altrui, 3 per il tuo, 1 per ogni avversario che sbaglia il tuo.']],
  corsa: ['Scrivi due regole valide solo per te, poi corri al traguardo.', ['Ogni regola unisce una condizione e un effetto, per un massimo di 4 punti. Chi ha regole meno potenti parte prima.', 'Il dado ha 1, 1, 2, 3, prigione ed evasione. In prigione esci con evasione, con una carta, o al terzo tentativo.', 'Negli uffici (caselle verdi) scegli: carta evasione, tirare ancora, o cambiare la regola comune.', 'Una regola scatta solo sul tiro, mai per colpa di un’altra regola.', 'La corsa finisce quando arriva metà dei giocatori.']]
};
const rules = k => `<details class="box" id="reg-${k}"${ui['reg-' + k] ? ' open' : ''}><summary>Come si gioca</summary><p>${INFO[k][0]}</p><ul>${INFO[k][1].map(t => `<li>${t}</li>`).join('')}</ul></details>`;
const logBox = g => g.log.length ? `<div class="box det"><h3>Ultime mosse</h3>${g.log.slice(0, 12).map(t => `<p class="soft">${esc(t)}</p>`).join('')}</div>` : '';
// numero grande sopra, unità sotto, sempre allineati a destra
const score = t => { const m = /^([-−]?[\d.,]+)\s+([\s\S]*)$/.exec(String(t)); return m ? `<span class="sc"><b>${m[1].replace('-', '−')}</b><small>${m[2]}</small></span>` : `<span class="sc"><small>${t}</small></span>`; };
const pzs = n => score(n + (Math.abs(n) === 1 ? ' pezzo' : ' pezzi'));
const act1 = (g, p) => V.pend.includes(p) && !g.done && g.phase !== 'show' && V.pend.length < g.order.length;
const turn = (mine, t, wait) => mine ? `<p class="turn">${t}</p>` : `<p class="turn wait">${wait || 'Tocca a ' + V.pend.map(p => esc(nam(p))).join(', ')}</p>`;

/* ---------- schermate ---------- */
const home = () => `<div class="home">${window.Scena.round(COL.slice(0, 7).map((c, i) => ({ name: '', color: c, i, act: i === 3, bot: i === 5 })), '', '', 12)}</div>
<h1>The Family’s Plan</h1><p>Trenta giochi di testa, bluff e alleanze. Ognuno gioca dal suo telefono.</p>
<label>Il tuo nome<input id="name" maxlength="14" autocomplete="off" value="${esc(name)}"></label>
<button class="go" data-a="create">Crea una stanza</button>
<div class="row"><label class="g">Codice stanza<input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(code)}"></label><button data-a="join" style="align-self:end">Entra</button></div>
<button data-a="solo">Prova contro il computer</button>`;
const link = () => window.claude && window.claude.use ? '' : location.href.split('#')[0] + '#' + ses.code;
const GROUPS = [['Stagione 1', '#e0b050', ['prato', 'corsa', 'segreto', 'altobasso', 'esagono', 'mulino', 'cieco']], ['Stagione 2', '#ec7a66', ['togli', 'dadi', 'mancala', 'dubbio', 'piramide', 'muri', 'cecchino', 'asta', 'tigri', 'cavallo', 'grande']], ['Stagione 3', '#7cc4a4', ['pesi', 'sballo', 'maialini', 'bingo', 'roulette', 'memoria', 'rettangoli', 'cubi', 'codice', 'semaforo', 'animali', 'punti']]];
// dati per gli omini
const units = (n, a, b) => n + ' ' + (n === 1 ? a : b), seat = p => ({ name: nam(p).replace('Robo ', ''), color: col(p), i: Math.max(0, all().indexOf(p)), bot: (V.pl.find(q => q.id === p) || {}).bot });
const pts = {
  prato: (g, p) => { const q = g.sq[g.order.indexOf(p)].side; return q + '×' + q; }, altobasso: (g, p) => units(g.pl[p].chips, 'gett.', 'gett.'), corsa: (g, p) => g.fin.includes(p) ? 'arrivo' : 'pos. ' + g.pos[p], segreto: (g, p) => g.done ? units(g.score[p], 'punto', 'punti') : '',
  togli: (g, p) => units(g.pl[p].pts + g.pl[p].tok, 'punto', 'punti'), dadi: (g, p) => g.tot[p].toLocaleString('it-IT') + ' punti', mancala: (g, p) => G.mancala.tot(g.c[p]) + ' punti', piramide: (g, p) => units(g.sc[p], 'punto', 'punti'), pesi: (g, p) => g.pl[p].pen + ' pen.', maialini: (g, p) => units(g.pl[p].sc, 'punto', 'punti'),
  asta: (g, p) => units(g.pl[p].tok, 'asta', 'aste'), muri: (g, p) => g.sc ? g.sc[g.order.indexOf(p)][0] + ' cas.' : '', cavallo: (g, p) => g.pl[p].n + '/36', bingo: (g, p) => g.done ? units(g.pl[p].b.l, 'linea', 'linee') : '', mulino: (g, p) => g.b.filter(x => x === g.order.indexOf(p)).length + g.hand[g.order.indexOf(p)] + ' ped.', tigri: (g, p) => g.order.indexOf(p) ? 'tigri ' + g.eat + '/5' : 'capre ' + (g.left ? '+' + g.left : '')
};
pts.dubbio = pts.cecchino = pts.sballo = pts.altobasso; pts.esagono = pts.piramide;
const DESK = ['prato', 'corsa', 'mancala', 'muri', 'mulino', 'tigri', 'cavallo', 'esagono', 'piramide', 'pesi'];
const giro = g => g.hands ? `Mano ${g.hand} di ${g.hands}` : g.rounds ? `Giro ${g.round} di ${g.rounds}` : '';
const speak = (g, p) => { const q = g.pl && g.pl[p], many = V.pend.length > 1; if (g.done) return ''; if (g.g === 'corsa' && g.last && g.last.p === p) return ({ P: 'Prigione!', E: 'Evasione' })[g.last.f] || 'Tira ' + g.last.f; if (g.g === 'dubbio' && g.bid && g.bid.p === p) return g.bid.n + ' ' + G.dubbio.CN(g.bid.n, g.bid.c); if (g.g === 'maialini' && g.phase === 'doubt' && g.t === p) return g.ans + (g.col ? ' bianche' : ' nere'); if (q && q.last && q.in && !q.fold) return q.last.replace('Rilancia di ', '+'); return many && V.pend.includes(p) ? '…' : ''; };
const MT = ['#a9b0b8', '#e0a070', '#e6e9ee', '#f2cc5c'], DCC = ['#d9483b', '#f2b632', '#3f8a45', '#3f74c9', '#8b5cc7', '#e9e2f5'], fm = n => (n < 0 ? '−' : '') + Math.abs(n);
const cards = (g, p) => {
  const q = g.pl && g.pl[p], k = g.g, C = c => c === null || c === undefined || c < 0 && k === 'dubbio' ? { b: 1 } : { t: fm(c) };
  if (k === 'altobasso') return q.in ? [...q.nums.map(c => c.n === undefined ? { b: 1 } : { t: c.n, f: MT[c.s] }), ...(q.mul ? [{ t: '×' }] : []), ...(q.rt ? [{ t: '√' }] : [])] : [];
  if (k === 'cecchino' || k === 'sballo') return q.in ? q.c.map(C) : [];
  if (k === 'togli') { if (g.phase === 'one') return g.sel[p].map(C); const v = g.last && g.last.v.find(v => v[0] === p); return v ? v[1].map(x => ({ t: x, d: x !== v[2] })) : []; }
  if (k === 'dubbio') return q.c.map(c => c < 0 ? { b: 1 } : { t: c === 5 ? '✶' : '', f: DCC[c] });
  if (k === 'dadi') return g.order.length > 6 ? [] : g.d[p].map((n, i) => ({ t: n || '?', d: g.used[p].includes(i) && !(g.phase === 'sub' && g.sub[p] && g.sub[p].includes(i)), f: i === 9 ? '#9db9ff' : i === 10 ? '#ff9c9c' : 0 }));
  if (k === 'maialini') return [q.lo, q.up].filter(Boolean).map(x => ({ t: x }));
  if (k === 'memoria' && g.tk[p] && (g.phase === 'show' || g.done)) return g.tk[p].map(i => ({ t: ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[g.c[i].n] || g.c[i].n, r: g.c[i].s % 2 }));
  return [];
};
const outcome = (g, p) => { const q = g.pl && g.pl[p], e = g.phase === 'show' || g.done; if (!e) return ''; const w = g.res && g.res.win && g.res.win[p] ? '+' + g.res.win[p] + ' ' : ''; if (g.g === 'altobasso' && q.in && !q.fold && g.res && !g.res.solo) return w + (q.decl === 'lo' ? 'Basso ' + (Math.round(q.vl * 100) / 100).toLocaleString('it-IT') : (q.decl === 'both' ? 'Tutti e due ' : 'Alto ') + (Math.round(q.vh * 100) / 100).toLocaleString('it-IT')); if (g.g === 'cecchino' && q.h) return (q.hit ? 'Colpito! ' : w) + G.cecchino.HN[q.h[0]]; if (g.g === 'sballo' && q.in && !q.fold && q.c.every(c => c !== null)) return w + 'fa ' + fm(q.c.reduce((a, b) => a + b, 0)); if (g.g === 'memoria' && g.res) return G.memoria.PN[g.res[p][0]]; return w; };
// le mie carte, grandi, sotto il tavolo
const mano = g => {
  const q = g.pl && g.pl[ses.id], b = (t, x = '', s = '') => `<span class="card ${x}">${t}${s ? `<small>${s}</small>` : ''}</span>`; if (!q || g.done) return ''; let h = '', n = '';
  if (g.g === 'altobasso' && q.in && !(g.phase === 'build' && !q.sub)) h = q.nums.map(c => b(c.n, 's' + c.s + (c.h ? ' mine' : ''), ['ferro', 'bronzo', 'argento', 'oro'][c.s])).join('') + (q.mul ? b('×', 'o') : '') + (q.rt ? b('√', 'o') : '');
  if (g.g === 'cecchino' && q.in) h = q.c.map(c => b(c, 'o')).join('');
  if (g.g === 'sballo' && q.in && !(g.phase === 'rev' && !q.up.length)) { h = q.c.map((c, i) => b(fm(c), 'o' + (q.up.includes(i) ? '' : ' mine'))).join(''); n = 'Fai ' + fm(q.c.reduce((a, b) => a + b, 0)) + ' su ' + g.L; }
  if (g.g === 'dubbio') h = q.c.map(c => `<span class="card" style="background:${c === 5 ? 'conic-gradient(#d9483b,#f2b632,#3f8a45,#3f74c9,#8b5cc7,#d9483b)' : DCC[c]}"></span>`).join('');
  return h ? `<div class="mano">${h}${n ? `<b>${n}</b>` : ''}</div>` : '';
};
const scene = g => {
  const o = g.order.slice(), i = o.indexOf(ses.id), desk = DESK.includes(g.g), l = !desk && i > 0 ? [...o.slice(i), ...o.slice(0, i)] : o;
  const ps = l.map(p => { const q = g.pl && g.pl[p]; return { ...seat(p), score: pts[g.g](g, p), say: outcome(g, p) || speak(g, p), cards: cards(g, p), tri: g.g === 'mancala' ? g.c[p] : 0, act: !g.done && V.pend.includes(p) && (g.phase !== 'show'), out: q && (q.fold || q.in === false || q.sl === 0), crown: g.done && g.rank[0] === p }; });
  if (desk) return window.Scena.row(ps);
  const pot = g.pot || 0; return window.Scena.round(ps, g.g === 'sballo' ? 'Limite ' + g.L : pot ? 'Piatto ' + pot : giro(g), g.g === 'sballo' && pot ? 'Piatto ' + pot : pot ? giro(g) : g.g === 'dubbio' ? g.tot + ' carte' : '', pot);
};
const acc = k => (GROUPS.find(x => x[2].includes(k)) || [0, '#d4553c'])[1];
const plays = k => G[k].min === G[k].max ? G[k].min + ' giocatori' : G[k].min + '–' + G[k].max + ' giocatori';
const sheet = () => {
  const k = ui.pick, M = G[k], h = ses.host, big = V.pl.length > M.max, few = V.pl.length < M.min, S = ui.who;
  return `<div class="sheet" style="--acc:${acc(k)}"><div class="art">${ART[k]}</div><h2>${M.name}</h2><p>${INFO[k][0]}</p><p class="soft">${plays(k)}</p><ul>${INFO[k][1].map(t => `<li>${t}</li>`).join('')}</ul>${h && big ? `<h3>Chi gioca?</h3><p class="soft">Gli altri guardano.</p><div class="row">${V.pl.map(p => `<button data-a="who" data-v="${esc(p.id)}" class="${S.includes(p.id) ? 'on' : ''}">${esc(p.name)}</button>`).join('')}</div>` : ''}${h && few ? `<p>Servono almeno ${M.min} giocatori: aggiungi un automatico.</p>` : ''}<div class="foot">${h ? `<button class="go g" data-a="begin"${few || (big && (S.length < M.min || S.length > M.max)) ? ' disabled' : ''}>Comincia</button>` : ''}<button data-a="nopick"${h ? '' : ' class="g"'}>Indietro</button></div></div>`;
};
const lobby = () => {
  if (ui.pick) return sheet();
  const h = ses.host, pl = V.pl.slice().sort((a, b) => b.pz - a.pz);
  const io = V.pl.findIndex(p => me(p.id)), tav = io > 0 ? [...V.pl.slice(io), ...V.pl.slice(0, io)] : V.pl;
  return `${window.Scena.round(tav.map(p => ({ ...seat(p.id), score: units(p.pz, 'pezzo', 'pezzi'), out: !p.on, crown: p.pz > 0 && p.pz === pl[0].pz })), ses.solo ? 'Al tavolo' : esc(ses.code), ses.solo ? 'contro il computer' : 'codice stanza')}
${h && !ses.solo ? `<div class="box">${link() ? `<button class="go" data-a="copy">Copia il link d’invito</button>` : ''}<p class="soft">Tieni questo telefono acceso sulla pagina: è lui che conduce la partita.</p></div>` : ''}
<div class="box"><h2>Classifica</h2><div class="rank${h ? ' h' : ''}">${pl.map(p => `<div class="pl">${dot(p.id)}<b>${who(p.id)}${p.on ? '' : '<small>scollegato</small>'}</b>${pzs(p.pz)}${h ? me(p.id) ? '<span></span>' : `<button class="x" data-a="kick" data-v="${esc(p.id)}" aria-label="Togli ${esc(p.name)}">×</button>` : ''}</div>`).join('')}</div>${h ? `<div class="row"><button class="g" data-a="bot"${V.pl.length > 7 ? ' disabled' : ''}>Aggiungi automatico</button></div>` : ''}</div>
<h2>${h ? 'Scegli il gioco' : 'I giochi'}</h2>${h ? '' : `<p>${esc(nam(V.hid))} sta per scegliere.</p>`}<div class="tabs">${['Tutte', ...GROUPS.map(x => x[0])].map((t, i) => `<button data-a="cat" data-v="${i}" class="${(ui.cat | 0) === i ? 'on' : ''}" style="--acc:${i ? GROUPS[i - 1][1] : '#f4e4c1'}">${t}</button>`).join('')}</div>${GROUPS.filter((_, i) => !ui.cat || +ui.cat === i + 1).map(([t, c, l]) => `<section style="--acc:${c}"><h3>${t}</h3><div class="games">${l.map(k => `<button data-a="open" data-v="${k}">${ART[k]}<span>${G[k].name}</span><small>${plays(k)}</small></button>`).join('')}</div></section>`).join('')}`;
};

/* prato */
const LET = { coupon: 'S', steal: 'F', rock: 'R' };
const ghost = g => { const c = U.cellsOf(g.hand, ui.r | 0, ui.f | 0), w = Math.max(...c.map(a => a[0])), h = Math.max(...c.map(a => a[1])); ui.x = Math.max(0, Math.min(g.N - 1 - w, ui.x | 0)); ui.y = Math.max(0, Math.min(g.N - 1 - h, ui.y | 0)); return c; };
const scr = {
  prato(g, mine) {
    const pi = g.t, N = g.N, my = g.order.indexOf(ses.id), put = mine && (g.phase === 'place' || g.phase === 'final');
    if (put && ui.x === undefined) { const i = g.grid.indexOf(my); ui.x = i % N; ui.y = (i / N | 0) + 1; }
    let s = `<rect width="${N}" height="${N}" fill="#0d0826" fill-opacity=".25"/><path d="${Array.from({ length: N - 1 }, (_, i) => `M${i + 1} 0V${N}M0 ${i + 1}H${N}`).join('')}" stroke="#b08a3c55" stroke-width=".04"/>`;
    g.grid.forEach((o, i) => { const x = i % N, y = i / N | 0; if (o >= 0) { s += `<rect x="${x}" y="${y}" width="1" height="1" fill="${col(g.order[o])}"/><rect x="${x}" y="${y}" width="1" height="1" fill="url(#smusso)"/>`; const t = g.tid[i]; for (const [d, j, ok] of [[`M${x + 1} ${y}v1`, i + 1, x < N - 1], [`M${x} ${y + 1}h1`, i + N, y < N - 1]]) if (!ok || g.grid[j] !== o || g.tid[j] !== t) s += `<path d="${d}" stroke="#07050f" stroke-width=".17"/>`; } else if (o === -2) s += `<rect x="${x + .05}" y="${y + .05}" width=".9" height=".9" rx=".3" fill="#6c6690"/>`; });
    for (const i in g.bonus) s += `<circle cx="${i % N + .5}" cy="${(i / N | 0) + .5}" r=".47" fill="#e6c263"/><text x="${i % N + .5}" y="${(i / N | 0) + .78}" font-size=".78" font-weight="700" text-anchor="middle" fill="#1a1030">${LET[g.bonus[i]]}</text>`;
    if (g.lastPut) for (const i of g.lastPut) if (g.grid[i] >= 0) s += `<circle cx="${i % N + .5}" cy="${(i / N | 0) + .5}" r=".14" fill="#1c0f09"/>`;
    if (g.done || put) g.order.forEach((p, i) => { const q = g.sq[i]; if (q.side > 1 && (g.done || i === my)) s += `<rect x="${q.at % N - q.side + 1.1}" y="${(q.at / N | 0) - q.side + 1.1}" width="${q.side - .2}" height="${q.side - .2}" fill="none" stroke="#1c0f09" stroke-width=".2"/>`; });
    let ok = null; if (put) { const c = ghost(g); ok = U.place(g, my, c, ui.x, ui.y); for (const [a, b] of c) s += `<rect x="${a + ui.x + .06}" y="${b + ui.y + .06}" width=".88" height=".88" fill="${ok ? col(ses.id) : '#fff'}" stroke="${ok ? '#4fe0a0' : '#ff5470'}" stroke-width=".2" opacity=".9"/>`; }
    if (mine && ui.sel >= 0 && !put) s += `<rect x="${ui.sel % N}" y="${ui.sel / N | 0}" width="1" height="1" fill="none" stroke="#ff5470" stroke-width=".25"/>`;
    const T = { place: 'Posa la tua tessera', final: 'Usa un buono per una casella singola', rock: 'Hai vinto una roccia: tocca una casella vuota da bloccare', steal: 'Furto: tocca una tessera avversaria da portare nel tuo prato' };
    return (g.done ? '' : turn(mine, T[g.phase])) + `<svg class="board" id="board" viewBox="0 0 ${N} ${N}" role="img" aria-label="Prato di gioco">${s}</svg>` +
      (put ? `${g.can ? '' : `<p>Questa tessera non entra da nessuna parte: ${g.phase === 'place' && !g.used && g.coup[my] ? 'usa un buono o passa.' : 'passa il turno.'}</p>`}<div class="pad"><button data-a="mv" data-v="-1,0" aria-label="Sinistra">←</button><button data-a="mv" data-v="0,-1" aria-label="Su">↑</button><button data-a="mv" data-v="0,1" aria-label="Giù">↓</button><button data-a="mv" data-v="1,0" aria-label="Destra">→</button><button data-a="rot" aria-label="Ruota">↻</button><button data-a="flip" aria-label="Specchia">⇄</button></div><div class="row"><button class="go g" data-a="put"${ok ? '' : ' disabled'}>Posa qui</button><button data-a="skip">${ui.sure ? 'Confermi?' : 'Passa'}</button></div>` : mine ? `<button class="go" data-a="target"${ui.sel >= 0 ? '' : ' disabled'}>Conferma casella</button>` : '') +
      (g.phase === 'place' ? `<div class="box"><div class="row"><h3 class="g">Prossime tessere</h3>${mine && g.coup[my] && !g.used ? '<span class="soft">tocca per usare un buono</span>' : ''}</div><div class="row tiles">${mine ? '' : `<div class="shp now">${shape(g.hand, col(g.order[pi]), 8)}</div>`}${g.q.map((h, k) => `<button class="shp" data-a="coupon" data-v="${k}"${mine && g.coup[my] && !g.used ? '' : ' disabled'} aria-label="Tessera ${k + 1}">${shape(h, '#f7ead0', 8)}</button>`).join('')}</div></div>` : '') +
      (mine && g.phase === 'place' ? `<p class="soft">Buoni scambio: ${g.coup[my]}. S scambio, F furto, R roccia.</p>` : '') + `<div class="box det"><p>${g.done ? 'Classifica' : 'Turno ' + g.round + ' di ' + g.rounds}</p><table><tr><th>Giocatore</th><th>Quadrato</th><th>Caselle</th><th>Buoni</th></tr>${g.order.map((p, i) => `<tr><td><span class="row">${dot(p)} ${who(p)}</span></td><td><b>${g.sq[i].side}×${g.sq[i].side}</b></td><td>${g.sq[i].area}</td><td>${g.coup[i]}</td></tr>`).join('')}</table></div>`;
  },
  altobasso(g, mine) {
    const S = ['ferro', 'bronzo', 'argento', 'oro'], OP = { '+': '+', '-': '−', '/': '÷', '*': '×', r: '√' }, my = g.pl[ses.id];
    const card = (c, x = '') => c.h && c.n === undefined ? '<span class="card h">?</span>' : `<span class="card s${c.s} ${x}">${c.n}<small>${S[c.s]}</small></span>`;
    const ops = q => (q.mul ? '<span class="card o">×</span>' : '') + (q.rt ? '<span class="card o">√</span>' : '');
    const eqs = (t, q) => t.map(x => typeof x === 'number' ? q.nums[x].n : OP[x]).join(' ').replace(/√ /g, '√'), F = v => v === null || v === undefined ? '' : (Math.round(v * 1000) / 1000).toLocaleString('it-IT');
    let top = '';
    if (!g.done) {
      const f = V.pend, need = my ? g.max - my.inv : 0;
      if (g.phase === 'bet1' || g.phase === 'bet2') {
        top = turn(mine, need ? 'Tocca a te: servono ' + need + ' gettoni per restare' : 'Tocca a te: passa o rilancia');
        if (mine) { const mx = my.chips - need, can = mx > 0; ui.up = Math.max(1, Math.min(mx, ui.up || 2)); top += `<div class="row"><button data-a="act" data-v='{"t":"fold"}'>Lascia</button><button class="g go" data-a="act" data-v='{"t":"call"}'>${need ? (my.chips <= need ? 'Tutto (' + my.chips + ')' : 'Vedi ' + need) : 'Passa'}</button></div>${can ? `<div class="row"><button data-a="up" data-v="-1" aria-label="Meno">−</button><button class="g" data-a="raise">Rilancia di ${ui.up}</button><button data-a="up" data-v="1" aria-label="Più">+</button><button data-a="up" data-v="5">+5</button></div>` : ''}`; }
      } else if (g.phase === 'build') {
        top = turn(mine, 'Prepara le equazioni', my && my.sub ? 'Equazioni pronte. Mancano: ' + f.map(p => esc(nam(p))).join(', ') : '');
        if (mine) {
          ui.w = ui.w || 'hi'; const t = ui[ui.w] || [], v = val(ui.w), used = x => t.includes(x), av = my.mul ? ['+', '-', '*', '/'] : ['+', '-', '/'], pm = my.mul && (used('+') || used('-'));
          top += `<div class="row">${[['hi', 'Alto, verso 20'], ['lo', 'Basso, verso 1']].map(([k, n]) => `<button class="g${ui.w === k ? ' on' : ''}" data-a="w" data-v="${k}">${n}${val(k) !== null ? ' ✓' : ''}</button>`).join('')}</div>
<div class="eq">${t.map(x => typeof x === 'number' ? card(my.nums[x]) : `<span class="card o">${OP[x]}</span>`).join('') || '<span class="soft">Tocca le carte nell’ordine che vuoi</span>'}</div>
<div class="row"><span class="g val">${v === null ? '= …' : '= ' + F(v)}</span><button data-a="bk">Cancella</button><button data-a="clr">Svuota</button></div>
<div class="row">${my.nums.map((c, i) => `<button class="card s${c.s}${used(i) ? ' used' : ''}" data-a="tk" data-v="${i}"${used(i) ? ' disabled' : ''}>${c.n}<small>${S[c.s]}</small></button>`).join('')}</div>
<div class="row">${[...av, ...(my.rt ? ['r'] : [])].map(o => { const d = used(o) || (pm && (o === '+' || o === '-')); return `<button class="card o${d ? ' used' : ''}" data-a="tk" data-v="${o}"${d ? ' disabled' : ''}>${OP[o]}</button>`; }).join('')}</div>
<div class="row"><button class="go g" data-a="eq"${val('hi') === null && val('lo') === null ? ' disabled' : ''}>Ho finito</button><button data-a="act" data-v='{"t":"fold"}'>Lascia</button></div>`;
        }
      } else if (g.phase === 'decl') {
        top = turn(mine, 'Dichiara: per cosa giochi?', my && my.decl ? 'Dichiarato. Mancano: ' + f.map(p => esc(nam(p))).join(', ') : '');
        if (mine) top += `<div class="row">${[['hi', 'Alto'], ['lo', 'Basso'], ['both', 'Entrambi']].map(([d, n]) => `<button class="g go" data-a="act" data-v='{"t":"decl","d":"${d}"}'${(d !== 'lo' && !my.hi) || (d !== 'hi' && !my.lo) ? ' disabled' : ''}>${n}</button>`).join('')}</div>`;
        if (my && !my.fold) top += `<p>${my.hi ? 'Alto: ' + eqs(my.hi, my) + ' = ' + F(G.altobasso.evalEq(my.hi, my)) : ''}${my.hi && my.lo ? '<br>' : ''}${my.lo ? 'Basso: ' + eqs(my.lo, my) + ' = ' + F(G.altobasso.evalEq(my.lo, my)) : ''}</p>`;
      } else top = turn(mine, 'Fine della mano ' + g.hand) + (mine ? `<button class="go" data-a="act" data-v="{}">Avanti</button>` : '');
    }
    const DN = { hi: 'Alto', lo: 'Basso', both: 'Entrambi' };
    return top + `<div class="box det"><div class="row"><h3 class="g">Mano ${g.hand} di ${g.hands}</h3>${g.pot ? `<span class="val">Piatto ${g.pot}</span>` : ''}</div>${g.order.map(p => { const q = g.pl[p], sh = (g.phase === 'show' || g.done) && g.res && !g.res.solo && !q.fold && q.in; return `<div class="seat${act1(g, p) ? ' act' : ''}${q.fold || !q.in ? ' out' : ''}"><div class="row">${dot(p)}<b class="g">${who(p)}</b>${score(q.chips + ' gettoni' + (g.res && g.res.win[p] && (g.phase === 'show' || g.done) ? ` (+${g.res.win[p]})` : ''))}</div>${q.in ? `<div class="row sm">${q.nums.map(c => card(c, me(p) && c.h ? 'mine' : '')).join('')}${ops(q)}<span class="soft">${[esc(q.last || ''), q.inv && g.phase !== 'show' && !g.done ? 'nel piatto ' + q.inv : ''].filter(Boolean).join(' · ')}</span></div>` : ''}${sh ? `<p><b>${DN[q.decl]}</b>: ${[q.decl !== 'lo' ? eqs(q.hi, q) + ' = ' + F(q.vh) : '', q.decl !== 'hi' ? eqs(q.lo, q) + ' = ' + F(q.vl) : ''].filter(Boolean).join(' e ')}</p>` : ''}</div>`; }).join('')}</div>`;
  },
  segreto(g, mine) {
    const C = { sum: 'Somma', diff: 'Differenza', prod: 'Prodotto', div: 'Divisione' }, oth = g.order.filter(p => !me(p)), inG = g.order.includes(ses.id);
    const N = p => me(p) ? 'Tu' : esc(nam(p)), line = c => ({ sum: `${N(c.a)} + ${N(c.b)} = <b>${c.v}</b>`, diff: `Differenza tra ${N(c.a)} e ${N(c.b)} = <b>${c.v}</b>`, prod: `${N(c.a)} × ${N(c.b)} finisce con <b>${String(c.v).padStart(2, '0')}</b>`, div: `${N(c.a)} ÷ ${N(c.b)} = <b>${c.v}</b> (intero)` })[c.c];
    let t = '';
    if (g.done) t = `<div class="box"><h3>I numeri segreti</h3><div class="scroll"><table><tr><th>Chi</th><th>Numero</th><th>Ha indovinato</th><th>Punti</th></tr>${g.order.map(p => `<tr><td><span class="row">${dot(p)} ${who(p)}</span></td><td><b>${g.num[p]}</b></td><td>${g.order.filter(q => g.gs[p][q] === g.num[q]).map(q => q === p ? 'il proprio' : esc(nam(q))).join(', ') || 'nessuno'}</td><td><b>${g.score[p]}</b></td></tr>`).join('')}</table></div></div>`;
    else if (g.phase === 'visit') {
      t = turn(mine, `Giro ${g.round} di ${g.rounds}: chi visiti?`, g.mine ? 'Scelta fatta. Mancano: ' + V.pend.map(p => esc(nam(p))).join(', ') : '');
      if (mine) t += `<div class="row">${oth.map(p => `<button data-a="set" data-k="to" data-v="${esc(p)}" class="${ui.to === p ? 'on' : ''}">${esc(nam(p))}</button>`).join('')}</div><p>Con quale carta?</p><div class="row">${Object.keys(C).map(c => `<button data-a="set" data-k="c" data-v="${c}" class="${ui.c === c ? 'on' : ''}"${g.cards[c] ? '' : ' disabled'}>${C[c]} (${g.cards[c]})</button>`).join('')}</div><button class="go" data-a="visit"${ui.to && ui.c ? '' : ' disabled'}>Entra nella stanza</button>`;
    } else {
      t = turn(mine, 'Scrivi i numeri che pensi di aver capito', 'Risposte inviate. Mancano: ' + V.pend.map(p => esc(nam(p))).join(', '));
      if (mine) { ui.gs = ui.gs || {}; t += `<div class="box">${g.order.map(p => `<label class="pl">${dot(p)}<b>${me(p) ? 'Il tuo numero' : esc(nam(p))}</b><input style="width:90px" inputmode="numeric" maxlength="3" id="gs-${esc(p)}" data-gs="${esc(p)}" value="${esc(ui.gs[p] || '')}"></label>`).join('')}<button class="go" data-a="guess">Invia le risposte</button></div>`; }
    }
    if (!g.done && inG) t += `<div class="box"><h3>I tuoi indizi</h3>${g.clues.length ? `<div class="indizi">${g.clues.slice().reverse().map(c => `<p>${line(c)}</p>`).join('')}</div>` : '<p class="soft">Compariranno qui dopo la prima visita.</p>'}</div><div class="box det"><label>Appunti<textarea id="notes" rows="3">${esc(ui.notes || '')}</textarea></label></div>`;
    if (!g.done && g.visits.length) t += `<div class="box det"><h3>Visite del giro scorso</h3>${g.visits.map(([a, b]) => `<p>${esc(nam(a))} da ${esc(nam(b))}</p>`).join('')}</div>`;
    return t;
  },
  corsa(g, mine) {
    const M = G.corsa, L = M.LEN, D = { P: 'Prigione', E: 'Evasione' }, rt = r => `Se ${M.COND[r.c][0]}, ${M.EFF[r.e][0]}`;
    if (g.phase === 'setup') {
      ui.rr = ui.rr || [{ c: 'd1', e: 'a4' }, { c: 'pass', e: 'card' }]; const sel = (i, k, o) => `<select id="rr${i}${k}" data-rr="${i}${k}" aria-label="${k === 'c' ? 'Condizione' : 'Effetto'} ${i + 1}">${Object.entries(o).map(([v, t]) => `<option value="${v}"${ui.rr[i][k] === v ? ' selected' : ''}>${t[0]} · ${t[1]}</option>`).join('')}</select>`;
      return turn(mine, 'Scrivi le tue due regole', 'Regole pronte. Mancano: ' + V.pend.map(p => esc(nam(p))).join(', ')) + (mine ? ui.rr.map((r, i) => { const c = M.cost(r); return `<div class="box"><div class="row"><h3 class="g">Regola ${i + 1}</h3><b style="color:${c > 4 ? 'var(--hot)' : 'var(--mint)'}">${c} punti su 4</b></div><label>Se…${sel(i, 'c', M.COND)}</label><label>allora…${sel(i, 'e', M.EFF)}</label></div>`; }).join('') + `<p class="soft">Meno punti usi, prima parti.</p><button class="go" data-a="rules"${ui.rr.some(r => M.cost(r) > 4) || ui.rr[0].c === ui.rr[1].c ? ' disabled' : ''}>Conferma le regole</button>${ui.rr[0].c === ui.rr[1].c ? '<p>Scegli due condizioni diverse.</p>' : ''}` : '');
    }
    const on = i => g.order.filter(p => g.pos[p] === i).map(dot).join(''), cells = []; for (let r = 0; r < L / 6; r++) { const a = Array.from({ length: 6 }, (_, c) => r * 6 + c + 1); cells.push(...(r % 2 ? a.reverse() : a)); }
    let t = g.done ? '' : turn(mine, g.phase === 'office' ? 'Sei in un ufficio: scegli' : g.jail[ses.id] ? 'Sei in prigione: tira per uscire' : 'Tocca a te: tira il dado');
    if (g.last) t += `<div class="row"><span class="die${D[g.last.f] ? ' t' : ''}">${D[g.last.f] || g.last.f}</span><p class="g"><b>${who(g.last.p)}</b> ${esc(g.last.tx.join(', '))}</p></div>`;
    if (mine && g.phase === 'roll') t += `<div class="row"><button class="go g" data-a="act" data-v='{"t":"roll"}'>Tira il dado</button>${g.jail[ses.id] && g.cards[ses.id] ? `<button data-a="act" data-v='{"t":"roll","card":true}'>Usa carta evasione</button>` : ''}</div>`;
    if (mine && g.phase === 'office') t += `<div class="row"><button class="g" data-a="act" data-v='{"o":"card"}'>Carta evasione</button><button class="g" data-a="act" data-v='{"o":"again"}'>Tira ancora</button></div><p>Oppure cambia la regola comune:</p>${Object.entries(M.GROUP).filter(([k]) => k !== g.group).map(([k, n]) => `<button data-a="act" data-v='{"o":"group","g":"${k}"}'>${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}`;
    return t + `<div class="box"><p>Regola comune: <b>${M.GROUP[g.group]}</b></p><div class="row"><span>Via</span>${on(0)}</div><div class="track">${cells.map(i => `<div class="${i === L ? 'fin' : M.OFF.includes(i) ? 'off' : i % 5 ? '' : 'five'}"><i>${i === L ? 'Arrivo' : i}</i>${on(i)}</div>`).join('')}</div></div><div class="box det">${g.order.map(p => `<div class="seat${act1(g, p) ? ' act' : ''}"><div class="row">${dot(p)}<b class="g">${who(p)}</b>${score((g.fin.includes(p) ? 'arrivato' : g.pos[p] + ' posizione') + (g.jail[p] ? ' · in prigione' : '') + (g.cards[p] ? ' · carte ' + g.cards[p] : ''))}</div>${(g.rules[p] || []).map(r => `<p class="soft">${rt(r)}</p>`).join('')}</div>`).join('')}</div>`;
  }
};
const val = k => { const t = ui[k], p = V && V.g && V.g.pl && V.g.pl[ses.id]; return t && t.length && p ? G.altobasso.evalEq(t, p) : null; };
const SEND = {};
const ends = g => `<div class="win">${window.Scena.solo(seat(g.rank[0]))}<h2>${me(g.rank[0]) ? 'Hai vinto!' : 'Vince ' + esc(nam(g.rank[0]))}</h2></div><div class="box"><div class="rank e">${g.rank.map((p, i) => `<div class="pl"><span class="val">${i + 1}</span>${dot(p)}<b>${who(p)}</b>${pzs(V.prize && V.prize[p] || 0)}</div>`).join('')}</div>${ses.host ? '<button class="go" data-a="lobby">Scegli un altro gioco</button>' : '<p class="soft">Chi ha creato la stanza sceglie il prossimo gioco.</p>'}</div>`;

// mentre il dito è giù non si ridisegna, altrimenti il tocco andrebbe perso
let press = false, dirty = false;
const release = () => setTimeout(() => { press = false; if (dirty) { dirty = false; draw(); } }, 40);
addEventListener('pointerdown', () => { press = true; }, true); for (const x of ['pointerup', 'pointercancel', 'blur']) addEventListener(x, release, true);
let ov = '';
// tutto in una schermata: sposta i dettagli nel foglio, poi stringe tavolo, tabellone e infine il resto
const fit = () => {
  const T = $('.tutto'); if (!T) return; const box = $('.campo'), F = $('#foglio'); if (ov === 'det' && F && !V.g.done) T.querySelectorAll('.det').forEach(e => F.prepend(e)); T.querySelectorAll('.det').forEach(e => e.remove());
  const A = box.clientHeight, W = box.clientWidth, S = T.querySelector('.scena'), over = () => T.scrollHeight - A;
  if (S && over() > 0) { const h = S.getBoundingClientRect().height, lo = S.classList.contains('fila') ? 84 : 205; S.style.height = Math.max(lo, h - over()) + 'px'; }
  const B = T.querySelector('.board,.track,.kn,.sedici'); if (B && over() > 0) { const r = B.getBoundingClientRect(), h = Math.max(r.height * .72, r.height - over()); B.style.width = r.width * h / r.height + 'px'; B.style.justifySelf = 'center'; }
  let k = 1; for (let i = 0; i < 9 && T.scrollHeight * k > A + 1; i++) { k = Math.max(.5, k * Math.max(.9, Math.sqrt(A / (T.scrollHeight * k))) - .004); T.style.width = W / k + 'px'; }
  if (k < 1) T.style.transform = `scale(${k})`; T.style.left = '0';
  const free = A - T.scrollHeight * k; if (free > 24 && k === 1) T.style.paddingTop = Math.min(26, free / 3) + 'px';
};
let vh = innerHeight; addEventListener('resize', () => { if (Math.abs(innerHeight - vh) > 1 && !/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) { vh = innerHeight; draw(); } }); if (document.fonts) document.fonts.ready.then(() => draw());
const away = g => ses.host && !g.done ? V.pl.filter(p => !p.on && V.pend.includes(p.id)).map(p => `<button data-a="subst" data-v="${esc(p.id)}">${esc(p.name)} è scollegato: salta il suo turno</button>`).join('') : '';
function draw() {
  if (PF.frozen) return; if (press) { dirty = true; return; }
  const f = document.activeElement, fi = f && f.id, ss = f && 'selectionStart' in f ? [f.selectionStart, f.selectionEnd] : null; let h;
  if (!ses) h = home();
  else if (!V) h = `<h1 style="padding-top:24px">Stanza ${esc(ses.code)}</h1><p>${ses.nonet ? 'Da qui non riesco a collegarmi agli altri telefoni. Puoi giocare contro il computer.' : 'Mi collego al telefono di chi ha creato la stanza. Se non succede nulla, controlla il codice e che la sua pagina sia aperta.'}</p><button data-a="leave">Torna indietro</button>`;
  else {
    const g = V.g, mine = g && V.pend.includes(ses.id);
    h = `<div id="top" class="${g ? 'in' : ''}"><b>${g ? G[g.g].name + (giro(g) ? `<small>${giro(g)}</small>` : '') : 'The Family’s Plan'}</b>${g ? '<button data-a="ov" data-v="reg">Regole</button><button data-a="ov" data-v="det">Dettagli</button>' : ''}<button data-a="${g && ses.host ? 'stop' : 'leave'}">${ui.sure2 ? 'Confermi?' : g ? 'Esci' : 'Esci'}</button></div>${ses.nonet && ses.host && !ses.solo && !g ? '<p>Da qui non riesco a collegarmi agli altri telefoni: puoi giocare contro il computer.</p>' : ''}`;
    if (!g) h += lobby();
    else {
      const out = scr[g.g](g, mine), guest = g.order.includes(ses.id) ? '' : '<p>Guardi questa partita e giochi la prossima.</p>';
      h += `<div class="campo"><div class="tutto">${g.done ? ends(g) + '<button data-a="ov" data-v="det">Guarda com’è finita</button>' : guest + scene(g) + (g.log.length ? `<p class="ultima">${esc(g.log[0])}</p>` : '') + away(g) + `<div class="${DESK.includes(g.g) ? 'wood' : 'plain'}">${mano(g)}${out}</div>`}</div></div>`;
      h += `<div class="velo" id="ov"${ov ? '' : ' hidden'}><div class="foglio"><div class="row"><h2 class="g">${ov === 'reg' ? 'Come si gioca' : 'Dettagli'}</h2><button data-a="ov" data-v="">Chiudi</button></div><div id="foglio">${ov === 'reg' ? `<p>${INFO[g.g][0]}</p><ul>${INFO[g.g][1].map(t => `<li>${t}</li>`).join('')}</ul>` : ov ? (g.done ? scene(g) + out : '') + logBox(g) : ''}</div></div></div>`;
    }
  }
  const keep = $('#foglio') ? $('#foglio').parentNode.scrollTop : 0; $('#app').innerHTML = h; document.documentElement.classList.toggle('ing', !!(V && V.g && ses)); fit(); if (ov && $('#foglio')) $('#foglio').parentNode.scrollTop = keep; $('#app').style.setProperty('--acc', V && V.g ? acc(V.g.g) : '#e0b050'); if (fi) { const e = document.getElementById(fi); if (e) { e.focus({ preventScroll: true }); if (ss && ss[0] !== null) try { e.setSelectionRange(...ss); } catch { } } }
}

/* ---------- comandi ---------- */
const need = () => { if (name.trim()) return true; say('Scrivi prima il tuo nome'); const e = $('#name'); if (e) e.focus(); return false; };
const twice = (k, f) => { if (ui[k]) { ui[k] = 0; f(); } else { ui[k] = 1; draw(); setTimeout(() => { if (ui[k]) { ui[k] = 0; draw(); } }, 3000); } };
const A = {
  create() { if (need()) { wake(); host.start(false); } }, solo() { if (!name.trim()) name = 'Tu'; host.start(true); },
  join() { if (!need()) return; if (!/^[A-Z]{4}$/.test(code)) return say('Il codice è di 4 lettere'); wake(); const k = ls.get('id-' + code) || uid(); ls.set('id-' + code, k); enter({ code, id: k }); },
  leave() { V ? twice('sure2', leave) : leave(); }, stop() { twice('sure2', () => { H.g = null; H.prize = null; host.push(); }); }, lobby() { ov = ''; H.g = null; H.prize = null; host.push(); },
  copy() { const l = link(); navigator.clipboard.writeText(l).then(() => say('Link copiato: mandalo in famiglia'), () => say(l)); },
  kick(v) { H.pl = H.pl.filter(p => p.id !== v); host.push(); }, bot() { host.bot(); host.push(); }, subst(v) { const g = H.g; if (g && !g.done && G[g.g].pending(g).includes(v)) { G[g.g].auto(g, v, false); host.after(); host.push(); } }, ov(v) { ov = v; draw(); }, open(v) { ui.pick = v; ui.who = [ses.id]; draw(); scrollTo(0, 0); }, cat(v) { ui.cat = +v; draw(); }, play(v) { A.open(v); }, who(v) { const i = ui.who.indexOf(v); if (i >= 0) ui.who.splice(i, 1); else ui.who.push(v); draw(); }, begin() { ov = ''; host.play(ui.pick, V.pl.length > G[ui.pick].max ? ui.who : null); scrollTo(0, 0); }, nopick() { ui.pick = null; draw(); },
  act(v) { act(JSON.parse(v)); }, mv(v) { const [x, y] = v.split(',').map(Number); ui.x += x; ui.y += y; draw(); }, rot() { ui.r = ((ui.r | 0) + 1) % 4; draw(); }, flip() { ui.f = ui.f ? 0 : 1; draw(); },
  put() { act({ t: 'place', rot: ui.r | 0, flip: ui.f | 0, x: ui.x, y: ui.y }); }, skip() { twice('sure', () => act({ t: 'skip' })); }, coupon(v) { ui.r = ui.f = 0; act({ t: 'coupon', k: +v }); }, target() { act({ t: V.g.phase, i: ui.sel }); ui.sel = -1; },
  up(v) { ui.up += +v; draw(); }, raise() { act({ t: 'raise', x: ui.up }); }, w(v) { ui.w = v; draw(); },
  tk(v) { const t = ui[ui.w] = ui[ui.w] || [], x = /\d/.test(v) ? +v : v, l = t[t.length - 1], num = typeof x === 'number', wantNum = l === undefined || typeof l !== 'number'; if (num || x === 'r' ? !wantNum || (x === 'r' && l === 'r') : wantNum) return say(wantNum ? 'Ora serve un numero' : 'Ora serve un segno'); t.push(x); draw(); },
  bk() { ui[ui.w].pop(); draw(); }, clr() { ui[ui.w] = []; draw(); }, eq() { act({ t: 'eq', hi: ui.hi, lo: ui.lo }); },
  set(v, e) { ui[e.dataset.k] = e.dataset.k === 'c' && !v ? [] : v; draw(); }, visit() { act({ t: 'visit', to: ui.to, c: ui.c }); }, guess() { act({ t: 'guess', g: ui.gs }); }, rules() { act({ r: ui.rr }); }
};
$('#app').addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) return A[b.dataset.a](b.dataset.v, b);
  const s = e.target.closest('#board'); if (s && V && V.g && V.pend.includes(ses.id)) {
    const r = s.getBoundingClientRect(), N = V.g.N, x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N);
    if (V.g.phase === 'rock' || V.g.phase === 'steal') ui.sel = y * N + x; else { const c = U.cellsOf(V.g.hand, ui.r | 0, ui.f | 0); ui.x = x - (Math.max(...c.map(a => a[0])) >> 1); ui.y = y - (Math.max(...c.map(a => a[1])) >> 1); } draw();
  }
});
$('#app').addEventListener('input', e => {
  const t = e.target; if (t.id === 'name') { name = t.value; ls.set('name', name); } if (t.id === 'code') { code = t.value.toUpperCase().replace(/[^A-Z]/g, ''); t.value = code; }
  if (t.id === 'notes') ui.notes = t.value; if (t.dataset.ui) ui[t.dataset.ui] = t.value; if (t.dataset.gs) ui.gs[t.dataset.gs] = t.value.replace(/\D/g, ''); if (t.dataset.rr) { ui.rr[+t.dataset.rr[0]][t.dataset.rr[1]] = t.value; draw(); }
});
$('#app').addEventListener('toggle', e => { if (e.target.id) ui[e.target.id] = e.target.open; }, true);

/* riprende la stanza dopo un ricaricamento */
const PF = window.PF = { pts, DESK, score, act1, G, esc, dot, who, nam, me, col, turn, say, A, scr, ART, INFO, SEND, act: x => act(x), draw: () => draw(), get ui() { return ui; }, get V() { return V; }, get ses() { return ses; }, frozen: false, boot() {
  const old = ls.get('ses'); if (old && old.host) H = ls.get('host'); if (H && H.g && !G[H.g.g]) H.g = null;
  if (old && (!old.host || (H && H.code === old.code)) && (!code || code === old.code)) enter(old); else draw();
} };
}
