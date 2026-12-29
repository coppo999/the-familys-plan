// Incisioni dorate dei giochi, in stile tarocchi. Ultimo file: poi avvia l'app.
{
const P = window.PF, D = '#120c2b', n = (a, f) => Array.from({ length: a }, (_, i) => f(i)).join(''), p = (d, x = '') => `<path d="${d}" ${x}/>`, c = (x, y, r, a = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`, q = (x, y, w, h, a = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`, t = (x, y, s, z = 20) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" font-family="Grenze Gotisch,serif" font-weight="700" fill="url(#go)" stroke="none">${s}</text>`;
const G0 = 'fill="url(#go)" stroke="none"', card = (x, y, r, s) => `<g transform="translate(${x} ${y}) rotate(${r})">${q(-11, -16, 22, 32, 'rx="2"')}${q(-8.500, -13.500, 17, 27, 'stroke-width=".7"')}${s}</g>`;
const cube = (x, y, s) => p(`M${x} ${y - s}l${s * .87} ${s / 2}v${s}l${-s * .87} ${s / 2}l${-s * .87} ${-s / 2}v${-s}z`) + p(`M${x - s * .87} ${y - s / 2}l${s * .87} ${s / 2}l${s * .87} ${-s / 2}M${x} ${y}v${s}`);
const hex = (x, y, s) => p('M' + n(6, i => `${(x + Math.sin(i * 1.0472) * s).toFixed(1)} ${(y - Math.cos(i * 1.0472) * s).toFixed(1)}${i < 5 ? 'L' : 'z'}`));
const I = {
  prato: p('M26 42h16V30h18v12h16v30H60v12H42V66H26z') + p('M42 42v24M60 42v30M42 54h34M26 54h16M51 30v12M51 66v18', 'stroke-width="1"') + c(51, 54, 5),
  corsa: p('M34 84V50h-5V38h7v5h6v-5h7v5h6v-5h7v5h5V38h4v12h-5v34z') + p('M43 84V70q7-11 14 0v14M50 38V24l12 4-12 5') + p('M34 58h32M40 50v8M54 50v8M36 66h7M58 66h8M36 75h7M58 75h8', 'stroke-width=".8"'),
  segreto: p('M30 86V52q0-18 20-28 20 10 20 28v34z') + p('M35 86V54q0-14 15-22 15 8 15 22v32', 'stroke-width=".9"') + c(50, 58, 5, G0) + p('M47.500 61h5l3 13h-11z', G0) + p('M35 66h8M57 66h8M35 78h30', 'stroke-width=".9"'),
  altobasso: p('M50 26v54M36 82h28M42 82l8-8 8 8M24 38q26-10 52 0') + p('M24 38l-8 22h16zM76 38l-8 14h16z', 'fill="none" stroke-width="1"') + p('M14 60q10 12 20 0zM66 52q10 12 20 0z') + c(50, 27, 4, G0),
  esagono: hex(50, 42, 14) + hex(37.900, 63, 14) + hex(62.100, 63, 14) + t(50, 48, 'VII', 14) + t(38, 69, 'IX', 14) + t(62, 69, 'IV', 14),
  mulino: q(24, 30, 52, 52) + q(33, 39, 34, 34) + q(42, 48, 16, 16) + p('M50 30v18M50 64v18M24 56h18M58 56h18') + [[24, 30], [50, 30], [76, 30], [42, 56], [67, 73]].map(([x, y]) => c(x, y, 3.600, G0)).join(''),
  cieco: p('M20 56q30-28 60 0-30 28-60 0z') + c(50, 56, 12) + c(50, 56, 5, G0) + p('M26 34l-6-8M38 29l-3-10M50 27V17M62 29l3-10M74 34l6-8') + p('M22 80L78 32', 'stroke-width="4"'),
  togli: card(40, 56, -12, t(0, 7, 'III', 17)) + card(62, 56, 12, t(0, 7, 'VIII', 14)) + p('M50 44l28 26M78 44L50 70', 'stroke-width="2.600"'),
  dadi: cube(38, 46, 17) + cube(63, 65, 17) + [[38, 38], [30, 52], [30, 60], [46, 56], [63, 57], [55, 71], [55, 79], [71, 71], [71, 79]].map(([x, y]) => c(x, y, 1.900, G0)).join(''),
  mancala: c(50, 56, 30) + n(8, i => c((50 + Math.cos(i * .7854) * 21).toFixed(1), (56 + Math.sin(i * .7854) * 21).toFixed(1), 6.500)) + c(50, 56, 9) + n(8, i => p(`M50 56l${(Math.cos(i * .7854 + .39) * 9).toFixed(1)} ${(Math.sin(i * .7854 + .39) * 9).toFixed(1)}`, 'stroke-width=".8"')),
  dubbio: p('M26 32q12 2 24-8 12 10 24 8 2 38-24 54-26-16-24-54z') + p('M31 37q10 1 19-6 9 7 19 6 1 30-19 43-20-13-19-43z', 'stroke-width=".9"') + t(50, 67, '?', 38),
  piramide: p('M50 24L82 84H18z') + p('M39.300 44h21.400M28.700 64h42.600M50 44L39.300 64M50 44l10.700 20M28.700 64L39 84M50 84L39.300 64M50 84l10.700-20M61 84l10.300-20', 'stroke-width=".9"') + p('M43 38q7-6 14 0-7 6-14 0z') + c(50, 38, 2, G0),
  muri: p('M20 84V46h9v-8h10v8h7v-8h10v8h7v-8h10v8h7v38z') + p('M20 56h60M20 65h60M20 74h60M32 46v10M50 46v10M68 46v10M26 56v9M41 56v9M59 56v9M74 56v9M32 65v9M50 65v9M68 65v9M26 74v10M41 74v10M59 74v10M74 74v10', 'stroke-width=".9"'),
  cecchino: c(50, 56, 28) + c(50, 56, 19) + c(50, 56, 10) + p('M50 20v18M50 74v18M14 56h18M68 56h18') + p('M50 56L78 28', 'stroke-width="2.600"') + p('M72 26l8-6 1 6 6 1-6 8-8-1z', G0) + c(50, 56, 3, G0),
  asta: p('M30 24h40v6H30zM30 82h40v6H30z') + p('M34 30q0 18 13 26-13 8-13 26h32q0-18-13-26 13-8 13-26z') + p('M39 42h22q-3 8-11 13-8-5-11-13zM38 82q2-10 12-12 10 2 12 12z', G0) + p('M50 56v14', 'stroke-width="1"'),
  tigri: p('M50 88q-14-12-15-34l-6-8 12 2q9-6 18 0l12-2-6 8q-1 22-15 34z') + p('M40 46Q18 46 20 26q8 12 24 14M60 46q22 0 20-20-8 12-24 14') + p('M41 58l6 3M59 58l-6 3M46 76h8l-4 5z', 'stroke-width="2.200"') + p('M44 86q6 8 12 0', 'stroke-width="1"'),
  cavallo: p('M32 86h38v-6H36zM37 80q-1-14 13-24-8 4-16 3l-4-6 12-18 2-9 7 7q20 4 19 28 0 10-5 19z') + c(48, 43, 2, G0) + p('M56 38q8 8 6 24M35 54l5-2', 'stroke-width="1"'),
  grande: p('M36 86V54h-9l16-24 16 24h-9v32z') + p('M73 38v26h6L69 80 59 64h6V38z') + p('M40 58h6M40 66h6M40 74h6', 'stroke-width=".9"'),
  pesi: p('M30 86l6-38h28l6 38z') + p('M42 48q-6-18 8-20 14 2 8 20') + t(50, 76, 'XIII', 20) + p('M33 80h34', 'stroke-width=".9"'),
  sballo: card(32, 60, -20, t(0, 7, 'V', 20)) + card(50, 54, 0, t(0, 7, 'II', 20)) + card(68, 60, 20, t(0, 7, '?', 22)) + p('M34 26l5 6 6-9 5 8 5-8 6 9 5-6-3 12H37z', G0),
  maialini: p('M22 54q0-18 28-18t28 18v30H22z') + p('M22 58h56M34 38v46M66 38v46') + q(43, 52, 14, 14) + c(50, 57, 2.500, G0) + p('M49 58h2l1 5h-4z', G0) + [[40, 30], [52, 26], [62, 31]].map(([x, y]) => c(x, y, 5)).join(''),
  bingo: q(23, 29, 54, 54) + p('M41 29v54M59 29v54M23 47h54M23 65h54') + c(32, 38, 5) + p('M50 51l5 9h-10zM68 32l5 9h-10z') + c(68, 74, 5) + p('M32 69l1.600 3.600 4 .3-3 2.500 1 4-3.600-2.200-3.600 2.200 1-4-3-2.500 4-.3z', G0) + p('M27 33l46 46', 'stroke-width="2.400"'),
  roulette: c(50, 56, 30) + n(6, i => c((50 + Math.sin(i * 1.0472) * 18).toFixed(1), (56 - Math.cos(i * 1.0472) * 18).toFixed(1), 7.200, i ? '' : G0)) + c(50, 56, 5) + c(50, 56, 1.800, G0) + p('M50 18v8', 'stroke-width="3"'),
  memoria: card(38, 56, -9, p('M0-8q9 8 9 12 0 5-7 3l2 5h-8l2-5q-7 2-7-3 0-4 9-12z', G0)) + card(63, 56, 9, p('M-7 0q7-8 14 0-7 8-14 0z') + c(0, 0, 2.400, G0)),
  rettangoli: q(22, 30, 56, 52) + p('M40.700 30v52M59.300 30v52M22 47.300h56M22 64.700h56', 'stroke-width=".9"') + q(40.700, 30, 37.300, 34.700, 'fill="url(#go)" fill-opacity=".28" stroke-width="2.600"') + t(31, 44, 'V', 14) + t(50, 61, 'III', 14) + t(69, 79, 'II', 14),
  cubi: cube(50, 40, 14) + cube(37.800, 61, 14) + cube(62.200, 61, 14),
  codice: c(50, 36, 12) + n(4, i => c((50 + Math.cos(i * 1.5708 + .785) * 6).toFixed(1), (36 + Math.sin(i * 1.5708 + .785) * 6).toFixed(1), 3)) + p('M47 48h6v36h-6z') + p('M53 66h11v5h-4v3h4v5H53M44 52h12M44 56h12'),
  semaforo: p('M38 24h24l4 8v48l-4 8H38l-4-8V32z') + c(50, 38, 7) + c(50, 56, 7, G0) + c(50, 74, 7) + p('M50 24v-8M44 16h12M34 47h32M34 65h32', 'stroke-width="1"'),
  animali: p('M34 86h32v-6H34zM38 80q6-14 4-24h16q-2 10 4 24z') + p('M36 56l-7-20 11 8 10-16 10 16 11-8-7 20z') + p('M40 51h20', 'stroke-width="1"') + c(50, 25, 3, G0) + c(29, 34, 2.400, G0) + c(71, 34, 2.400, G0),
  punti: n(5, i => c(26 + i * 12, 80 - i * 12, 7) + c(26 + i * 12, 80 - i * 12, 4, 'stroke-width=".8"')) + p('M58 74h22v7H58zM62 70h14v4H62z') + t(33, 46, 'V', 26)
};
const rays = n(36, i => { const a = i * .17453, r = i % 2 ? 44 : 60; return `M${(50 + Math.cos(a) * 16).toFixed(1)} ${(56 + Math.sin(a) * 16).toFixed(1)}L${(50 + Math.cos(a) * r).toFixed(1)} ${(56 + Math.sin(a) * r).toFixed(1)}`; });
const emb = (k, i) => `<svg viewBox="0 0 100 104" aria-hidden="true"><rect width="100" height="104" fill="${D}"/><path d="${rays}" stroke="#8f7bff" stroke-opacity=".22" stroke-width=".6"/><path d="M0 0h100v104H0zM9 98V46Q9 18 50 5q41 13 41 41v52z" fill="#1d1546" fill-rule="evenodd"/><g fill="none" stroke="url(#go)"><path d="M9 98V46Q9 18 50 5q41 13 41 41v52z" stroke-width="1.500"/><path d="M12.500 95V47q0-24 37.500-37.500Q87.500 23 87.500 47v48z" stroke-width=".6"/><path d="M4 4h22q-14 6-22 22zM96 4H74q14 6 22 22z" stroke-width=".8"/><circle cx="10.500" cy="10.500" r="2.600" stroke-width=".8"/><circle cx="89.500" cy="10.500" r="2.600" stroke-width=".8"/></g><g fill="${D}" stroke="url(#go)" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round">${i}</g></svg>`;
for (const k in I) if (P.ART[k]) P.ART[k] = emb(k, I[k]);
P.boot();
}
