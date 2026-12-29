// Positions, houses, moons and transits. Everything runs on the device.
import * as A from '../vendor/astronomy.js';

export const SIGNS = 'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ');
export const PLANETS = 'Sun Moon Mercury Venus Mars Jupiter Saturn Uranus Neptune Pluto'.split(' ');
export const ASPECTS = [['conjunction', 0], ['sextile', 60], ['square', 90], ['trine', 120], ['opposition', 180]];
export const DEFAULT_ORBS = { conjunction: 8, sextile: 5, square: 7, trine: 8, opposition: 8 };

const RAD = Math.PI / 180, DAY = 864e5;
export const mod = (x, n = 360) => ((x % n) + n) % n;
export const wrap180 = x => mod(x + 180) - 180;
const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD), tan = d => Math.tan(d * RAD);
const atan2 = (y, x) => mod(Math.atan2(y, x) / RAD);

/* ---------- time zones ---------- */
const formatters = {};
function offset(tz, ms) { // milliseconds to add to UTC to get local time
  const f = formatters[tz] ??= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', era: 'short' });
  const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}
/** Local wall-clock time to UTC. Flags times that happen twice or never, because of daylight saving. */
export function localToUTC(date, time, tz) {
  const [y, m, d] = date.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(2000, m - 1, d, hh, mm); const w = new Date(wall); w.setUTCFullYear(y, m - 1, d); const t = w.getTime();
  const offs = [...new Set([offset(tz, t - DAY), offset(tz, t + DAY)])];
  const ok = offs.map(o => t - o).filter(u => t - offset(tz, u) === u).sort((a, b) => a - b);
  return { ms: ok.length ? ok[0] : t - offs[0], ambiguous: ok.length > 1, missing: !ok.length };
}
export function localParts(ms, tz) {
  const d = new Date(ms + offset(tz, ms));
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mm: d.getUTCMinutes() };
}

/* ---------- positions: geocentric, apparent, true ecliptic of date ---------- */
function longitude(body, ms) {
  const t = A.MakeTime(new Date(ms));
  const v = body === 'Moon' ? A.GeoMoon(t) : A.GeoVector(body, t, true);
  const e = A.RotateVector(A.Rotation_EQJ_ECT(t), v);
  return atan2(e.y, e.x);
}
function trueNode(ms) { // where the Moon's momentary orbit crosses the ecliptic
  const t = A.MakeTime(new Date(ms)), s = A.RotateState(A.Rotation_EQJ_ECT(t), A.GeoMoonState(t));
  return atan2(s.y * s.vz - s.z * s.vy, -(s.z * s.vx - s.x * s.vz));
}
export function position(body, ms) {
  const lon = body === 'North Node' ? trueNode(ms) : longitude(body, ms);
  if (body === 'North Node' || body === 'Sun' || body === 'Moon') return { lon, retro: false };
  return { lon, retro: wrap180(longitude(body, ms + 36e5) - longitude(body, ms - 36e5)) < 0 };
}

/* ---------- houses ---------- */
export function houses(ms, lat, lon, system = 'placidus') {
  const t = A.MakeTime(new Date(ms)), T = t.tt / 36525, om = 125.04452 - 1934.136261 * T;
  const eps = 23.4392911 - 0.0130042 * T + 0.00256 * cos(om), ramc = mod(A.SiderealTime(t) * 15 + lon);
  const mc = atan2(sin(ramc), cos(ramc) * cos(eps));
  let asc = atan2(cos(ramc), -(sin(ramc) * cos(eps) + tan(lat) * sin(eps)));
  if (wrap180(asc - mc) < 0) asc = mod(asc + 180);
  let used = system, cusps;
  if (system === 'placidus') {
    const cusp = (h, f) => {
      let ra = ramc + h;
      for (let i = 0; i < 60; i++) {
        const x = tan(lat) * sin(ra) * tan(eps);
        if (Math.abs(x) > 1) return NaN;
        ra = ramc + h + f * Math.asin(x) / RAD;
      }
      return atan2(sin(ra), cos(ra) * cos(eps));
    };
    const c11 = cusp(30, 1 / 3), c12 = cusp(60, 2 / 3), c2 = cusp(120, 2 / 3), c3 = cusp(150, 1 / 3);
    if ([c11, c12, c2, c3].some(Number.isNaN)) used = 'whole'; // near the poles Placidus has no answer
    else { const half = [asc, c2, c3, mod(mc + 180), mod(c11 + 180), mod(c12 + 180)]; cusps = [...half, ...half.map(x => mod(x + 180))]; }
  }
  if (used !== 'placidus') { const s = used === 'whole' ? Math.floor(asc / 30) * 30 : asc; cusps = Array.from({ length: 12 }, (_, i) => mod(s + i * 30)); }
  return { asc, mc, cusps, system: used };
}
export const houseOf = (lon, cusps) => cusps.findIndex((c, i) => mod(lon - c) < mod(cusps[(i + 1) % 12] - c)) + 1;

/* ---------- natal chart ---------- */
export function natalChart(cfg) {
  const b = cfg.birth, known = !!b.time, when = localToUTC(b.date, b.time || '12:00', b.tz);
  const points = [...PLANETS, 'North Node'].map(name => ({ name, ...position(name, when.ms) }));
  const h = known ? houses(when.ms, b.lat, b.lon, cfg.houses) : null;
  if (h) points.forEach(p => p.house = houseOf(p.lon, h.cusps));
  const orbs = { ...DEFAULT_ORBS, ...cfg.orbs }, aspects = [];
  const pl = points.slice(0, 10);
  pl.forEach((p, i) => pl.slice(i + 1).forEach(q => {
    const sep = Math.abs(wrap180(p.lon - q.lon));
    const hit = ASPECTS.find(([n, a]) => Math.abs(sep - a) <= orbs[n]);
    if (hit) aspects.push({ a: p.name, b: q.name, type: hit[0], orb: Math.abs(sep - hit[1]) });
  }));
  return { when, known, points, aspects, orbs, asc: h?.asc, mc: h?.mc, cusps: h?.cusps, system: h?.system };
}
/** "10°53'" in a sign, cut rather than rounded, as ephemerides do. */
export function dms(lon) { const x = mod(lon) + 1e-7, d = Math.floor(x % 30), m = Math.floor((x % 1) * 60); return { sign: SIGNS[Math.floor(x / 30) % 12], d, m, text: `${d}°${String(m).padStart(2, '0')}'` }; }

/* ---------- the year ---------- */
function bisect(f, a, b) { let fa = f(a); for (let i = 0; i < 36; i++) { const m = (a + b) / 2, fm = f(m); if ((fa < 0) === (fm < 0)) { a = m; fa = fm; } else b = m; } return b; }
const elong = ms => mod(longitude('Moon', ms) - longitude('Sun', ms));

export function yearSky(cfg, natal) {
  const { year, home } = cfg, tz = home.tz, n = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1 ? 366 : 365;
  const iso = i => new Date(Date.UTC(year, 0, 1 + i)).toISOString().slice(0, 10);
  const edge = Array.from({ length: n + 1 }, (_, i) => localToUTC(iso(i), '00:00', tz).ms);
  const dayOf = ms => { let i = edge.findIndex(x => x > ms) - 1; return i < 0 ? -1 : i; };
  const table = {};
  for (const p of PLANETS) table[p] = edge.map(ms => position(p, ms));

  // New and Full Moons, quarters
  const phases = edge.map(elong), moons = [], quarters = [];
  for (let i = 0; i < n; i++) for (const [ang, kind] of [[0, 'New Moon'], [90, 'First Quarter Moon'], [180, 'Full Moon'], [270, 'Last Quarter Moon']]) {
    const a = wrap180(phases[i] - ang), b = wrap180(phases[i + 1] - ang);
    if (a < 0 && b >= 0 && b - a < 90) {
      const ms = bisect(t => wrap180(elong(t) - ang), edge[i], edge[i + 1]);
      if (ang % 180) quarters.push({ day: i, kind }); else moons.push({ day: i, kind, ms, lon: longitude('Moon', ms) });
    }
  }
  // Eclipses, matched to the moons by time
  const start = A.MakeTime(new Date(edge[0] - 3 * DAY)), last = edge[n] + 3 * DAY, ecl = [];
  for (let e = A.SearchLunarEclipse(start); e.peak.date.getTime() < last; e = A.NextLunarEclipse(e.peak)) ecl.push(['Full Moon', e]);
  for (let e = A.SearchGlobalSolarEclipse(start); e.peak.date.getTime() < last; e = A.NextGlobalSolarEclipse(e.peak)) ecl.push(['New Moon', e]);
  for (const [kind, e] of ecl) { const m = moons.find(x => x.kind === kind && Math.abs(x.ms - e.peak.date.getTime()) < DAY); if (m) m.eclipse = String(e.kind).toLowerCase(); }
  // A second New Moon in one local month
  moons.forEach((m, i) => { const p = moons.slice(0, i).reverse().find(x => x.kind === m.kind); if (m.kind === 'New Moon' && p && iso(p.day).slice(0, 7) === iso(m.day).slice(0, 7)) m.black = true; });

  // Events per day
  const targets = natal.points.slice(0, 10).map(p => [p.name, p.lon]);
  if (natal.known) targets.push(['Ascendant', natal.asc], ['Midheaven', natal.mc]);
  const events = Array.from({ length: n }, () => []);
  const weight = { Pluto: 1, Neptune: 1, Uranus: 1, Saturn: 1, Jupiter: 1, Mars: 4, Venus: 4.5, Sun: 4.7, Mercury: 5.5 };
  for (const p of PLANETS) {
    if (p === 'Moon' || (p === 'Moon' && !natal.known)) continue;
    const row = table[p];
    for (let i = 0; i < n; i++) {
      const x = row[i], y = row[i + 1];
      if (p !== 'Sun' && x.retro !== y.retro) events[i].push({ w: 2, type: 'station', planet: p, to: y.retro ? 'retrograde' : 'direct' });
      if (natal.known && 'Sun Mercury Venus Mars Jupiter'.includes(p)) { const h = houseOf(y.lon, natal.cusps); if (houseOf(x.lon, natal.cusps) !== h) events[i].push({ w: p === 'Sun' || p === 'Jupiter' ? 3 : 5, type: 'house', planet: p, house: h }); }
      for (const [t, lon] of targets) for (const [asp, ang] of ASPECTS) for (const s of ang % 180 ? [ang, -ang] : [ang]) {
        const a = wrap180(x.lon - lon - s), b = wrap180(y.lon - lon - s);
        if (a * b <= 0 && Math.abs(a - b) < 20 && b !== 0) events[i].push({ w: weight[p], type: 'transit', planet: p, aspect: asp, target: t });
      }
    }
  }
  moons.forEach(m => events[m.day].push({ w: 0, type: 'moon', kind: m.kind, eclipse: m.eclipse }));
  quarters.forEach(q => events[q.day].push({ w: 6, type: 'moon', kind: q.kind }));
  events.forEach(e => e.sort((a, b) => a.w - b.w));

  // Retrograde spells of the inner planets
  const retro = {};
  for (const p of ['Mercury', 'Venus', 'Mars']) {
    retro[p] = []; let from = table[p][0].retro ? 0 : null;
    for (let i = 0; i < n; i++) { const s = events[i].find(e => e.type === 'station' && e.planet === p); if (!s) continue; if (s.to === 'retrograde') from = i; else if (from !== null) { retro[p].push([from, i]); from = null; } }
    if (from !== null) retro[p].push([from, n - 1]);
  }
  const natalSun = natal.points[0].lon, sr = events.findIndex(e => e.some(x => x.type === 'transit' && x.planet === 'Sun' && x.target === 'Sun' && x.aspect === 'conjunction'));
  const solarReturn = sr < 0 ? null : { day: sr, ms: bisect(t => wrap180(longitude('Sun', t) - natalSun), edge[sr], edge[sr + 1]) };

  const days = Array.from({ length: n }, (_, i) => {
    const ms = localToUTC(iso(i), '08:00', tz).ms, moon = longitude('Moon', ms);
    return { iso: iso(i), phase: elong(ms), moonSign: Math.floor(moon / 30), moonHouse: natal.known ? houseOf(moon, natal.cusps) : null, sunHouse: natal.known ? houseOf(table.Sun[i].lon, natal.cusps) : null, mercuryRetro: table.Mercury[i].retro, events: events[i] };
  });
  return { n, year, days, moons, retro, solarReturn, dayOf };
}
