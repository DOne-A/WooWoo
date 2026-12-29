import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as ot from '../vendor/opentype.js';
import { natalChart, yearSky, houses, houseOf, localToUTC, wrap180, mod, dms } from '../src/astro.js';
import { keyDates, gaps, NOTE_ARC } from '../src/keydates.js';
import { drawPoster, page, paper, PALETTES } from '../src/poster.js';
import { tileGrid } from '../src/draw.js';
import { affirmations, calendarFile, spreadsheet } from '../src/daily.js';
import { SAMPLE, checkConfig } from '../src/config.js';

const root = new URL('..', import.meta.url), read = p => readFileSync(new URL(p, root)), json = p => JSON.parse(read(p));
const parse = ot.parse ?? ot.default.parse, face = w => ['latin', 'latin-ext'].map(s => { const b = read(`assets/gelasio-${s}-${w}.ttf`); return parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); });
const fonts = { regular: face('400-normal'), italic: face('400-italic'), bold: face('600-normal') }, library = json('data/affirmations.json');
const cfg = (o = {}) => checkConfig({ ...SAMPLE, ...o });
const make = c => { const natal = natalChart(c), sky = yearSky(c, natal), keys = keyDates(c, natal, sky); return { natal, sky, keys }; };

test('positions, angles and Placidus houses match an independent ephemeris within 1.5 arcminutes', () => {
  for (const r of json('tests/reference.json')) {
    const place = { city: r.name, lat: r.lat, lon: r.lon, tz: r.tz }, n = natalChart(cfg({ birth: { date: r.date, time: r.time, ...place }, home: place }));
    const near = (a, b, what) => assert.ok(Math.abs(wrap180(a - b)) < .025, `${r.name}: ${what} ${a} vs ${b}`);
    for (const p of n.points) near(p.lon, r.points[p.name], p.name);
    near(n.asc, r.asc, 'Ascendant'); near(n.mc, r.mc, 'Midheaven'); n.cusps.forEach((c, i) => near(c, r.cusps[i], `cusp ${i + 1}`));
  }
});
test('every New and Full Moon, eclipse and Black Moon of 2027 lands on the right local day', () => {
  const at = (city, lat, lon, tz) => make(cfg({ year: 2027, home: { city, lat, lon, tz } })).sky, list = s => s.moons.map(m => s.days[m.day].iso.slice(5)).join(' ');
  const syd = at('Sydney', -33.868, 151.207, 'Australia/Sydney'), ny = at('New York', 40.714, -74.006, 'America/New_York');
  assert.equal(list(syd), '01-08 01-22 02-07 02-21 03-08 03-22 04-07 04-21 05-06 05-20 06-05 06-19 07-04 07-19 08-02 08-17 09-01 09-16 09-30 10-16 10-30 11-14 11-28 12-14 12-28');
  assert.deepEqual(syd.moons.filter(m => m.eclipse).map(m => m.eclipse), ['annular', 'penumbral', 'penumbral', 'total', 'penumbral']);
  assert.equal(syd.days[syd.moons.find(m => m.black).day].iso, '2027-09-30'); assert.equal(ny.days[ny.moons.find(m => m.black).day].iso, '2027-08-31');
});
test('daylight saving: times that repeat or never happen are flagged', () => {
  assert.equal(localToUTC('1990-06-21', '12:00', 'Europe/London').ms, Date.UTC(1990, 5, 21, 11));
  assert.ok(localToUTC('2024-10-27', '01:30', 'Europe/London').ambiguous); assert.ok(localToUTC('2024-03-31', '01:30', 'Europe/London').missing);
});
test('leap years, polar births and unknown birth times', () => {
  assert.equal(make(cfg({ year: 2028 })).sky.n, 366);
  const polar = natalChart(cfg({ birth: { date: '1990-06-21', time: '12:00', city: 'Tromso', lat: 69.65, lon: 18.96, tz: 'Europe/Oslo' } })); assert.equal(polar.system, 'whole');
  const m = make(cfg({ birth: { ...SAMPLE.birth, time: null } })); assert.equal(m.natal.known, false); assert.ok(!m.keys.some(k => /Ascendant|Midheaven/.test(k.event))); assert.ok(drawPoster(cfg({ birth: { ...SAMPLE.birth, time: null } }), m.natal, m.sky, m.keys, fonts).items.length > 500);
});
test('300 random charts: houses hold every planet, and no note touches a moon label or another note', () => {
  let seed = 11; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, zones = [['Europe/Paris', 48.9, 2.3], ['America/Sao_Paulo', -23.5, -46.6], ['Asia/Tokyo', 35.7, 139.7], ['Africa/Nairobi', -1.3, 36.8], ['Pacific/Auckland', -36.8, 174.8]];
  for (let i = 0; i < 300; i++) {
    const [tz, lat, lon] = zones[i % 5], pad = v => String(v).padStart(2, '0'), place = { city: 'Test', lat, lon, tz };
    const c = cfg({ year: 2024 + i % 12, houses: ['placidus', 'whole', 'equal'][i % 3], birth: { date: `${1925 + Math.floor(rnd() * 98)}-${pad(1 + Math.floor(rnd() * 12))}-${pad(1 + Math.floor(rnd() * 28))}`, time: `${pad(Math.floor(rnd() * 24))}:${pad(Math.floor(rnd() * 60))}`, ...place }, home: place });
    const natal = natalChart(c); assert.ok(natal.points.every(p => p.house >= 1 && p.house <= 12)); if (i % 6) continue;
    const { sky, keys } = make(c); assert.ok(sky.moons.length >= 24 && sky.moons.length <= 26);
    const D = drawPoster(c, natal, sky, keys, fonts), g = gaps(sky); assert.equal(D.notes.length, keys.length);
    D.notes.forEach((n, k) => { const gap = g[n.k.gap]; assert.ok(n.deg - NOTE_ARC / 2 >= gap.from - .01 && n.deg + NOTE_ARC / 2 <= gap.to + .01, `note over a moon, chart ${i}`); if (k) assert.ok(n.deg - D.notes[k - 1].deg >= NOTE_ARC, `notes overlap, chart ${i}`); });
    assert.ok(D.items.every(x => !/NaN|undefined|Infinity/.test(x.d)), `bad shape, chart ${i}`);
  }
});
test('one affirmation a day, no repeats, the same every time', () => {
  for (const focus of Object.keys(library.focus)) {
    const c = cfg({ daily: { ...SAMPLE.daily, focus: [focus] } }), { natal, sky } = make(c), a = affirmations(c, natal, sky, library);
    assert.equal(a.length, sky.n); assert.equal(new Set(a.map(d => d.words)).size, sky.n, focus); assert.deepEqual(a, affirmations(c, natal, sky, library));
  }
  const c = cfg({ daily: { ...SAMPLE.daily, own: ['Mine.'], ownMode: 'only' } }), { natal, sky } = make(c); assert.ok(affirmations(c, natal, sky, library).every(d => d.words === 'Mine.'));
});
test('any paper size: PDF page, trim box and tiles are exact', async () => {
  const c = cfg(), m = make(c), D = drawPoster(c, m.natal, m.sky, m.keys, fonts), text = async b => Buffer.from(await b.arrayBuffer()).toString('latin1');
  for (const [w, h, unit, mm] of [[8, 10, 'in', [203.2, 254]], [30, 90, 'cm', [300, 900]], [1000, 700, 'mm', [1000, 700]]]) {
    const p = { ...c.poster, size: 'custom', custom: { w, h, unit } }; assert.deepEqual(paper(p).map(v => +v.toFixed(3)), mm);
    const box = /TrimBox\[([\d. ]+)\]/.exec(await text(await D.pdf({ ...page(p, 3), title: 'x' })))[1].split(' ').map(Number); assert.ok(Math.abs((box[2] - box[0]) / 72 * 25.4 - mm[0]) < .01 && Math.abs((box[3] - box[1]) / 72 * 25.4 - mm[1]) < .01);
  }
  const g = tileGrid(594, 841, 'a4'), t = await text(await D.pdf({ ...page({ ...c.poster, size: 'A1' }), title: 'x', tile: 'a4' })); assert.ok(t.includes(`/Count ${g.cols * g.rows}`)); assert.ok(g.cols * (g.cw - g.lap) + g.lap >= 594 && g.rows * (g.ch - g.lap) + g.lap >= 841);
  for (const palette of Object.keys(PALETTES)) for (const layout of ['full', 'chart']) assert.ok(drawPoster(cfg({ poster: { ...SAMPLE.poster, palette, layout } }), m.natal, m.sky, m.keys, fonts).items.length > 300);
});
test('calendar file and spreadsheet are well formed', () => {
  const c = cfg(), m = make(c), a = affirmations(c, m.natal, m.sky, library), ics = calendarFile(a, m.keys, '07:30');
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, m.sky.n); assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75)); assert.ok(spreadsheet([{ iso: '2027-01-01', words: '=HYPERLINK("x")', why: [] }]).includes(`"'=HYPERLINK(""x"")"`));
});
test('settings files: bad ones are refused, odd ones are made safe', () => {
  for (const bad of [null, {}, { ...SAMPLE, year: 'x' }, { ...SAMPLE, birth: { ...SAMPLE.birth, date: '1990-02-31' } }, { ...SAMPLE, birth: { ...SAMPLE.birth, tz: 'Nowhere/Land' } }]) assert.throws(() => checkConfig(bad));
  assert.equal(cfg({ poster: { ...SAMPLE.poster, accent: '"><script>' } }).poster.accent, ''); assert.deepEqual(checkConfig(JSON.parse(JSON.stringify(SAMPLE))), SAMPLE);
});
