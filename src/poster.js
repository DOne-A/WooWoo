// The poster: natal chart in the middle, the year around it. Drawn in a 420 x 594 space, then scaled to paper.
import { Drawing } from './draw.js';
import { SIGNS, dms, houseOf, mod, wrap180 } from './astro.js';
import { gaps, NOTE_ARC, GAP_ARC } from './keydates.js';

export const SIZES = { A0: [841, 1189], A1: [594, 841], A2: [420, 594], A3: [297, 420], A4: [210, 297], '24 x 36 in': [609.6, 914.4], '18 x 24 in': [457.2, 609.6] };
export const PALETTES = {
  white: { label: 'White and gold', paper: '#ffffff', ink: '#1d1a16', gold: '#8f6a24', light: '#c6a052', tint: '#f7f0de', weekend: '#f1e5c6', yes: '#2f5f4c', no: '#a13d28' },
  cream: { label: 'Cream and gold', paper: '#f8f2e4', ink: '#1d1a16', gold: '#8a6520', light: '#c6a052', tint: '#eee5cd', weekend: '#e8dab4', yes: '#2f5f4c', no: '#a13d28' },
  midnight: { label: 'Midnight and gold', paper: '#101a30', ink: '#f4ecd8', gold: '#dcb765', light: '#b8944a', tint: '#1b2743', weekend: '#2a3553', yes: '#93cfb3', no: '#f0a08c' },
  mono: { label: 'Black and white', paper: '#ffffff', ink: '#111111', gold: '#444444', light: '#999999', tint: '#f1f1f1', weekend: '#e4e4e4', yes: '#222222', no: '#666666' },
  rose: { label: 'White and rose', paper: '#ffffff', ink: '#2a1a20', gold: '#a3405f', light: '#d98fa6', tint: '#fbeff2', weekend: '#f6dde4', yes: '#2f5f5c', no: '#8a4a12' },
};
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const ROMAN = 'I II III IV V VI VII VIII IX X XI XII'.split(' ');
const cap = s => s[0].toUpperCase() + s.slice(1);
export const shortDate = iso => `${+iso.slice(8)} ${MONTHS[iso.slice(5, 7) - 1].slice(0, 3)}`;
export const longDate = iso => `${+iso.slice(8)} ${MONTHS[iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
const clock = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

export function drawPoster(cfg, natal, sky, keys, fonts) {
  const P = { ...PALETTES[cfg.poster.palette], ...(cfg.poster.accent ? { gold: cfg.poster.accent } : {}) }, show = cfg.poster.show, D = new Drawing(fonts);
  const { ink, gold, light, paper } = P, dark = cfg.poster.palette === 'midnight' ? '#050810' : ink, lines = { conjunction: gold, sextile: cfg.poster.palette === 'mono' ? ink : '#5b86a8', square: cfg.poster.palette === 'mono' ? ink : '#c0563d', trine: cfg.poster.palette === 'mono' ? ink : '#46806a', opposition: cfg.poster.palette === 'mono' ? ink : '#8d4467' };
  const dash = { sextile: [1.6, 1.2], opposition: [4, 1.5] }, thick = { conjunction: .66, sextile: .27, square: .34, trine: .37, opposition: .37 };
  const only = cfg.poster.layout === 'chart', C = [210, 264], K = only ? 1.29 : .875, U = K / .875, left = natal.known ? natal.asc : 0, st = 360 / sky.n;
  const [Ra, Rp, Rh, Rz, Rm] = [68, 110, 122, 146, 164].map(r => r * K), text = (s, p, z, o) => D.text(s, p, z, { fill: ink, ...o });
  const pt = (lon, r) => { const a = (180 + lon - left) * Math.PI / 180; return [C[0] + r * Math.cos(a), C[1] - r * Math.sin(a)]; }; // zodiac, anticlockwise
  const cp = (deg, r) => { const a = deg * Math.PI / 180; return [C[0] + r * Math.sin(a), C[1] - r * Math.cos(a)]; }; // calendar, clockwise from the top
  const ring = (r, stroke, w) => D.circle(C, r, { stroke, w }), ray = (lon, a, b, c, w, o) => D.line(pt(lon, a), pt(lon, b), c, w, o);
  const wedge = (p, a, b, r1, r2, sweep, fill) => { const [q1, q2, q3, q4] = [p(a, r2), p(b, r2), p(b, r1), p(a, r1)].map(v => v.map(x => x.toFixed(3)).join(' ')); D.path(`M${q1}A${r2} ${r2} 0 0 ${sweep} ${q2}L${q3}A${r1} ${r1} 0 0 ${1 - sweep} ${q4}Z`, { fill }); };
  const moonDisc = (p, r, full, ecl) => {
    if (ecl) { D.circle(p, r * 1.463, { stroke: gold, w: r * .13 }); D.circle(p, r * 1.256, { stroke: gold, w: r * .045 }); }
    if (full) { ['#e8c980', '#efd696', '#f5e2ae', '#faecc6', '#fdf5de'].forEach((c, i) => D.circle(p, r * (1 - i * .19), { fill: c })); D.circle(p, r, { stroke: gold, w: r * .085 }); }
    else D.circle(p, r, { fill: dark, stroke: dark === ink ? ink : gold, w: r * .085 });
  };
  /** Rotation that keeps a radial label upright; right = right half of the wheel. */
  const radial = deg => ({ right: deg < 180, rot: deg < 180 ? deg - 90 : deg - 270 });
  const lifted = (deg, r, off) => { const [x, y] = cp(deg, r), a = radial(deg).rot * Math.PI / 180; return [x - off * Math.sin(a), y + off * Math.cos(a)]; };

  D.path('M-400 -400H820V1000H-400Z', { fill: paper });

  // Zodiac
  for (let i = 0; i < 12; i += 2) wedge(pt, i * 30, i * 30 + 30, Rh, Rz, 0, P.tint);
  for (let d = 0; d < 360; d++) if (d % 30) ray(d, Rz - (d % 10 === 0 ? 3 : d % 5 === 0 ? 2.2 : 1.3) * U, Rz, ink, d % 5 ? .12 : .19);
  SIGNS.forEach((s, i) => { D.symbol(s, pt(i * 30 + 15, (Rh + Rz) / 2 - 1.2 * U), 9.2 * U, gold); ray(i * 30, Rh, Rz, ink, .31); });

  // Houses
  const cu = natal.cusps;
  if (cu && show.houses) ROMAN.forEach((r, i) => {
    const mid = cu[i] + mod(cu[(i + 1) % 12] - cu[i]) / 2, a = mod(180 + mid - left), rot = a <= 180 ? 90 - a : 270 - a, [x, y] = pt(mid, (Rp + Rh) / 2), q = rot * Math.PI / 180;
    text(r, [x - 1.57 * U * Math.sin(q), y + 1.57 * U * Math.cos(q)], 4.55 * U, { ls: .4, rot });
    ray(cu[i], Ra, Rp, ink, .14, { op: .45 }); ray(cu[i], Rp, Rh, ink, .31);
  });
  [[Ra, ink, .26], [Rp, ink, .26], [Rh, ink, .39], [Rz, ink, .39], ...(only ? [] : [[Rm, gold, .44], [Rm + .8, gold, .16]])].forEach(r => ring(...r));

  // Aspects
  const at = Object.fromEntries(natal.points.map(p => [p.name, p.lon]));
  if (show.aspects) {
    for (const a of natal.aspects) {
      const o = { dash: dash[a.type] };
      if (a.type === 'conjunction') { let [p, q] = [at[a.a], at[a.b]]; if (wrap180(q - p) < 0) [p, q] = [q, p]; const r = Ra - 1.9 * U, u = pt(p - 1, r), v = pt(q + 1, r); D.path(`M${u.join(' ')}A${r} ${r} 0 0 0 ${v.join(' ')}`, { stroke: gold, w: .66, cap: 1 }); }
      else D.line(pt(at[a.a], Ra), pt(at[a.b], Ra), lines[a.type], thick[a.type], o);
    }
    natal.points.slice(0, 10).forEach(p => D.circle(pt(p.lon, Ra), .66 * U, { fill: ink }));
  }

  // Planets, nudged apart so labels never touch
  const items = natal.points.map(p => ({ ...p, at: p.lon })).sort((a, b) => a.lon - b.lon);
  const spread = clamp => { items.forEach(i => i.at = i.lon); for (let n = 0; n < 3000; n++) { items.forEach((a, k) => { const b = items[(k + 1) % items.length]; let g = mod(b.at - a.at); if (g > 300) g -= 360; if (g < 7.3) { a.at -= (7.3 - g) / 2; b.at += (7.3 - g) / 2; } }); if (clamp) items.forEach(t => { const h = houseOf(t.lon, cu) - 1, lo = t.lon - mod(t.lon - cu[h]), hi = t.lon + mod(cu[(h + 1) % 12] - t.lon); t.at = Math.min(Math.max(t.at, lo + 3.5), hi - 3.5); }); } return items.every((a, k) => { let g = mod(items[(k + 1) % items.length].at - a.at); return g > 300 || g > 6.4; }); };
  if (!(cu && show.houses && spread(true))) spread(false);
  for (const p of items) {
    const v = dms(p.lon); D.line(pt(p.lon, Rp), pt(p.lon, Rp - 2.3 * U), ink, .35); D.line(pt(p.lon, Rp - 2.3 * U), pt(p.at, Rp - 4.4 * U), ink, .17);
    D.symbol(p.name, pt(p.at, 87.9 * U), 6.2 * U, ink);
    const put = (s, r, z, dy, o) => { const [x, y] = pt(p.at, r * U); text(s, [x + .3 * U, y + dy * U], z * U, o); };
    put(`${v.d}°`, 80.3, 3.7, 1.2, { face: 'bold' }); D.symbol(v.sign, pt(p.at, 74 * U), 3.2 * U, gold); put(String(v.m).padStart(2, '0') + "'", 68.2, 3.05, 1);
    if (p.retro) put('R', 63, 2.6, .9, { face: 'italic', fill: P.no });
  }
  if (natal.known) {
    for (const [n, lon, off] of [['ASC', natal.asc, 3], ['MC', natal.mc, -4.3]]) {
      ray(lon, Rp, Rh, gold, .79); const [x, y] = pt(lon, Rh), a = (180 + lon - left) * Math.PI / 180, u = [Math.cos(a), -Math.sin(a)], w = [-u[1], u[0]], q = s => `${x - u[0] * 2.6 * U + s * w[0] * 1.15 * U} ${y - u[1] * 2.6 * U + s * w[1] * 1.15 * U}`;
      D.path(`M${x} ${y}L${q(1)}L${q(-1)}Z`, { fill: gold });
      const [tx, ty] = pt(lon + off, (Rp + Rh) / 2), dy = n === 'ASC' ? .5 : 0; text(n, [tx, ty + (dy - .3) * U], 3.05 * U, { face: 'bold', fill: gold }); text(dms(lon).text, [tx, ty + (3 + dy) * U], 2.8 * U, { fill: gold });
      ray(lon + 180, Rp, Rh, gold, .39);
    }
  }

  const tag = (p, k, r, rot = 0) => { D.circle(p, r, { fill: gold }); const a = rot * Math.PI / 180, o = r * .46; text(String(k), [p[0] - o * Math.sin(a), p[1] + o * Math.cos(a)], r * 1.32, { face: 'bold', fill: paper, rot }); };
  if (!only) {
  // Big moons, each under its own date
  for (const m of sky.moons) {
    const deg = (m.day + .5) * st, full = m.kind === 'Full Moon'; moonDisc(cp(deg, 155 * K), 3.6, full, m.eclipse);
    const v = dms(m.lon), rows = [[shortDate(sky.days[m.day].iso), 4.6, { face: 'bold' }], [m.kind, 3.3, {}], [`${v.text} ${v.sign}`, 2.95, { fill: gold }]];
    if (m.eclipse) rows.push([`${cap(m.eclipse)} eclipse`, 2.95, { face: 'italic', fill: P.no }]); else if (m.black) rows.push(['Black Moon', 2.95, { face: 'italic' }]);
    const { right, rot } = radial(deg); let y = -rows.reduce((s, r) => s + r[1] * 1.14, 0) * K / 2;
    for (const [s, z, o] of rows) { y += z * 1.14 * K; text(s, lifted(deg, Rm + 2.1, y - z * .36 * K), z * K, { anchor: right ? 's' : 'e', rot, ...o }); }
  }

  // Day ring
  const byDay = Object.fromEntries(sky.moons.map(m => [m.day, m]));
  sky.days.forEach((d, i) => { const w = new Date(d.iso + 'T00:00Z').getUTCDay(); if (show.weekends && (w === 0 || w === 6)) wedge(cp, i * st, (i + 1) * st, 174.5, 184, 1, P.weekend); });
  sky.days.forEach((d, i) => {
    const day = +d.iso.slice(8), mid = (i + .5) * st, m = byDay[i], month = +d.iso.slice(5, 7) - 1;
    if (day > 1) D.line(cp(i * st, 174.5), cp(i * st, 184), ink, .09, { op: .55 });
    text(String(day), lifted(mid, 181.1, 1.12), 3.25, { face: day === 1 || m ? 'bold' : 'regular', rot: radial(mid).rot });
    if (m) { const p = cp(mid, 176.7); if (m.kind === 'Full Moon') D.circle(p, 1.05, { fill: '#f5e2ae', stroke: gold, w: .18 }); else D.circle(p, 1.05, { fill: dark, stroke: dark === ink ? ink : gold, w: .18 }); if (m.eclipse) D.circle(p, 1.42, { stroke: P.no, w: .2 }); }
    if (day === 1) { D.line(cp(i * st, 174.5), cp(i * st, 190), ink, .45); const len = new Date(Date.UTC(sky.year, month + 1, 0)).getUTCDate(); D.arcText(MONTHS[month].toUpperCase(), C, (i + len / 2) * st, 187, 3.9, { face: 'bold', fill: gold, ls: .9 }); }
  });
  [[174.5, .3], [184, .3], [190, .45]].forEach(([r, w]) => ring(r, ink, w));

  // Key dates on the wheel
  if (keys.length) {
    ring(170.6, gold, .18);
    keys.forEach((k, i) => { const r = 171.35 + i % 3 * .95; D.path(`M${cp((k.from + .5) * st, r).join(' ')}A${r} ${r} 0 0 1 ${cp((k.day + .5) * st, r).join(' ')}`, { stroke: light, w: .55, cap: 1 }); });
    keys.forEach(k => tag(cp((k.day + .5) * st, 172.6), k.n, 1.45));
  }
  }
  const notes = [];
  if (show.notes && !only) gaps(sky).forEach((g, gi) => {
    const list = keys.filter(k => k.gap === gi), step = NOTE_ARC + GAP_ARC, lo = g.from + NOTE_ARC / 2, hi = g.to - NOTE_ARC / 2, pos = [];
    list.forEach((k, i) => pos.push(Math.max((k.day + .5) * st, lo + i * step, i ? pos[i - 1] + step : 0)));
    for (let i = list.length - 1; i >= 0; i--) pos[i] = Math.min(pos[i], hi - (list.length - 1 - i) * step, i < list.length - 1 ? pos[i + 1] - step : 360);
    list.forEach((k, i) => notes.push({ k, deg: pos[i] }));
  });
  for (const { k, deg } of notes) {
    const { right, rot } = radial(deg), anchor = right ? 'e' : 's', o = { anchor, rot, max: 22.8 };
    tag(lifted(deg, 167.9, -2.7), k.n, 1.5, rot); text(shortDate(k.iso), lifted(deg, 165.7, -1.9), 3.1, { ...o, face: 'bold', fill: gold });
    text(`Do: ${k.do}`, lifted(deg, 169.4, .95), 2.75, { ...o, fill: P.yes }); text(`Avoid: ${k.avoid}`, lifted(deg, 169.4, 4), 2.75, { ...o, fill: P.no });
  }

  // Heading
  const b = cfg.birth, where = b.city.split(',')[0], title = cfg.poster.title || (only ? 'Natal Chart' : `Natal Chart & ${sky.year} Lunar Cycle`);
  text(title, [210, 37], 17.5, { ls: .3, max: 370 });
  D.line([156, 45], [205, 45], gold, .35); D.line([215, 45], [264, 45], gold, .35); D.circle([210, 45], 1.7, { fill: ink }); D.circle([210, 45], 2.6, { stroke: gold, w: .3 });
  const system = { placidus: 'PLACIDUS HOUSES', whole: 'WHOLE SIGN HOUSES', equal: 'EQUAL HOUSES' }[natal.system];
  text(show.birth ? [cfg.name, longDate(b.date), where].filter(Boolean).join('  •  ') : cfg.name || (only ? '' : String(sky.year)), [210, 55.5], 7.4, { face: 'italic', ls: .15, max: 360 });
  if (show.birth) text([b.time ? clock(b.time) : 'BIRTH TIME NOT KNOWN', system].filter(Boolean).join('  ·  '), [210, 63.5], only ? 4.4 : 3.5, { fill: gold, ls: .55 });

  // Table of key dates
  const head = (s, x, y, x2) => { text(s, [x, y], 3.8, { face: 'bold', fill: gold, anchor: 's', ls: .7, max: x2 - x }); D.line([x, y + 2.5], [x2, y + 2.5], gold, .25); };
  const span = ([a, z]) => `${shortDate(sky.days[a].iso)} to ${shortDate(sky.days[z].iso)}`, spells = Object.entries(sky.retro).filter(([, v]) => v.length).map(([p, v]) => `${p} retrograde: ${v.map(span).join(', ')}.`).join('   ');
  if (only) {
    head('PLACEMENTS', 20, 464.5, 400);
    const list = natal.points.map(p => [p.name, p.lon, p.retro, p.house]); if (natal.known) list.push(['Ascendant', natal.asc], ['Midheaven', natal.mc]);
    list.forEach(([n, lon, retro, house], i) => { const x = 20 + Math.floor(i / 5) * 130, y = 475.5 + i % 5 * 8.6, v = dms(lon); if (n.length > 8 && n !== 'North Node') text(n === 'Ascendant' ? 'AC' : 'MC', [x + 3, y], 4.2, { face: 'bold', fill: gold }); else D.symbol(n, [x + 3, y - 1.5], 5.4, ink); text(n, [x + 10, y], 4.6, { face: 'bold', anchor: 's' }); text(`${v.text} ${v.sign}${retro ? ' R' : ''}`, [x + 41, y], 4.6, { anchor: 's' }); if (house) text(`House ${house}`, [x + 90, y], 4.6, { fill: gold, anchor: 's' }); });
  } else if (show.table) {
    head(`KEY DATES FOR THIS CHART IN ${sky.year}`, 20, 464.5, 400); text('Numbers match the wheel. The arcs inside the day ring show each lead-up', [400, 464.5], 3.2, { face: 'italic', anchor: 'e' });
    const per = Math.ceil(keys.length / 4) || 1;
    keys.forEach((k, i) => { const x = 20 + Math.floor(i / per) * 96.5, y = 474.1 + i % per * 9.3; tag([x + 2.2, y - 1.2], k.n, 2.2); text(shortDate(k.iso), [x + 6.6, y], 3.8, { face: 'bold', anchor: 's' }); text(k.event, [x + 21.8, y], 3.6, { anchor: 's', max: 71 }); text(k.meaning, [x + 21.8, y + 4.1], 3.2, { face: 'italic', fill: gold, anchor: 's', max: 71 }); });
    text(spells, [20, 511.9], 3.3, { anchor: 's', max: 290 }); text('Traditional meanings, for reflection only.', [400, 511.9], 3.2, { face: 'italic', anchor: 'e' });
  }

  const home = cfg.home.city.split(',')[0];
  // Legends
  if (show.legend || !only) {
  const Y = 532.3; head('GLYPHS', 20, Y - 9, 134.5);
  const names = natal.points.map(p => p.name);
  [names.slice(0, 6), names.slice(6), SIGNS.slice(0, 6), SIGNS.slice(6)].forEach((c, i) => c.forEach((n, j) => { const x = 24 + [0, 28, 62, 87][i], y = Y + j * 7.8; D.symbol(n, [x, y], 5, i < 2 ? ink : gold); text(n, [x + 5, y + 1.25], 3.8, { anchor: 's' }); }));
  text('R', [52, Y + 40.25], 3.8, { face: 'italic', fill: P.no }); text('Retrograde', [57, Y + 40.25], 3.8, { anchor: 's' });
  head('ASPECTS', 288, Y - 9, 336);
  ['conjunction', 'sextile', 'square', 'trine', 'opposition'].forEach((a, i) => {
    const y = Y + i * 7.8; D.line([288, y], [298, y], lines[a], thick[a] + .15, { dash: dash[a] });
    if (a === 'square') D.path(`M301.3 ${y - 1.7}H304.7V${y + 1.7}H301.3Z`, { stroke: ink, w: .35 }); else if (a === 'trine') D.path(`M303 ${y - 2}L305.2 ${y + 1.7}H300.8Z`, { stroke: ink, w: .35 }); else D.symbol(a, [303, y], 4.4, ink);
    text(cap(a), [308, y + 1.25], 3.8, { anchor: 's' }); text(`${natal.orbs[a]}°`, [336, y + 1.25], 3.4, { fill: gold, anchor: 'e' });
  });
  text('Degrees show the maximum orb', [288, Y + 40.25], 3.2, { face: 'italic', anchor: 's', max: 52 });
  if (only) {
    head('IN THIS CHART', 150, Y - 9, 274);
    [...natal.aspects].sort((a, b) => a.orb - b.orb).slice(0, 12).forEach((a, i) => text(`${a.a} ${a.type} ${a.b}`, [150 + Math.floor(i / 6) * 64, Y + i % 6 * 7.8 + 1.25], 3.6, { anchor: 's', max: 60 }));
    if (!natal.aspects.length) text('No aspects within these orbs', [150, Y + 1.25], 3.6, { anchor: 's' });
  }
  if (!only) {
  head('LUNAR TRACK', 348, Y - 9, 400);
  [[0, 0, 'New Moon'], [1, 0, 'Full Moon'], [0, 1, 'Solar eclipse'], [1, 1, 'Lunar eclipse']].forEach(([f, e, n], i) => { const y = Y + [0, 7.8, 17.4, 28.4][i]; moonDisc([352.5, y], 2.4, f, e); text(n, [360, y + 1.25], 3.8, { anchor: 's' }); });
  text(`Local dates for ${home}`, [348, Y + 40.25], 3.2, { face: 'italic', anchor: 's', max: 52 });

  // Moon phases as seen from home
  const south = cfg.home.lat < 0, y = Y + 7.5; text(`THE MOON FROM ${home.toUpperCase()}`, [210, Y - 9], 3.8, { face: 'bold', fill: gold, ls: .7, max: 130 });
  ['New', '', 'First quarter', '', 'Full', '', 'Last quarter', ''].forEach((n, k) => {
    const x = 210 + (k - 3.5) * 16.6, r = 5.2; D.circle([x, y], r, { fill: dark });
    if (k === 4) moonDisc([x, y], r, 1, 0); else if (k) D.path(litPath(k * 45, x, y, r, south), { fill: '#ecd9a6' });
    D.circle([x, y], r, { stroke: gold, w: .3 }); if (n) text(n, [x, y + 10.5], 3.2);
  });
  text(`waxing, lit from the ${south ? 'left' : 'right'}`, [185.1, y - 8.3], 3.2, { face: 'italic' }); text(`waning, lit from the ${south ? 'right' : 'left'}`, [251.5, y - 8.3], 3.2, { face: 'italic' });
  text(`Outer ring: every day of ${sky.year}, clockwise from 1 January at the top.${show.weekends ? ' Weekends shaded.' : ''}`, [210, y + 20], 3.2, { face: 'italic', max: 138 });
  text(`Inner wheel: the zodiac, anticlockwise from ${natal.known ? 'the Ascendant' : '0° Aries'}. Each moon sits under its date.`, [210, y + 25], 3.2, { face: 'italic', max: 138 });

  }
  }
  D.title = show.birth ? title : only ? 'Natal Chart' : `${sky.year} Lunar Cycle`; D.notes = notes; return D;
}
/** The lit part of the Moon. phase in degrees: 0 new, 180 full. */
export function litPath(phase, x, y, r, south) {
  const c = Math.cos(phase * Math.PI / 180), left = (phase < 180) === south, rx = Math.max(.001, Math.abs(c) * r).toFixed(3), back = c > 0 ? (left ? 1 : 0) : (left ? 0 : 1);
  return `M${x} ${y - r}A${r} ${r} 0 0 ${left ? 0 : 1} ${x} ${y + r}A${rx} ${r} 0 0 ${back} ${x} ${y - r}Z`;
}
/** Paper size in mm: a preset name, or any width and height the person types. */
export function paper({ size, custom }) {
  if (size !== 'custom') return SIZES[size] ?? SIZES.A2;
  const f = { mm: 1, cm: 10, in: 25.4 }[custom?.unit] ?? 1, ok = v => Math.min(5000, Math.max(50, (Number(v) || 0) * f));
  return [ok(custom?.w), ok(custom?.h)];
}
/** Page set-up: fits the drawing to any paper, centred, with optional bleed on every side. */
export function page(poster, bleed = 0) {
  const [w, h] = paper(poster), chart = poster.layout === 'chart', compact = chart && !poster.show?.legend;
  const [cx, cy, cw, ch] = compact ? [210, 265, 400, 512] : [210, 297, 420, 594]; // the part of the drawing in use
  const s = Math.min(w / cw, h / ch), vw = (w + 2 * bleed) / s, vh = (h + 2 * bleed) / s;
  return { w: w + 2 * bleed, h: h + 2 * bleed, bleed, view: [cx - vw / 2, cy - vh / 2, vw, vh], smallest: (compact ? 4.1 : chart ? 3.2 : 2.58) * s * 72 / 25.4 };
}
